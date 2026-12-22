# Nadhif ML (`ml/`)

In-browser waste detection for Nadhif: **YOLOX-Nano** (Apache-2.0) fine-tuned on TACO, exported to ONNX and executed by ONNX Runtime Web in a Web Worker.

> Status: pipeline implemented, **not yet trained** (no GPU in the development environment). No accuracy number is claimed until the notebook runs.

## Contents

| Path                           | Purpose                                                                  |
| ------------------------------ | ------------------------------------------------------------------------ |
| `notebooks/nadhif_train.ipynb` | Thin Kaggle/Colab notebook: data → train → evaluate → export → artifacts |
| `configs/nadhif_yolox_nano.py` | Experiment config (6 classes, 640 input, 100 epochs, seed 42)            |
| `data/taxonomy.yaml`           | TACO (60 categories) → Nadhif classes mapping                            |
| `data/prepare_taco.py`         | Validates the taxonomy, builds COCO splits, writes statistics            |
| `data/download_taco.py`        | Resumable image downloader                                               |
| `data/splits/`                 | Deterministic committed split manifests (no images)                      |
| `data/stats.json`              | Real class counts and median box areas                                   |
| `evaluate.py`                  | COCO mAP, per-class AP, confusion matrix                                 |
| `evaluate_onnx.py`             | Accuracy of fp32/fp16/int8 ONNX variants                                 |
| `export_onnx.py`               | Fixed-shape ONNX export + fp16/int8 variants + sha256                    |
| `parity_check.py`              | PyTorch ↔ ONNX raw-output parity (atol 1e-4, rtol 1e-3)                  |
| `log_result.py`                | Appends a run to `runs/results.csv`                                      |
| `requirements.txt`             | Pinned notebook dependencies (torch comes from the runtime)              |

Full steps: [`docs/ML_PIPELINE.md`](../docs/ML_PIPELINE.md) · Data & licenses: [`docs/DATA.md`](../docs/DATA.md) · Model card: [`docs/MODEL_CARD.md`](../docs/MODEL_CARD.md).

## Quick start (in the notebook)

```bash
python ml/data/prepare_taco.py --annotations ml/data/annotations.json --images-dir ml/data/images
python -m yolox.tools.train -f ml/configs/nadhif_yolox_nano.py -d 1 -b 16 --fp16
python ml/evaluate.py --exp ml/configs/nadhif_yolox_nano.py --checkpoint <ckpt> --ann ml/data/nadhif_coco/annotations/val.json --images ml/data/images --out ml/artifacts/eval_val
python ml/export_onnx.py --exp ml/configs/nadhif_yolox_nano.py --checkpoint <ckpt> --sizes 640 416
```
