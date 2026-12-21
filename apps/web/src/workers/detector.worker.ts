/// <reference lib="webworker" />
/**
 * In-browser waste detector Web Worker.
 *
 * Runs ONNX Runtime Web (WebGPU when available, single-threaded WASM
 * otherwise) away from the main thread. The model is fetched once, verified
 * against the manifest sha256 and cached with the Cache API.
 */
import * as ort from "onnxruntime-web";
import { decodeYoloxOutput, nonMaxSuppression, YOLOX_STRIDES } from "../lib/ml/decode";
import { computeLetterbox, LETTERBOX_FILL, unletterboxBox } from "../lib/ml/letterbox";
import type {
  Detection,
  DetectorBackend,
  DetectorStage,
  WorkerRequest,
  WorkerResponse,
} from "../lib/ml/types";

const ctx = self as unknown as DedicatedWorkerGlobalScope;

// No cross-origin isolation headers are set (they would break other features),
// so WASM runs single-threaded. WebGPU does not need them.
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = "/ort/";
ort.env.logLevel = "error";

const MODEL_CACHE = "nadhif-models-v1";

let session: ort.InferenceSession | null = null;
let inputName = "";
let outputName = "";
let backend: DetectorBackend = "wasm";
let config: {
  inputSize: number;
  classSlugs: string[];
  confThreshold: number;
  iouThreshold: number;
} | null = null;

function post(message: WorkerResponse) {
  ctx.postMessage(message);
}

function coded(code: string, message: string): Error {
  return Object.assign(new Error(message), { code });
}

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function fetchModelBuffer(url: string, expectedSha256?: string): Promise<ArrayBuffer> {
  const cache = await caches.open(MODEL_CACHE);
  const cached = await cache.match(url);
  let buffer: ArrayBuffer;

  if (cached) {
    buffer = await cached.arrayBuffer();
  } else {
    const response = await fetch(url);
    if (!response.ok)
      throw coded(
        "MODEL_DOWNLOAD_FAILED",
        `Could not download the model (HTTP ${response.status}).`,
      );
    const total = Number(response.headers.get("content-length") ?? 0);
    const reader = response.body?.getReader();
    if (!reader)
      throw coded("MODEL_DOWNLOAD_FAILED", "Streaming is not available for the model download.");

    const chunks: Uint8Array[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.length;
        post({
          type: "stage",
          stage: "downloading",
          progress: total > 0 ? Math.round((received / total) * 100) : undefined,
        });
      }
    }
    const merged = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    buffer = merged.buffer;
    await cache.put(
      url,
      new Response(buffer.slice(0), { headers: { "content-type": "application/octet-stream" } }),
    );
  }

  if (expectedSha256 && /^[a-f0-9]{64}$/i.test(expectedSha256)) {
    const actual = await sha256Hex(buffer);
    if (actual !== expectedSha256.toLowerCase()) {
      await cache.delete(url);
      throw coded(
        "MODEL_CHECKSUM_MISMATCH",
        "The downloaded model does not match the published checksum.",
      );
    }
  }

  return buffer;
}

async function init(request: Extract<WorkerRequest, { type: "init" }>) {
  const started = performance.now();
  config = {
    inputSize: request.inputSize,
    classSlugs: request.classSlugs,
    confThreshold: request.confThreshold,
    iouThreshold: request.iouThreshold,
  };

  post({ type: "stage", stage: "downloading" });
  const buffer = await fetchModelBuffer(request.modelUrl, request.expectedSha256);

  post({ type: "stage", stage: "initializing" });
  const hasWebGpu = typeof navigator !== "undefined" && "gpu" in navigator;
  if (hasWebGpu) {
    try {
      session = await ort.InferenceSession.create(buffer, {
        executionProviders: ["webgpu"],
        graphOptimizationLevel: "all",
      });
      backend = "webgpu";
    } catch {
      session = null;
    }
  }
  if (!session) {
    session = await ort.InferenceSession.create(buffer, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
    });
    backend = "wasm";
  }

  inputName = session.inputNames[0] ?? "";
  outputName = session.outputNames[0] ?? "";
  if (!inputName || !outputName)
    throw coded("MODEL_INVALID", "The ONNX model has no input or output.");

  post({ type: "stage", stage: "warming" });
  const warmupTensor = new ort.Tensor(
    "float32",
    new Float32Array(3 * config.inputSize * config.inputSize),
    [1, 3, config.inputSize, config.inputSize],
  );
  const warmupStart = performance.now();
  const warmupOutputs = await session.run({ [inputName]: warmupTensor });
  for (const output of Object.values(warmupOutputs)) output.dispose();
  warmupTensor.dispose();
  const warmupMs = performance.now() - warmupStart;

  post({
    type: "ready",
    backend,
    loadMs: Math.round(performance.now() - started),
    warmupMs: Math.round(warmupMs),
  });
}

