#!/usr/bin/env python3
"""
Prepare TACO for Nadhif training.

Steps
1. Validate that the taxonomy covers all 60 TACO categories exactly once.
2. Optionally verify that images exist locally (and drop missing ones).
3. Build a Nadhif COCO dataset (trainable classes only; others merged).
4. Create a deterministic 70/15/15 image-level split (fixed seed).
5. Write per-split COCO files, split manifests and a statistics report.

Runs inside the Kaggle/Colab notebook (or locally with annotations only):

    python ml/data/prepare_taco.py \
      --annotations ml/data/annotations.json \
      --images-dir ml/data/images \
      --taxonomy ml/data/taxonomy.yaml \
      --out-dir ml/data/nadhif_coco \
      --splits-dir ml/data/splits \
      --stats-out ml/data/stats.json

`--allow-missing-images` generates splits/statistics without image files
(used to commit the deterministic split files from a machine without the data).
"""
import argparse
import json
import os
import random
import statistics
from collections import Counter, defaultdict
from pathlib import Path

import yaml
from PIL import Image


def load_taxonomy(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as handle:
        taxonomy = yaml.safe_load(handle)
    classes = taxonomy["classes"]
    seen: dict[str, str] = {}
    for entry in classes:
        for category in entry["taco_categories"]:
            if category in seen:
                raise SystemExit(
                    f"TACO category '{category}' is mapped twice: {seen[category]} and {entry['slug']}"
                )
            seen[category] = entry["slug"]
    return taxonomy


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--annotations", type=Path, required=True)
    parser.add_argument("--taxonomy", type=Path, default=Path("ml/data/taxonomy.yaml"))
    parser.add_argument("--images-dir", type=Path, default=None)
    parser.add_argument("--out-dir", type=Path, default=Path("ml/data/nadhif_coco"))
    parser.add_argument("--splits-dir", type=Path, default=Path("ml/data/splits"))
    parser.add_argument("--stats-out", type=Path, default=Path("ml/data/stats.json"))
    parser.add_argument(
        "--allow-missing-images",
        action="store_true",
        help="Do not drop images that are absent locally (for split/stat generation).",
    )
    args = parser.parse_args()

    taxonomy = load_taxonomy(args.taxonomy)
    with args.annotations.open("r", encoding="utf-8") as handle:
        taco = json.load(handle)

    taco_categories = {category["id"]: category["name"] for category in taco["categories"]}
    mapping: dict[str, dict] = {}
    for entry in taxonomy["classes"]:
        for category in entry["taco_categories"]:
            mapping[category] = entry

    unknown = sorted(set(taco_categories.values()) - set(mapping))
    if unknown:
        raise SystemExit(f"TACO categories missing from taxonomy.yaml: {unknown}")

    # Keep only images that exist locally (and, when possible, match the
    # annotation size), unless explicitly allowed.
    images = []
    missing = 0
    mismatched = 0
    for image in taco["images"]:
        if args.images_dir is None or args.allow_missing_images:
            images.append(image)
            continue
        path = args.images_dir / image["file_name"]
        if not path.exists():
            missing += 1
            continue
        try:
            with Image.open(path) as handle:
                size = handle.size
        except Exception:
            missing += 1
            continue
        if size != (image["width"], image["height"]):
            mismatched += 1
            continue
        images.append(image)
    if missing:
        print(f"[prepare] dropped {missing} images that are not present in {args.images_dir}")
    if mismatched:
        print(
            f"[prepare] dropped {mismatched} images whose pixel size does not match the "
            "annotations (wrong file linked for that name)"
        )
    image_ids = {image["id"] for image in images}

    # Model classes = trainable classes, in taxonomy order.
    model_classes = [entry for entry in taxonomy["classes"] if entry["trainable"]]
    class_index = {entry["slug"]: index + 1 for index, entry in enumerate(model_classes)}
    merge_target = {
        entry["slug"]: entry.get("merged_into", "mixed")
        for entry in taxonomy["classes"]
        if not entry["trainable"]
    }

    annotations_by_image: dict[int, list[dict]] = defaultdict(list)
    category_counts: Counter = Counter()
    area_by_class: dict[str, list[float]] = defaultdict(list)
    for annotation in taco["annotations"]:
        if annotation["image_id"] not in image_ids:
            continue
        category = taco_categories[annotation["category_id"]]
        entry = mapping[category]
        slug = entry["slug"] if entry["trainable"] else merge_target[entry["slug"]]
        category_counts[slug] += 1
        area_by_class[slug].append(annotation["bbox"][2] * annotation["bbox"][3])
        annotations_by_image[annotation["image_id"]].append({**annotation, "nadhif_slug": slug})

    # Deterministic image-level split. No source/photographer metadata exists in
    # TACO, so potential scene leakage cannot be ruled out (documented in DATA.md).
    rng = random.Random(taxonomy["seed"])
    shuffled = [image["id"] for image in images]
    rng.shuffle(shuffled)
    ratio = taxonomy["split"]
    n_train = round(len(shuffled) * ratio["train"])
    n_val = round(len(shuffled) * ratio["val"])
    split_ids = {
        "train": shuffled[:n_train],
        "val": shuffled[n_train : n_train + n_val],
        "test": shuffled[n_train + n_val :],
    }

    image_by_id = {image["id"]: image for image in images}
    stats: dict = {
        "source": "TACO annotations.json",
        "taco_images": len(taco["images"]),
        "images_used": len(images),
        "taco_annotations": len(taco["annotations"]),
        "seed": taxonomy["seed"],
        "classes": {},
        "splits": {},
        "note": "Counts computed from the official TACO annotations with ml/data/prepare_taco.py.",
    }

    for entry in taxonomy["classes"]:
        slug = entry["slug"]
        target = slug if entry["trainable"] else merge_target[slug]
        areas = area_by_class.get(target, []) if entry["trainable"] else []
        stats["classes"][slug] = {
            "trainable": entry["trainable"],
            "merged_into": None if entry["trainable"] else target,
            "annotations": len(areas) if entry["trainable"] else None,
            "median_bbox_area_px": round(statistics.median(areas), 6) if areas else None,
        }

    args.out_dir.mkdir(parents=True, exist_ok=True)
    args.splits_dir.mkdir(parents=True, exist_ok=True)
    annotations_dir = args.out_dir / "annotations"
    annotations_dir.mkdir(parents=True, exist_ok=True)

    # YOLOX expects <data_dir>/annotations/<split>.json and
    # <data_dir>/{train2017,val2017}/<file_name>. Symlink the flat image folder
    # instead of copying 1,500 images per split.
    if args.images_dir is not None:
        for name in ("train2017", "val2017", "test2017"):
            link = args.out_dir / name
            if link.exists() or link.is_symlink():
                continue
            target = os.path.relpath(args.images_dir.resolve(), args.out_dir.resolve())
            try:
                os.symlink(target, link, target_is_directory=True)
            except OSError as error:
                print(f"[prepare] could not create {name} symlink ({error}); YOLOX will not find images")

    # Remove legacy root-level copies from earlier layouts.
    for split in ("train", "val", "test"):
        legacy = args.out_dir / f"{split}.json"
        if legacy.is_symlink() or legacy.exists():
            legacy.unlink()

    coco_categories = [
        {
            "id": class_index[entry["slug"]],
            "name": entry["slug"],
            "supercategory": "waste",
        }
        for entry in model_classes
    ]

    for split, ids in split_ids.items():
        manifest = {
            "seed": taxonomy["seed"],
            "split": split,
            "source": "TACO annotations.json",
            "images": [
                {"id": image_id, "file_name": image_by_id[image_id]["file_name"]}
                for image_id in sorted(ids)
            ],
        }
        with (args.splits_dir / f"{split}.json").open("w", encoding="utf-8") as handle:
            json.dump(manifest, handle, indent=2)
            handle.write("\n")

        split_images = [image_by_id[image_id] for image_id in sorted(ids)]
        split_annotations = []
        annotation_id = 1
        for image_id in sorted(ids):
            for annotation in annotations_by_image.get(image_id, []):
                split_annotations.append(
                    {
                        "id": annotation_id,
                        "image_id": image_id,
                        "category_id": class_index[annotation["nadhif_slug"]],
                        "bbox": annotation["bbox"],
                        "area": annotation["area"],
                        "iscrowd": annotation.get("iscrowd", 0),
                    }
                )
                annotation_id += 1

        coco = {
            "info": {
                "description": f"Nadhif/TACO {split} split (generated)",
                "version": "1.0",
                "source": "TACO (Trash Annotations in Context), tacodataset.org",
            },
            "licenses": taco.get("licenses", []),
            "images": split_images,
            "annotations": split_annotations,
            "categories": coco_categories,
        }
        with (annotations_dir / f"{split}.json").open("w", encoding="utf-8") as handle:
            json.dump(coco, handle)
            handle.write("\n")

        per_class = Counter(
            next(c for c in model_classes if class_index[c["slug"]] == ann["category_id"])["slug"]
            for ann in split_annotations
        )
        stats["splits"][split] = {
            "images": len(split_images),
            "annotations": len(split_annotations),
            "per_class": dict(sorted(per_class.items())),
        }

    with args.stats_out.open("w", encoding="utf-8") as handle:
        json.dump(stats, handle, indent=2)
        handle.write("\n")

    print(f"[prepare] images used: {len(images)} -- annotations: {sum(category_counts.values())}")
    for split, summary in stats["splits"].items():
        print(f"[prepare] {split}: {summary['images']} images -- {summary['annotations']} boxes -- {summary['per_class']}")
    print(f"[prepare] wrote {args.stats_out}")


if __name__ == "__main__":
    main()
