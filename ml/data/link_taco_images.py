#!/usr/bin/env python3
"""Link the TACO release images to the filenames the annotations expect.

The Zenodo release is an archive of the TACO repository: images are nested
(e.g. TACO/data/batch_1/000006.jpg) and *basenames are not unique* across
batch folders. Matching by basename alone silently pairs an image with the
annotations of a different photo, and the COCO boxes then no longer fit the
image, which makes training unable to learn.

This script:
- indexes every extracted image by basename,
- for each annotation, picks a candidate whose pixel size equals the
  annotation width/height (PIL reads only the header, so it is fast),
- hard-links (or copies) it to images-dir/<file_name>,
- removes previously linked files whose size does not match.

Usage:
    python ml/data/link_taco_images.py \
        --annotations ml/data/annotations.json \
        --release-dir ml/data/taco_release \
        --images-dir ml/data/images
"""
import argparse
import glob
import json
import os
import shutil
from pathlib import Path

from PIL import Image


def image_size(path: Path) -> tuple[int, int] | None:
    try:
        with Image.open(path) as image:
            return image.size
    except Exception:
        return None


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--annotations", type=Path, required=True)
    parser.add_argument("--release-dir", type=Path, required=True)
    parser.add_argument("--images-dir", type=Path, required=True)
    args = parser.parse_args()

    with args.annotations.open(encoding="utf-8") as handle:
        taco = json.load(handle)

    by_name: dict[str, list[str]] = {}
    for source in glob.glob(str(args.release_dir / "**" / "*.jpg"), recursive=True):
        by_name.setdefault(os.path.basename(source), []).append(source)

    args.images_dir.mkdir(parents=True, exist_ok=True)
    linked = relinked = missing = 0
    for image in taco["images"]:
        expected = (image["width"], image["height"])
        target = args.images_dir / image["file_name"]

        if target.exists():
            if image_size(target) == expected:
                linked += 1
                continue
            target.unlink()  # wrong image for these annotations: re-link below
            relinked += 1

        chosen = None
        for source in by_name.get(os.path.basename(image["file_name"]), []):
            if image_size(Path(source)) == expected:
                chosen = source
                break
        if chosen is None:
            missing += 1
            continue

        target.parent.mkdir(parents=True, exist_ok=True)
        try:
            os.link(chosen, target)
        except OSError:
            shutil.copy2(chosen, target)
        linked += 1

    print(
        f"[link_taco] linked: {linked} · re-linked (wrong size): {relinked} · "
        f"missing or size mismatch in the release: {missing} / {len(taco['images'])}"
    )
    if missing:
        print("[link_taco] those images are dropped by prepare_taco.py")


if __name__ == "__main__":
    main()
