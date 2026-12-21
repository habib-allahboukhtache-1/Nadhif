# Phase 3 Report — In-Browser Waste Detection & Severity v1

**Project:** Nadhif (نظيف) · _Spot it. Pin it. Clear it._
**Context:** portfolio / case-study project
**Repo:** https://github.com/habib-allahboukhtache-1/Nadhif
**Sub-phase:** P3. The detector pipeline is implemented end to end; **model training has not run** in this environment, so no accuracy number is claimed.

---

## 1. What was built

### Data (`ml/data`)

- `taxonomy.yaml`: all **60 TACO categories mapped exactly once** into **9 Nadhif classes** (6 trainable), validated by the preparer.
- `prepare_taco.py`: builds Nadhif COCO splits, writes committed split manifests and statistics.
- `download_taco.py`: resumable, retrying image downloader for unreliable connections.
- Committed `splits/{train,val,test}.json` and `stats.json` (image ids only, no images).

### Training (`ml/`)

- `configs/nadhif_yolox_nano.py`: YOLOX-Nano, 6 classes, 640 input, 100 epochs, seed 42.
- `requirements.txt` with PyPI versions verified in December 2026.
- `notebooks/nadhif_train.ipynb`: 21 cells (13 code) covering data → train (resumable) → eval → ONNX export/quantization → parity → logging → artifacts.
- `evaluate.py`, `evaluate_onnx.py`, `export_onnx.py`, `parity_check.py`, `log_result.py`, `runs/results.csv`.

### Browser inference (`apps/web`)

- Web Worker (`src/workers/detector.worker.ts`) with ONNX Runtime Web **1.31.1**, WebGPU first and WASM fallback, single-threaded WASM, same-origin `.wasm` assets.
- Model manifest with sha256 + Cache API caching + streamed download progress.
- Letterbox, YOLOX decode, class-aware NMS, mapping back to image coordinates — all pure, unit-tested functions.
- Editable detection UI: remove boxes, correct classes, draw missing boxes; model vs manual badges.
- Manual fallback: a failed/slow/missing model never blocks submission.
- `model_version` and `user_edited` persisted (migration 021), `cigarette` waste class added (022).
- Debug panel at `/report/new?debug=1` (backend, load time, inference time, model version, error code; no telemetry).

### Severity v1.1

- finalized in SQL (`compute_severity`), TypeScript (`severity.ts`) and an independent Python reference;
- union-of-areas grid coverage, hazard weighting, documented precision policy;
- 12 shared fixtures, 24 pgTAP assertions and 16 TypeScript tests prove parity;
- sensitivity analysis in `docs/SEVERITY.md`.

---

## 2. Decisions and why

Full log in `docs/DECISIONS.md` (D026–D034). Summary:

| Decision                                        | Why                                                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| YOLOX-Nano (Apache-2.0) over YOLO11n (AGPL-3.0) | Permissive license, 0.91 M params, official ONNX export. AGPL implications are documented, not assumed. |
| Detection only, union box coverage              | Segmentation doubles browser cost for a heuristic score.                                                |
| 6 trainable classes out of 9                    | Real annotation counts: 7–8 examples for textile/organic, 2 for e-waste.                                |
| NMS in JS                                       | Editable boxes, tunable thresholds, raw-output parity.                                                  |
| Single-threaded WASM                            | No COOP/COEP cross-origin isolation requirements.                                                       |
| Cache API + sha256 manifest                     | Unreliable connections; integrity; simple invalidation.                                                 |
| Human-in-the-loop + manual fallback             | The model is a suggestion, never a gate.                                                                |
| Local test set never used for tuning            | It is the only external-domain evaluation.                                                              |

---

## 3. Real numbers (measured locally)

| Fact                         | Value                                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| TACO annotations             | 1,500 images · 4,784 annotations · 60 categories (official file, 2.99 MB)                         |
| TACO image license fields    | 715 unknown · 319 CC · 466 ODbL                                                                   |
| Nadhif trainable annotations | plastic 2,252 · cigarette 667 · mixed 563 · metal 551 · cardboard 497 · glass 254                 |
| Median box area              | cigarette **1,656 px²** vs cardboard **142,415 px²** (~86×)                                       |
| Splits                       | train 1,050 images / 3,215 boxes · val 225 / 823 · test 225 / 746                                 |
| Severity fixtures            | 12 vectors · 3 independent implementations agree                                                  |
| pgTAP tests                  | **138 passed** (incl. 24 severity parity assertions)                                              |
| Vitest tests                 | **47 passed** (incl. 16 severity, 16 ML pipeline)                                                 |
| Playwright tests             | **28 passed** (incl. guest sign-in → upload → manual box → submit → detail, and two-tab Realtime) |
| ORT WASM asset sizes         | 14.8 MB (WASM) · 29.5 MB (WebGPU/JSEP), gitignored                                                |
| Production build             | Passes                                                                                            |

---

## 4. What could not be run here (marked _not yet run_)

- **Training** on Kaggle/Colab (no GPU session was run; the notebook is ready).
- **mAP / per-class metrics / confusion matrix** on TACO val/test and on the local test set.
- **ONNX file sizes and fp16/int8 accuracy loss** (no trained checkpoint).
- **PyTorch↔ONNX parity on the real model** (the script exists; it needs a checkpoint).
- **Real browser inference timing** and WebGPU measurements.
- **Local test set** evaluation (Habib's photos are not collected yet).

These are intentionally not filled with estimates. `docs/MODEL_CARD.md` and `docs/EVALUATION.md` show `not yet measured` instead.

---

## 5. Known gaps

- The detector is not trained, so `/report/new` currently always falls back to manual boxes.
- Thresholds (`conf 0.3`, `NMS 0.45`) are untuned defaults.
- The YOLOX experiment config follows the upstream API but has not been executed; small adjustments may be needed for the pinned YOLOX commit.
- TACO has no source metadata → possible scene leakage between splits (documented).
- 715 TACO images have unknown licenses; images are not redistributed, but the weights' license status is unresolved (not legal advice).
- The local test set, error-analysis figures and model card metrics are pending.
- Hosting asset limits were not re-verified in this environment.

---

## 6. What I need next

**To finish Phase 3:**

1. Run `ml/notebooks/nadhif_train.ipynb` on Kaggle/Colab (GPU + Internet) and download the artifact zip into `ml/artifacts/`.
2. Collect and annotate 50–150 local photos (protocol in `docs/DATA.md`), export COCO to `ml/local_test/`.
3. Send me the artifacts: I will run the ONNX parity, write the manifest with sha256, fill the model card with the measured numbers and run the browser detection test.

**For Phase 4 (live map):** nothing blocking yet; MapLibre + OpenFreeMap are already verified as keyless and free.
