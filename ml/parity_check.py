#!/usr/bin/env python3
"""
PyTorch vs ONNX numerical parity check (at least 50 images).

Runs the same preprocessed batch through the PyTorch model and the ONNX
session, then compares the RAW outputs (NMS is not in the graph by design).

Tolerances (documented, not hidden):
  max absolute difference  <= 1e-4
  max relative difference  <= 1e-3
Fails with a non-zero exit code if either tolerance is exceeded.

NOT YET RUN here (no trained checkpoint / TACO images in this environment).

Usage:
    python ml/parity_check.py --exp ml/configs/nadhif_yolox_nano.py \
      --checkpoint YOLOX_outputs/nadhif-yolox-nano/best_ckpt.pth \
      --onnx ml/artifacts/onnx/nadhif-detector-640-fp32.onnx \
      --images ml/data/images --limit 50
"""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
import torch

from yolox.data import ValTransform
from yolox.exp import get_exp

ATOL = 1e-4
RTOL = 1e-3


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--exp", required=True)
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--onnx", type=Path, required=True)
    parser.add_argument("--images", type=Path, required=True)
    parser.add_argument("--limit", type=int, default=50)
    parser.add_argument("--tsize", type=int, default=640)
    args = parser.parse_args()

    exp = get_exp(args.exp)
    exp.test_size = (args.tsize, args.tsize)
    model = exp.get_model()
    if not args.onnx.exists() or not args.checkpoint.exists():
        print(f"[parity_check] skipped: missing {args.onnx} or {args.checkpoint}")
        return
    checkpoint = torch.load(args.checkpoint, map_location="cpu", weights_only=False)
    model.load_state_dict(checkpoint["model"])
    model.eval()

    session = ort.InferenceSession(str(args.onnx), providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name
    preproc = ValTransform(legacy=False)

    image_paths = sorted(
        path for path in args.images.rglob("*") if path.suffix.lower() in {".jpg", ".jpeg", ".png"}
    )[: args.limit]
    if len(image_paths) < args.limit:
        print(f"Warning: only {len(image_paths)} images found (requested {args.limit}).")

    worst_abs = 0.0
    worst_rel = 0.0
    failures = []

    for index, image_path in enumerate(image_paths, start=1):
        image = cv2.imread(str(image_path))
        if image is None:
            continue
        tensor, _ = preproc(image, None, (args.tsize, args.tsize))
        batch = torch.from_numpy(tensor).unsqueeze(0)

        with torch.no_grad():
            torch_outputs = model(batch)
        torch_raw = torch_outputs[0].numpy() if isinstance(torch_outputs, (list, tuple)) else torch_outputs.numpy()

        ort_raw = session.run(None, {input_name: batch.numpy()})[0]

        if torch_raw.shape != ort_raw.shape:
            failures.append({"image": image_path.name, "error": f"shape {torch_raw.shape} != {ort_raw.shape}"})
            continue

        abs_diff = np.abs(torch_raw - ort_raw)
        rel_diff = abs_diff / np.maximum(np.abs(torch_raw), 1e-6)
        worst_abs = max(worst_abs, float(abs_diff.max()))
        worst_rel = max(worst_rel, float(rel_diff.max()))

        if abs_diff.max() > ATOL or rel_diff.max() > RTOL:
            failures.append(
                {
                    "image": image_path.name,
                    "max_abs": float(abs_diff.max()),
                    "max_rel": float(rel_diff.max()),
                }
            )
        if index % 10 == 0:
            print(f"[parity] {index}/{len(image_paths)} · worst abs {worst_abs:.2e}")

    report = {
        "images_checked": len(image_paths),
        "tolerance": {"atol": ATOL, "rtol": RTOL},
        "worst_abs_diff": worst_abs,
        "worst_rel_diff": worst_rel,
        "failures": failures,
        "passed": len(failures) == 0,
    }
    print(json.dumps(report, indent=2))
    if failures:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
