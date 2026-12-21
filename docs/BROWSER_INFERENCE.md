# Browser Inference

> Status: the pipeline, worker, caching, editor and fallbacks are implemented and the app builds. **Real model inference has not been run** because no trained model exists yet. Timings are therefore not reported.

## Architecture

```mermaid
sequenceDiagram
    participant UI as Report wizard (main thread)
    participant Hook as useDetector
    participant W as Web Worker
    participant ORT as ONNX Runtime Web
    participant C as Cache API

    UI->>Hook: run(compressed photo)
    Hook->>W: init {modelUrl, classes, thresholds, sha256}
    W->>C: match(model URL)
    alt cached
        C-->>W: ArrayBuffer
    else not cached
        W->>C: fetch + stream progress, then put()
    end
    W->>ORT: InferenceSession.create(buffer, [webgpu, wasm])
    W->>ORT: warm-up run
    W-->>Hook: ready {backend, loadMs, warmupMs}
    Hook->>W: detect {id, ImageBitmap} (transferable)
    W->>ORT: session.run(NCHW tensor)
    W-->>Hook: result {detections, inferenceMs, backend}
    Hook-->>UI: editable boxes
```

## Runtime facts (verified)

- `onnxruntime-web` **1.31.1** (installed from npm).
- WASM binaries are copied from `node_modules/onnxruntime-web/dist` into `public/ort/` by `scripts/copy-ort.mjs` (postinstall + `pnpm ort:assets`) and are **gitignored** (14.8 MB plain, 29.5 MB JSEP for WebGPU).
- `ort.env.wasm.wasmPaths = "/ort/"`, `ort.env.wasm.numThreads = 1`, `ort.env.logLevel = "error"`.
- **Single-threaded WASM on purpose:** multi-threaded WASM requires `crossOriginIsolated` (COOP/COEP headers). Those headers would break cross-origin embeds and are not guaranteed in every deployment, so we opt out. WebGPU is tried first and does not need them.
- WebGPU is attempted first; if session creation fails, the worker retries with the WASM execution provider.
- The worker is created only when the user reaches the photo/detection step, so the landing page never pays for it.

## Preprocessing (matches YOLOX exactly)

1. Letterbox to a square input (default 640): scale = min(size/w, size/h), centered, fill 114.
2. RGB channels, NCHW float32, **0–255 values** (YOLOX does not normalize; dividing by 255 would silently destroy accuracy).
3. Half-open boxes `[x, x+w)` in every implementation.

## Postprocessing (TypeScript, unit tested)

- Decode `[1, anchors, 5 + C]` with strides 8/16/32: `cx = (tx + gx) * stride`, `w = exp(tw) * stride`, score = objectness × class score.
- Class-aware NMS (`IoU 0.45`) so boxes of different classes never suppress each other.
- Map back through the letterbox transform, clamp to the image, normalize to 0..1, cap at 100 boxes.
- **NMS stays in JavaScript** (not in the ONNX graph) so boxes remain editable and the raw PyTorch/ONNX outputs stay comparable for parity.

## Model loading, integrity and caching

- `apps/web/public/models/manifest.json` lists versioned entries with `file`, `sha256`, `sizeBytes`, `inputSize` and `classes`.
- The worker verifies the sha256 with WebCrypto before creating a session (if a real hash is present) and stores the model in the Cache API (`nadhif-models-v1`).
- Removing a model entry or bumping its version forces a reload.
- If the manifest is empty or invalid, the UI falls back to manual boxes with an honest message.

## UX states and failure handling

- Staged progress: `downloading` (with %), `initializing`, `warming`, `analyzing`.
- Timeouts: 90 s for model init, 30 s per inference; on timeout or crash the worker is terminated and the user can retry or continue manually.
- **The app is never blocked by the model:** the user can always add boxes by drawing on the photo, correct classes, remove boxes and submit.
- Payload: `{class, confidence, bbox}` with normalized coordinates, ≤100 items, plus `model_version` and `user_edited`.

## Human-in-the-loop editing

- Model boxes are shown in the accent color; manually added or edited boxes in amber.
- Remove a box with its × button, change its class in the list, or drag on the photo to add a missing box.
- Any edit sets `user_edited = true` (stored in `reports.user_edited`, migration 021).
- The UI says "Detection suggestions" and that they can be wrong.

## Debug panel

Open `/report/new?debug=1` to see: status, backend (WebGPU/WASM), model load time, inference time, model version and error code. **No telemetry is sent anywhere** — the data stays in the tab.

## What is verified locally vs. pending

| Item                                                     | Status                                         |
| -------------------------------------------------------- | ---------------------------------------------- |
| Worker bundles with Next 16 / Turbopack                  | ✅ production build passes                     |
| Letterbox math, decode, NMS                              | ✅ 16 unit tests                               |
| Manual fallback + report submission with a drawn box     | ✅ Playwright against the local Supabase stack |
| Model download, checksum, WebGPU/WASM inference, timings | ⛔ not yet run (no trained model)              |
| fp16/int8 accuracy loss                                  | ⛔ not yet run                                 |

## Deployment size notes

The ORT WASM (14.8–29.5 MB) and the model (target ≤15 MB) are static assets. Hosting plan limits were not re-verified in this environment; check the current Vercel/Cloudflare limits before Phase 7 (see `docs/DECISIONS.md`).
