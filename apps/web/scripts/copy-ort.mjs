/**
 * Copies the ONNX Runtime Web WASM binaries into public/ort so they are served
 * from the same origin as the JS bundle (required: JS glue and .wasm must come
 * from the same ORT build).
 *
 * Run automatically by the web app's postinstall and `ort:assets`.
 */
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(here, "..");
const dist = resolve(webRoot, "node_modules/onnxruntime-web/dist");
const target = resolve(webRoot, "public/ort");

// wasm EP + jsep (WebGPU/WebNN). Multi-threaded WASM is disabled in our worker
// (no cross-origin isolation), so these are the only two artifacts needed.
const FILES = ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.jsep.wasm"];

mkdirSync(target, { recursive: true });
for (const file of FILES) {
  const source = resolve(dist, file);
  if (!existsSync(source)) {
    console.warn(`[ort] missing ${file} in onnxruntime-web/dist - skipping`);
    continue;
  }
  copyFileSync(source, resolve(target, file));
  console.log(`[ort] copied ${file} to public/ort/`);
}
