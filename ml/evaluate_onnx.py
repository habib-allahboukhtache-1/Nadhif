#!/usr/bin/env python3
"""
Evaluate ONNX variants (fp32/fp16/int8) on a COCO split to measure the real
accuracy loss of each format. Uses the same letterbox and YOLOX decode as the
browser worker (implemented again here in numpy for evaluation only).

NOT YET RUN here (no model artifacts in this environment).

Usage:
    python ml/evaluate_onnx.py --onnx ml/artifacts/onnx/nadhif-detector-640-fp16.onnx \
      --ann ml/data/nadhif_coco/annotations/val.json --images ml/data/images --tsize 640 --out ml/artifacts/eval_onnx
"""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
from pycocotools.coco import COCO
from pycocotools.cocoeval import COCOeval

STRIDES = (8, 16, 32)


def letterbox(image: np.ndarray, size: int):
    height, width = image.shape[:2]
    scale = min(size / width, size / height)
    drawn_w, drawn_h = round(width * scale), round(height * scale)
    pad_x, pad_y = (size - drawn_w) // 2, (size - drawn_h) // 2
    canvas = np.full((size, size, 3), 114, dtype=np.uint8)
    canvas[pad_y : pad_y + drawn_h, pad_x : pad_x + drawn_w] = cv2.resize(image, (drawn_w, drawn_h))
    return canvas, scale, pad_x, pad_y


def decode(output: np.ndarray, num_classes: int, size: int, conf: float):
    boxes = []
    anchor = 0
    for stride in STRIDES:
        grid = int(np.ceil(size / stride))
        for gy in range(grid):
            for gx in range(grid):
                row = output[anchor]
                objectness = row[4]
                if objectness <= 0:
                    anchor += 1
                    continue
                scores = objectness * row[5 : 5 + num_classes]
                class_index = int(scores.argmax())
                score = float(scores[class_index])
                if score >= conf:
                    cx = (row[0] + gx) * stride
                    cy = (row[1] + gy) * stride
                    w = np.exp(row[2]) * stride
                    h = np.exp(row[3]) * stride
                    boxes.append([cx - w / 2, cy - h / 2, w, h, score, class_index])
                anchor += 1
    return boxes


def nms(boxes, iou_threshold):
    if not boxes:
        return []
    kept = []
    for class_index in sorted({box[5] for box in boxes}):
        group = sorted([box for box in boxes if box[5] == class_index], key=lambda b: -b[4])
        while group:
            best = group.pop(0)
            kept.append(best)
            remaining = []
            for candidate in group:
                ax, ay, aw, ah = best[:4]
                bx, by, bw, bh = candidate[:4]
                ix = max(0, min(ax + aw, bx + bw) - max(ax, bx))
                iy = max(0, min(ay + ah, by + bh) - max(ay, by))
                inter = ix * iy
                union = aw * ah + bw * bh - inter
                if union <= 0 or inter / union < iou_threshold:
                    remaining.append(candidate)
            group = remaining
    return kept


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--onnx", type=Path, required=True)
    parser.add_argument("--ann", type=Path, required=True)
    parser.add_argument("--images", type=Path, required=True)
    parser.add_argument("--tsize", type=int, default=640)
    parser.add_argument("--conf", type=float, default=0.3)
    parser.add_argument("--iou", type=float, default=0.45)
    parser.add_argument("--out", type=Path, default=Path("ml/artifacts/eval_onnx"))
    args = parser.parse_args()

    args.out.mkdir(parents=True, exist_ok=True)
    if not args.onnx.exists():
        print(f"[evaluate_onnx] skipped: {args.onnx} does not exist")
        return
    session = ort.InferenceSession(str(args.onnx), providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name
    num_classes = (session.get_outputs()[0].shape[-1] or 11) - 5

    coco = COCO(str(args.ann))
    predictions = []
    for image_id in coco.getImgIds():
        info = coco.loadImgs(image_id)[0]
        image = cv2.imread(str(args.images / info["file_name"]))
        if image is None:
            continue
        canvas, scale, pad_x, pad_y = letterbox(image, args.tsize)
        tensor = np.transpose(canvas.astype(np.float32), (2, 0, 1))[None]  # 0..255 like YOLOX
        output = session.run(None, {input_name: tensor})[0][0]
        for x, y, w, h, score, class_index in nms(decode(output, num_classes, args.tsize, args.conf), args.iou):
            predictions.append(
                {
                    "image_id": int(image_id),
                    "category_id": int(class_index) + 1,
                    "bbox": [
                        max(0, (x - pad_x) / scale),
                        max(0, (y - pad_y) / scale),
                        w / scale,
                        h / scale,
                    ],
                    "score": score,
                }
            )

    (args.out / f"{args.onnx.stem}.predictions.json").write_text(json.dumps(predictions), encoding="utf-8")
    if not predictions:
        print("No predictions - check the model output format.")
        return

    coco_dt = coco.loadRes(str(args.out / f"{args.onnx.stem}.predictions.json"))
    evaluator = COCOeval(coco, coco_dt, "bbox")
    evaluator.evaluate()
    evaluator.accumulate()
    evaluator.summarize()
    metrics = {
        "onnx": args.onnx.name,
        "size_mb": round(args.onnx.stat().st_size / 1_000_000, 2),
        "map50": float(evaluator.stats[1]),
        "map50_95": float(evaluator.stats[0]),
        "conf": args.conf,
        "iou": args.iou,
    }
    (args.out / f"{args.onnx.stem}.metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
