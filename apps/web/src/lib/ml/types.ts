/** Shared types for the in-browser detector. */

export type DetectorBackend = "webgpu" | "wasm";

export type DetectorStage = "downloading" | "initializing" | "warming" | "analyzing" | "ready";

export interface ModelManifestEntry {
  name: string;
  version: string;
  file: string;
  sha256: string;
  sizeBytes: number;
  inputSize: number;
  classes: string[];
  status: "ready" | "not_yet_trained";
  metrics?: Record<string, number>;
  createdAt: string;
}

export interface ModelManifest {
  schemaVersion: 1;
  models: ModelManifestEntry[];
}

/** Normalized detection inside the original image (0..1). */
export interface Detection {
  classSlug: string;
  confidence: number;
  bbox: [number, number, number, number];
}

export type WorkerRequest =
  | {
      type: "init";
      modelUrl: string;
      inputSize: number;
      classSlugs: string[];
      confThreshold: number;
      iouThreshold: number;
      expectedSha256?: string;
    }
  | { type: "detect"; id: number; bitmap: ImageBitmap }
  | { type: "dispose" };

export type WorkerResponse =
  | { type: "stage"; stage: DetectorStage; progress?: number }
  | {
      type: "ready";
      backend: DetectorBackend;
      loadMs: number;
      warmupMs: number;
    }
  | {
      type: "result";
      id: number;
      detections: Detection[];
      inferenceMs: number;
      backend: DetectorBackend;
      imageWidth: number;
      imageHeight: number;
    }
  | { type: "error"; id?: number; code: string; message: string };
