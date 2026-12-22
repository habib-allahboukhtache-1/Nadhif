#!/usr/bin/env python3
"""Apply the Nadhif fix-ups to the upstream YOLOX checkout.

Currently one guard: SimOTA can crash with

    RuntimeError: selected index k out of range

when a ground-truth box is so small (after mosaic/resize) that no anchor
center falls inside it. The cost row for that GT is then empty, but
dynamic_ks is clamped to at least 1, so torch.topk asks for 1 element out
of 0. Skipping the empty row keeps the image's other GT boxes training
normally instead of killing the run.

Usage (after YOLOX has been cloned):
    python ml/patch_yolox.py --yolox-dir /kaggle/working/YOLOX
"""
import argparse
import os
from pathlib import Path

MARKER = "# Nadhif: skip empty SimOTA rows"

OLD = """        for gt_idx in range(num_gt):
            _, pos_idx = torch.topk(
                cost[gt_idx], k=dynamic_ks[gt_idx], largest=False
            )
            matching_matrix[gt_idx][pos_idx] = 1"""

NEW = f"""        for gt_idx in range(num_gt):
            if cost[gt_idx].numel() == 0:
                {MARKER} (tiny GT box, no candidate anchor)
                continue
            _, pos_idx = torch.topk(
                cost[gt_idx], k=dynamic_ks[gt_idx], largest=False
            )
            matching_matrix[gt_idx][pos_idx] = 1"""


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument(
        "--yolox-dir",
        type=Path,
        default=Path(os.environ.get("YOLOX_DIR", "YOLOX")),
        help="Root of the YOLOX checkout (default: $YOLOX_DIR or ./YOLOX).",
    )
    args = parser.parse_args()

    target = args.yolox_dir / "yolox" / "models" / "yolo_head.py"
    if not target.exists():
        raise SystemExit(f"[patch_yolox] not found: {target}")

    text = target.read_text(encoding="utf-8")
    if MARKER in text:
        print(f"[patch_yolox] already patched: {target}")
        return
    if OLD not in text:
        raise SystemExit(
            f"[patch_yolox] expected code not found in {target}; upstream YOLOX changed?"
        )
    target.write_text(text.replace(OLD, NEW), encoding="utf-8")
    print(f"[patch_yolox] guarded empty SimOTA rows in {target}")


if __name__ == "__main__":
    main()
