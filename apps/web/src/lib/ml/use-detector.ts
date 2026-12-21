"use client";

import * as React from "react";
import { loadModelManifest } from "./manifest";
import type {
  Detection,
  DetectorBackend,
  DetectorStage,
  WorkerRequest,
  WorkerResponse,
} from "./types";

export interface DetectorError {
  code: string;
  message: string;
}

export interface DetectorState {
  status: "idle" | "loading" | "ready" | "running" | "done" | "error";
  stage: DetectorStage | null;
  progress: number | null;
  backend: DetectorBackend | null;
  loadMs: number | null;
  inferenceMs: number | null;
  detections: Detection[];
  error: DetectorError | null;
  modelVersion: string | null;
}

const INITIAL: DetectorState = {
  status: "idle",
  stage: null,
  progress: null,
  backend: null,
  loadMs: null,
  inferenceMs: null,
  detections: [],
  error: null,
  modelVersion: null,
};

function coded(code: string, message: string): Error {
  return Object.assign(new Error(message), { code });
}

function withTimeout<T>(promise: Promise<T>, ms: number, code: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(coded(code, `Timed out after ${Math.round(ms / 1000)}s.`)),
      ms,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

interface ReadyInfo {
  backend: DetectorBackend;
  loadMs: number;
  warmupMs: number;
}

interface DetectResult {
  detections: Detection[];
  inferenceMs: number;
  backend: DetectorBackend;
}

type StageHandler = (stage: DetectorStage, progress?: number) => void;

function spawnDetector(
  entry: { file: string; inputSize: number; classes: string[]; sha256: string },
  onStage: StageHandler,
) {
  const worker = new Worker(new URL("../../workers/detector.worker.ts", import.meta.url), {
    type: "module",
  });
  let nextId = 1;
  const pending = new Map<
    number,
    { resolve: (value: DetectResult) => void; reject: (error: Error) => void }
  >();
  let ready: { resolve: (value: ReadyInfo) => void; reject: (error: Error) => void } | null = null;
  const stageHandlers = new Set<StageHandler>([onStage]);

  function failAll(error: Error) {
    ready?.reject(error);
    ready = null;
    for (const request of pending.values()) request.reject(error);
    pending.clear();
  }

  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const message = event.data;
    if (message.type === "stage") {
      for (const handler of stageHandlers) handler(message.stage, message.progress);
    } else if (message.type === "ready") {
      ready?.resolve(message);
      ready = null;
    } else if (message.type === "result") {
      const request = pending.get(message.id);
      pending.delete(message.id);
      request?.resolve({
        detections: message.detections,
        inferenceMs: message.inferenceMs,
        backend: message.backend,
      });
    } else if (message.type === "error") {
      const error = coded(message.code, message.message);
      if (message.id !== undefined) {
        pending.get(message.id)?.reject(error);
        pending.delete(message.id);
      } else {
        failAll(error);
      }
    }
  };

  worker.onerror = (event) => {
    failAll(coded("WORKER_CRASHED", event.message || "The detector worker crashed."));
  };

  return {
    init: () =>
      new Promise<ReadyInfo>((resolve, reject) => {
        ready = { resolve, reject };
        const request: WorkerRequest = {
          type: "init",
          modelUrl: `/models/${entry.file}`,
          inputSize: entry.inputSize,
          classSlugs: entry.classes,
          confThreshold: 0.3,
          iouThreshold: 0.45,
          expectedSha256: entry.sha256,
        };
        worker.postMessage(request);
      }),
    detect: (bitmap: ImageBitmap) =>
      new Promise<DetectResult>((resolve, reject) => {
        const id = nextId;
        nextId += 1;
        pending.set(id, { resolve, reject });
        worker.postMessage({ type: "detect", id, bitmap } satisfies WorkerRequest, [bitmap]);
      }),
    onStage: (handler: StageHandler) => {
      stageHandlers.add(handler);
      return () => stageHandlers.delete(handler);
    },
    dispose: () => {
      worker.postMessage({ type: "dispose" } satisfies WorkerRequest);
      worker.terminate();
    },
  };
}

export type DetectorHandle = ReturnType<typeof spawnDetector>;

/**
 * Manages the detector worker lifecycle and exposes staged progress.
 * The model is only fetched when `run` is called (camera/photo step).
 */
export function useDetector() {
  const [state, setState] = React.useState<DetectorState>(INITIAL);
  const handleRef = React.useRef<DetectorHandle | null>(null);
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      handleRef.current?.dispose();
      handleRef.current = null;
    };
  }, []);

  const run = React.useCallback(async (image: Blob): Promise<DetectResult | null> => {
    setState((current) => ({
      ...current,
      status: "loading",
      stage: "downloading",
      progress: null,
      error: null,
    }));

    try {
      if (!handleRef.current) {
        const { entry, error } = await loadModelManifest();
        if (!entry) {
          const code = error ?? "MODEL_NOT_AVAILABLE";
          throw coded(code, "No trained model is available yet.");
        }
        handleRef.current = spawnDetector(entry, (stage, progress) => {
          if (!mountedRef.current) return;
          setState((current) => ({ ...current, stage, progress: progress ?? null }));
        });
        const readyInfo = await withTimeout(handleRef.current.init(), 90_000, "MODEL_TIMEOUT");
        if (mountedRef.current) {
          setState((current) => ({
            ...current,
            status: "ready",
            backend: readyInfo.backend,
            loadMs: readyInfo.loadMs,
            modelVersion: entry.version,
          }));
        }
      }

      const bitmap = await createImageBitmap(image);
      if (mountedRef.current) {
        setState((current) => ({ ...current, status: "running", stage: "analyzing" }));
      }
      const result = await withTimeout(
        handleRef.current.detect(bitmap),
        30_000,
        "INFERENCE_TIMEOUT",
      );
      if (mountedRef.current) {
        setState((current) => ({
          ...current,
          status: "done",
          detections: result.detections,
          inferenceMs: result.inferenceMs,
          backend: result.backend,
          stage: "ready",
        }));
      }
      return result;
    } catch (error) {
      const err = error as Error & { code?: string };
      handleRef.current?.dispose();
      handleRef.current = null;
      if (mountedRef.current) {
        setState((current) => ({
          ...current,
          status: "error",
          error: { code: err.code ?? "DETECTOR_ERROR", message: err.message },
        }));
      }
      return null;
    }
  }, []);

  const reset = React.useCallback(() => setState(INITIAL), []);

  return { ...state, run, reset };
}
