# ML Pipeline — Reproduce from Scratch

> Status: the pipeline is implemented but **not yet executed** (no GPU in the development environment). Steps that require the notebook are marked ⏳.

## 0 · Prerequisites

- A free **Kaggle** account (phone-verified for GPU + Internet) or a **Colab** account.
- Free GPU quota is limited and changes over time; check the notebook settings/docs. The pipeline is designed to fit a single GPU session and to resume if it is interrupted.
- No credit card, no paid service.

## 1 · Get the data (inside the notebook)

```bash
# Official annotations (2.99 MB)
curl -L --retry 5 -o ml/data/annotations.json \
  https://raw.githubusercontent.com/pedropro/TACO/master/data/annotations.json

# Resumable image download (1500 images from img.tacodataset.org)
python ml/data/download_taco.py --annotations ml/data/annotations.json \
  --images-dir ml/data/images --workers 4 --retries 5
```

If you already have the images (e.g. a Kaggle dataset), skip the download and point `--images-dir` at them.

## 2 · Build the COCO dataset and the split

```bash
python ml/data/prepare_taco.py \
  --annotations ml/data/annotations.json \
  --images-dir ml/data/images \
  --taxonomy ml/data/taxonomy.yaml \
  --out-dir ml/data/nadhif_coco \
  --splits-dir ml/data/splits \
  --stats-out ml/data/stats.json
```

This validates the taxonomy (60 categories mapped exactly once) and writes `train/val/test.json`. Splits are deterministic (seed 42).

## 3 · Install the training stack (notebook)

```bash
pip install -r ml/requirements.txt
git clone --depth 1 https://github.com/Megvii-BaseDetection/YOLOX
cd YOLOX && pip install -e . && cd ..
```

We deliberately do **not** install YOLOX's own `requirements.txt`: it pins an old ONNX version that conflicts with the export stack. Kaggle/Colab already provide CUDA torch.

## 4 · Train (⏳ Kaggle/Colab GPU)

```bash
python -m yolox.tools.train -f ml/configs/nadhif_yolox_nano.py -d 1 -b 16 --fp16
# resume after an interruption:
python -m yolox.tools.train -f ml/configs/nadhif_yolox_nano.py -d 1 -b 16 --fp16 \
  -c YOLOX_outputs/nadhif-yolox-nano/last_epoch_ckpt.pth
```

- Config: `ml/configs/nadhif_yolox_nano.py` (YOLOX-Nano, 640 input, 100 epochs, seed 42, mosaic 0.5).
- Checkpoints, logs and tensorboard files land in `YOLOX_outputs/nadhif-yolox-nano/` (gitignored).
- Record the resolved YOLOX commit from the notebook log.

## 5 · Evaluate (⏳)

Choose thresholds on **validation only**, then evaluate the test split once:

```bash
python ml/evaluate.py --exp ml/configs/nadhif_yolox_nano.py \
  --checkpoint YOLOX_outputs/nadhif-yolox-nano/best_ckpt.pth \
  --ann ml/data/nadhif_coco/annotations/val.json --images ml/data/images \
  --out ml/artifacts/eval_val --tsize 640 --conf 0.3 --nms 0.45
```

Outputs: `metrics.json`, `predictions.json`, `confusion_matrix.csv`.

## 6 · Export and quantize (⏳)

```bash
python ml/export_onnx.py --exp ml/configs/nadhif_yolox_nano.py \
  --checkpoint YOLOX_outputs/nadhif-yolox-nano/best_ckpt.pth \
  --out-dir ml/artifacts/onnx --sizes 640 416
```

Produces fp32, fp16 and int8 variants with real sizes and sha256 in `metadata.json`.
Accuracy per variant:

```bash
python ml/evaluate_onnx.py --onnx ml/artifacts/onnx/nadhif-detector-640-fp16.onnx \
  --ann ml/data/nadhif_coco/annotations/val.json --images ml/data/images --tsize 640
```

## 7 · Parity (⏳)

```bash
python ml/parity_check.py --exp ml/configs/nadhif_yolox_nano.py \
  --checkpoint YOLOX_outputs/nadhif-yolox-nano/best_ckpt.pth \
  --onnx ml/artifacts/onnx/nadhif-detector-640-fp32.onnx \
  --images ml/data/images --limit 50 --tsize 640
```

Tolerances: `atol 1e-4`, `rtol 1e-3` on raw outputs (NMS is outside the graph).

## 8 · Local test set (Habib, once the model is frozen)

1. Collect 50–150 photos (`docs/DATA.md` protocol), strip EXIF.
2. Annotate in CVAT or Label Studio, export COCO to `ml/local_test/annotations.json`.
3. Evaluate **once**:
   ```bash
   python ml/evaluate.py --exp ... --checkpoint ... \
     --ann ml/local_test/annotations.json --images ml/local_test/images \
     --out ml/artifacts/eval_local
   ```

## 9 · Ship the model to the web app

```bash
cp ml/artifacts/onnx/nadhif-detector-640-fp16.onnx apps/web/public/models/
pnpm --filter @nadhif/web model:manifest -- --file nadhif-detector-640-fp16.onnx \
  --version 0.1.0 --input-size 640 --classes plastic,metal,cardboard,glass,cigarette,mixed
```

Then run `pnpm dev`, open `/report/new`, upload a photo and check the detections. `?debug=1` shows backend, load time, inference time and model version.

## 10 · Record every run

```bash
python ml/log_result.py --run yolox-nano-640 --phase baseline \
  --commit $(git rev-parse --short HEAD) --input-size 640 --epochs 100 \
  --map50 <measured> --map50-95 <measured> --notes "TACO test split"
```

`ml/runs/results.csv` is the single source of truth for experiments.

## Free-tier notes

- Kaggle/Colab GPU quotas are limited and can change; this pipeline fits in one session and resumes from checkpoints.
- The ONNX Runtime WASM runtime and model download happen in the browser, so there is no inference server cost.
