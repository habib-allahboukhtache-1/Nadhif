#!/usr/bin/env python3
"""
Append one run to ml/runs/results.csv (created with a header on first use).

Usage:
    python ml/log_result.py --run baseline --phase baseline \
        --config ml/configs/nadhif_yolox_nano.py --commit abc1234 \
        --input-size 640 --epochs 100 --map50 0.0 --map50-95 0.0 \
        --wall-time-min 0 --notes "not yet run"
"""
import argparse
import csv
import json
from datetime import datetime, timezone
from pathlib import Path

FIELDS = [
    "timestamp",
    "run",
    "phase",
    "config",
    "git_commit",
    "input_size",
    "epochs",
    "map50",
    "map50_95",
    "per_class_ap50",
    "model_size_mb",
    "inference_ms",
    "wall_time_min",
    "notes",
]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--run", required=True)
    parser.add_argument("--phase", default="baseline", choices=["baseline", "improvement-1", "improvement-2"])
    parser.add_argument("--config", default="ml/configs/nadhif_yolox_nano.py")
    parser.add_argument("--commit", default="")
    parser.add_argument("--input-size", type=int, default=640)
    parser.add_argument("--epochs", type=int, default=0)
    parser.add_argument("--map50", type=float, default=None)
    parser.add_argument("--map50-95", dest="map50_95", type=float, default=None)
    parser.add_argument("--per-class-ap50", default="{}", help="JSON object slug -> AP50")
    parser.add_argument("--model-size-mb", type=float, default=None)
    parser.add_argument("--inference-ms", type=float, default=None)
    parser.add_argument("--wall-time-min", type=float, default=None)
    parser.add_argument("--notes", default="")

    args = parser.parse_args()
    path = Path("ml/runs/results.csv")
    path.parent.mkdir(parents=True, exist_ok=True)
    is_new = not path.exists()

    with path.open("a", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=FIELDS)
        if is_new:
            writer.writeheader()
        writer.writerow(
            {
                "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                "run": args.run,
                "phase": args.phase,
                "config": args.config,
                "git_commit": args.commit,
                "input_size": args.input_size,
                "epochs": args.epochs,
                "map50": "" if args.map50 is None else args.map50,
                "map50_95": "" if args.map50_95 is None else args.map50_95,
                "per_class_ap50": args.per_class_ap50,
                "model_size_mb": "" if args.model_size_mb is None else args.model_size_mb,
                "inference_ms": "" if args.inference_ms is None else args.inference_ms,
                "wall_time_min": "" if args.wall_time_min is None else args.wall_time_min,
                "notes": args.notes,
            }
        )
    print(f"Logged run '{args.run}' to {path}")
    print(json.dumps({"map50": args.map50, "map50_95": args.map50_95}, indent=2))


if __name__ == "__main__":
    main()
