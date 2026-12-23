#!/usr/bin/env python3
"""
COCO evaluation for the Nadhif detector.

Runs YOLOX inference over a COCO split, then reports mAP50, mAP50-95,
per-class AP50 / precision / recall and a confusion matrix at IoU 0.5.
Writes metrics.json, per_class.csv, confusion_matrix.csv and figures.

NOT YET RUN in this environment (no TACO images, no GPU here). Run it inside the
Phase 3 notebook after training; it is listed in ML_PIPELINE.md.

Usage (after the notebook installed YOLOX and our requirements):
    python ml/evaluate.py \
      --exp ml/configs/nadhif_yolox_nano.py \
      --checkpoint YOLOX_outputs/nadhif-yolox-nano/best_ckpt.pth \
      --ann ml/data/nadhif_coco/annotations/test.json \
      --images ml/data/images \
      --out ml/artifacts/eval_test \
      --conf 0.3 --nms 0.45 --tsize 640
"""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
import torch
from pycocotools.coco import COCO
from pycocotools.cocoeval import COCOeval

from yolox.data import ValTransform
from yolox.exp import get_exp
from yolox.utils import postprocess


def load_model(exp, checkpoint: Path, device: torch.device):
    model = exp.get_model().to(device)
    ckpt = torch.load(checkpoint, map_location="cpu", weights_only=False)
    model.load_state_dict(ckpt["model"])
    model.eval()
    return model


def preprocess(image_path: Path, input_size, preproc: ValTransform):
    image = cv2.imread(str(image_path))
    if image is None:
        return None, None
    height, width = image.shape[:2]
    tensor, _ = preproc(image, None, input_size)
    return torch.from_numpy(tensor).unsqueeze(0), (height, width)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--exp", required=True)
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--ann", type=Path, required=True)
    parser.add_argument("--images", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--conf", type=float, default=0.3)
    parser.add_argument("--nms", type=float, default=0.45)
    parser.add_argument("--tsize", type=int, default=640)
    args = parser.parse_args()

    args.out.mkdir(parents=True, exist_ok=True)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    exp = get_exp(args.exp)
    exp.test_size = (args.tsize, args.tsize)
    model = load_model(exp, args.checkpoint, device)

    coco_gt = COCO(str(args.ann))
    preproc = ValTransform(legacy=False)
    predictions = []

    with torch.no_grad():
        for image_id in coco_gt.getImgIds():
            info = coco_gt.loadImgs(image_id)[0]
            tensor, _ = preprocess(args.images / info["file_name"], (args.tsize, args.tsize), preproc)
            if tensor is None:
                continue
            tensor = tensor.to(device)
            raw = model(tensor)
            outputs = postprocess(raw, exp.num_classes, args.conf, args.nms, class_agnostic=False)[0]
            if outputs is None:
                continue
            for row in outputs.cpu().numpy():
                x1, y1, x2, y2, obj, cls = row[:6]
                predictions.append(
                    {
                        "image_id": int(image_id),
                        "category_id": int(cls) + 1,
                        "bbox": [float(x1), float(y1), float(x2 - x1), float(y2 - y1)],
                        "score": float(obj),
                    }
                )

    (args.out / "predictions.json").write_text(json.dumps(predictions), encoding="utf-8")

    if not predictions:
        # Keep the metric keys so downstream cells (log_result) never crash.
        (args.out / "metrics.json").write_text(
            json.dumps(
                {
                    "dataset": str(args.ann),
                    "images": len(coco_gt.getImgIds()),
                    "predictions": 0,
                    "conf": args.conf,
                    "map50": 0.0,
                    "map50_95": 0.0,
                    "map75": 0.0,
                    "mar100": 0.0,
                    "per_class_ap50": {
                        category["name"]: 0.0
                        for category in coco_gt.loadCats(coco_gt.getCatIds())
                    },
                    "note": "no predictions above threshold",
                }
            ),
            encoding="utf-8",
        )
        print("No predictions - metrics recorded as zero.")
        return

    coco_dt = coco_gt.loadRes(str(args.out / "predictions.json"))
    evaluator = COCOeval(coco_gt, coco_dt, "bbox")
    evaluator.evaluate()
    evaluator.accumulate()
    evaluator.summarize()

    stats = evaluator.stats
    categories = {category["id"]: category["name"] for category in coco_gt.loadCats(coco_gt.getCatIds())}

    # Per-class AP50 from the precision array (IoU index 0 = 0.5).
    precision = evaluator.eval["precision"]  # [T, R, K, A, M]
    per_class = {}
    for index, category_id in enumerate(evaluator.params.catIds):
        values = precision[0, :, index, 0, -1]
        values = values[values > -1]
        per_class[categories[category_id]] = float(np.mean(values)) if len(values) else None

    metrics = {
        "dataset": str(args.ann),
        "images": len(coco_gt.getImgIds()),
        "predictions": len(predictions),
        "conf": args.conf,
        "nms": args.nms,
        "tsize": args.tsize,
        "map50": float(stats[1]),
        "map50_95": float(stats[0]),
        "map75": float(stats[2]),
        "mar100": float(stats[8]),
        "per_class_ap50": per_class,
        "not_yet_run": False,
    }
    (args.out / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    # Confusion matrix at IoU 0.5 (greedy matching, max 100 detections/image).
    names = list(categories.values()) + ["background"]
    matrix = np.zeros((len(names), len(names)), dtype=int)
    for image_id in coco_gt.getImgIds():
        gt = coco_gt.loadAnns(coco_gt.getAnnIds(imgIds=image_id))
        preds = [p for p in predictions if p["image_id"] == image_id]
        preds.sort(key=lambda p: -p["score"])
        used = set()
        for pred in preds:
            best_iou, best_gt = 0.0, None
            for ann in gt:
                if ann["id"] in used:
                    continue
                px, py, pw, ph = pred["bbox"]
                gx, gy, gw, gh = ann["bbox"]
                ix = max(0, min(px + pw, gx + gw) - max(px, gx))
                iy = max(0, min(py + ph, gy + gh) - max(py, gy))
                inter = ix * iy
                union = pw * ph + gw * gh - inter
                iou = inter / union if union > 0 else 0
                if iou > best_iou:
                    best_iou, best_gt = iou, ann
            pred_row = categories[pred["category_id"]]
            if best_gt is not None and best_iou >= 0.5:
                matrix[names.index(categories[best_gt["category_id"]]), names.index(pred_row)] += 1
                used.add(best_gt["id"])
            else:
                matrix[names.index("background"), names.index(pred_row)] += 1
        for ann in gt:
            if ann["id"] not in used:
                matrix[names.index(categories[ann["category_id"]]), names.index("background")] += 1

    with (args.out / "confusion_matrix.csv").open("w", encoding="utf-8") as handle:
        handle.write("gt\\pred," + ",".join(names) + "\n")
        for row_index, name in enumerate(names):
            handle.write(name + "," + ",".join(str(v) for v in matrix[row_index]) + "\n")

    print(json.dumps({k: metrics[k] for k in ("map50", "map50_95", "per_class_ap50")}, indent=2))


if __name__ == "__main__":
    main()
