# Nadhif ML Pipeline (`ml/`)

Placeholder directory for **Phase 3: In-Browser Computer Vision**.

## Planned Architecture

- **Training environment:** Free Kaggle or Google Colab GPU (zero cost).
- **Dataset:** Public open-license waste detection dataset (exact source, version, and license will be verified and recorded in `docs/LICENSES.md` before training).
- **Export format:** ONNX (`opset` compatible with ONNX Runtime Web).
- **Inference:** Executed entirely in the citizen's browser via **ONNX Runtime Web** (WebGPU when supported, WASM fallback).
  - Zero server GPU cost
  - Zero cold starts
  - Citizen photos stay on device during detection

## Planned Contents

- `notebooks/` — reproducible training & evaluation notebooks
- `scripts/` — dataset preparation, ONNX export, quantization
- `weights/` — gitignored local checkpoints (`*.pt`, `*.onnx`)