async function detect(id: number, bitmap: ImageBitmap) {
  if (!session || !config) throw coded("MODEL_NOT_READY", "The detector is not ready yet.");
  const started = performance.now();
  post({ type: "stage", stage: "analyzing" });

  const { inputSize } = config;
  const transform = computeLetterbox(bitmap.width, bitmap.height, inputSize);

  const canvas = new OffscreenCanvas(inputSize, inputSize);
  const context = canvas.getContext("2d");
  if (!context) throw coded("CANVAS_UNAVAILABLE", "2D canvas is not available in this worker.");
  context.fillStyle = `rgb(${LETTERBOX_FILL},${LETTERBOX_FILL},${LETTERBOX_FILL})`;
  context.fillRect(0, 0, inputSize, inputSize);
  context.drawImage(
    bitmap,
    transform.padX,
    transform.padY,
    transform.drawnWidth,
    transform.drawnHeight,
  );

  const rgba = context.getImageData(0, 0, inputSize, inputSize).data;
  const plane = inputSize * inputSize;
  const input = new Float32Array(3 * plane);
  // YOLOX takes raw 0..255 RGB values (its training pipeline does not
  // normalize), so we must not divide by 255 here.
  for (let index = 0; index < plane; index += 1) {
    input[index] = rgba[index * 4] ?? 0;
    input[plane + index] = rgba[index * 4 + 1] ?? 0;
    input[2 * plane + index] = rgba[index * 4 + 2] ?? 0;
  }

  const tensor = new ort.Tensor("float32", input, [1, 3, inputSize, inputSize]);
  let outputs: ort.InferenceSession.ReturnType;
  try {
    outputs = await session.run({ [inputName]: tensor });
  } finally {
    tensor.dispose();
    bitmap.close();
  }

  const output = outputs[outputName];
  if (!output) throw coded("MODEL_INVALID", "The model returned no output tensor.");
  const dims = output.dims;
  const numAnchors = dims[1] ?? 0;
  const values = dims[2] ?? 0;
  const numClasses = Math.max(0, values - 5);
  const strides = [...YOLOX_STRIDES];

  const decoded = decodeYoloxOutput(
    output.data as Float32Array,
    numAnchors,
    numClasses,
    inputSize,
    config.confThreshold,
    strides,
  );
  const kept = nonMaxSuppression(decoded, config.iouThreshold);

  const detections: Detection[] = [];
  for (const entry of kept) {
    const bbox = unletterboxBox(entry.box, transform);
    if (bbox[2] <= 0 || bbox[3] <= 0) continue;
    detections.push({
      classSlug: config.classSlugs[entry.classIndex] ?? "mixed",
      confidence: Math.round(entry.score * 1000) / 1000,
      bbox,
    });
    if (detections.length >= 100) break;
  }

  for (const value of Object.values(outputs)) value.dispose();

  post({
    type: "result",
    id,
    detections,
    inferenceMs: Math.round(performance.now() - started),
    backend,
    imageWidth: transform.sourceWidth,
    imageHeight: transform.sourceHeight,
  });
}

ctx.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  try {
    if (request.type === "init") {
      await init(request);
    } else if (request.type === "detect") {
      await detect(request.id, request.bitmap);
    } else if (request.type === "dispose") {
      await session?.release();
      session = null;
      ctx.close();
    }
  } catch (error) {
    const err = error as Error & { code?: string };
    post({
      type: "error",
      id: request.type === "detect" ? request.id : undefined,
      code: err.code ?? "INFERENCE_ERROR",
      message: err.message,
    });
  }
};

// Keep the imported stage type referenced for documentation/tooling.
export type { DetectorStage };
