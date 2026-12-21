import { z } from "zod";
import type { ModelManifestEntry } from "./types";

const manifestEntrySchema = z.object({
  name: z.string().min(1),
  version: z.string().min(1),
  file: z.string().regex(/^[A-Za-z0-9._-]+\.onnx$/),
  sha256: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  inputSize: z.number().int().min(128).max(1280),
  classes: z.array(z.string().min(1)).min(1),
  status: z.enum(["ready", "not_yet_trained"]),
  metrics: z.record(z.string(), z.number()).optional(),
  createdAt: z.string(),
});

const manifestSchema = z.object({
  schemaVersion: z.literal(1),
  models: z.array(manifestEntrySchema),
  note: z.string().optional(),
});

export type ManifestResult =
  | { entry: ModelManifestEntry; error: null }
  | { entry: null; error: "MANIFEST_MISSING" | "MANIFEST_INVALID" | "MODEL_NOT_AVAILABLE" };

/** Loads /models/manifest.json and returns the first ready model, if any. */
export async function loadModelManifest(): Promise<ManifestResult> {
  try {
    const response = await fetch("/models/manifest.json");
    if (!response.ok) return { entry: null, error: "MANIFEST_MISSING" };
    const parsed = manifestSchema.safeParse(await response.json());
    if (!parsed.success) return { entry: null, error: "MANIFEST_INVALID" };
    const entry = parsed.data.models.find((model) => model.status === "ready");
    if (!entry) return { entry: null, error: "MODEL_NOT_AVAILABLE" };
    return { entry: entry as ModelManifestEntry, error: null };
  } catch {
    return { entry: null, error: "MANIFEST_MISSING" };
  }
}
