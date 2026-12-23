#!/usr/bin/env python3
"""Apply the Nadhif fix-ups to the upstream YOLOX checkout.

Two guards for SimOTA (the dynamic label assigner), both triggered by very
small ground-truth boxes (e.g. cigarette butts after mosaic/resize):

1. `torch.topk(cost[gt_idx], k=dynamic_ks[gt_idx])` crashes with
   "selected index k out of range" when a GT box has no candidate anchor,
   because dynamic_ks is clamped to at least 1 but the row is empty.
2. After skipping such rows, `del topk_ious, dynamic_ks, pos_idx` raises
   UnboundLocalError when no row was ever matched.

Each patch is idempotent and applied independently.

Usage (after YOLOX has been cloned):
    python ml/patch_yolox.py --yolox-dir /kaggle/working/YOLOX
"""
import argparse
import os
from pathlib import Path

PATCHES = [
    {
        "name": "simota-early-return",
        "marker": "# Nadhif: no anchor center falls inside any GT box",
        "old": """        n_candidate_k = min(10, pair_wise_ious.size(1))
        topk_ious, _ = torch.topk(pair_wise_ious, n_candidate_k, dim=1)""",
        "new": """        n_candidate_k = min(10, pair_wise_ious.size(1))
        if n_candidate_k == 0:
            # Nadhif: no anchor center falls inside any GT box (tiny boxes); nothing to match.
            # Note: this YOLOX returns (num_fg, gt_matched_classes, pred_ious, matched_gt_inds).
            fg_mask[fg_mask.clone()] = False
            empty = cost.new_zeros((0,))
            return 0, empty.long(), empty, empty.long()
        topk_ious, _ = torch.topk(pair_wise_ious, n_candidate_k, dim=1)""",
    },
    {
        "name": "simota-empty-row",
        "marker": "# Nadhif: skip empty SimOTA rows",
        "old": """        for gt_idx in range(num_gt):
            _, pos_idx = torch.topk(
                cost[gt_idx], k=dynamic_ks[gt_idx], largest=False
            )
            matching_matrix[gt_idx][pos_idx] = 1""",
        "new": """        for gt_idx in range(num_gt):
            if cost[gt_idx].numel() == 0:
                # Nadhif: skip empty SimOTA rows (tiny GT box, no candidate anchor)
                continue
            _, pos_idx = torch.topk(
                cost[gt_idx], k=dynamic_ks[gt_idx], largest=False
            )
            matching_matrix[gt_idx][pos_idx] = 1""",
    },
    {
        "name": "simota-del",
        "marker": "# Nadhif: pos_idx may be undefined",
        "old": "        del topk_ious, dynamic_ks, pos_idx",
        "new": "        del topk_ious, dynamic_ks  # Nadhif: pos_idx may be undefined",
    },
]


def patch_yolox(yolox_dir: Path) -> list[str]:
    """Apply every patch to the YOLOX checkout; returns the names applied now."""
    target = yolox_dir / "yolox" / "models" / "yolo_head.py"
    if not target.exists():
        raise SystemExit(f"[patch_yolox] not found: {target}")

    text = target.read_text(encoding="utf-8")
    applied = []
    for patch in PATCHES:
        if patch["marker"] in text:
            print(f"[patch_yolox] {patch['name']}: already applied")
            continue
        if patch["old"] not in text:
            raise SystemExit(
                f"[patch_yolox] {patch['name']}: expected code not found in {target}; "
                "upstream YOLOX changed?"
            )
        text = text.replace(patch["old"], patch["new"])
        applied.append(patch["name"])
        print(f"[patch_yolox] {patch['name']}: applied")

    if applied:
        target.write_text(text, encoding="utf-8")
        print(f"[patch_yolox] wrote {target}")
    return applied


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
    patch_yolox(args.yolox_dir)


if __name__ == "__main__":
    main()
