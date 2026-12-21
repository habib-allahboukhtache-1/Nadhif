#!/usr/bin/env python3
"""
Independent reference implementation of severity-v1.1.

Used ONLY to compute the expected values stored in
apps/web/src/lib/severity/vectors.json. It intentionally does not import the
TypeScript or SQL implementations: three separate implementations must agree.

Usage:
    python scripts/severity_reference.py
"""
import json
import math
from pathlib import Path

VECTORS = Path("apps/web/src/lib/severity/vectors.json")


def round_half_away(value, digits=2):
    """Match SQL round(numeric) and JS Math.round for positive values."""
    scale = 10**digits
    return math.floor(value * scale + 0.5) / scale


def severity(detections, hazardous, config):
    grid = int(config["grid"])
    target = float(config["coverageTarget"])
    w_cov = float(config["weights"]["coverage"])
    w_conf = float(config["weights"]["confidence"])
    hazard_mult = float(config["hazardMultiplier"])

    boxes = []
    for detection in detections:
        x, y, w, h = detection["bbox"]
        boxes.append(
            {
                "x1": x,
                "x2": x + w,
                "y1": y,
                "y2": y + h,
                "weight": detection["confidence"] * (hazard_mult if hazardous[detection["class"]] else 1.0),
                "confidence": detection["confidence"],
            }
        )

    total = 0.0
    for gy in range(grid):
        cy = (gy + 0.5) / grid
        for gx in range(grid):
            cx = (gx + 0.5) / grid
            best = 0.0
            for box in boxes:
                if box["x1"] <= cx < box["x2"] and box["y1"] <= cy < box["y2"]:
                    best = max(best, box["weight"])
            total += best

    coverage = round_half_away(total / (grid * grid), 6)
    coverage_term = round_half_away(min(1.0, coverage / target), 6)
    max_conf = round_half_away(max((box["confidence"] for box in boxes), default=0.0), 6)
    score = round_half_away(min(100.0, max(0.0, 100 * (w_cov * coverage_term + w_conf * max_conf))))
    level = 1 + sum(1 for threshold in config["thresholds"] if score >= threshold)
    return {"score": score, "level": level, "coverage": coverage}


def main():
    data = json.loads(VECTORS.read_text(encoding="utf-8"))
    for vector in data["vectors"]:
        vector["expected"] = severity(vector["detections"], data["classes"], data["config"])
    VECTORS.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    for vector in data["vectors"]:
        print(f"{vector['name']:<58} score={vector['expected']['score']:>6} level={vector['expected']['level']}")


if __name__ == "__main__":
    main()
