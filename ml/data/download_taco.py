#!/usr/bin/env python3
"""
Resumable TACO image downloader (runs inside Kaggle/Colab, never in CI).

- Reads data/annotations.json (official TACO annotations).
- Skips images that already exist and validate.
- Retries with backoff, limited concurrency, and a progress log.
- Writes a download_report.json with successes/failures.

Usage:
    python ml/data/download_taco.py --annotations ml/data/annotations.json \
        --images-dir ml/data/images --workers 4 --retries 5
"""
import argparse
import json
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from PIL import Image


def valid_image(path: Path) -> bool:
    try:
        with Image.open(path) as image:
            image.verify()
        return True
    except Exception:
        return False


def download(url: str, target: Path, retries: int) -> tuple[bool, str]:
    if target.exists() and valid_image(target):
        return True, "cached"

    for attempt in range(1, retries + 1):
        try:
            request = urllib.request.Request(
                url,
                headers={
                    # Flickr (and many mirrors) reject non-browser user agents.
                    "User-Agent": (
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) "
                        "Chrome/126.0 Safari/537.36"
                    )
                },
            )
            with urllib.request.urlopen(request, timeout=60) as response:
                data = response.read()
            temp = target.with_suffix(target.suffix + ".part")
            temp.write_bytes(data)
            if not valid_image(temp):
                temp.unlink(missing_ok=True)
                raise ValueError("downloaded file is not a valid image")
            temp.replace(target)
            return True, "downloaded"
        except (urllib.error.URLError, TimeoutError, ValueError, OSError) as error:
            if attempt == retries:
                return False, str(error)
            time.sleep(min(30, 2**attempt))
    return False, "unknown"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--annotations", type=Path, required=True)
    parser.add_argument("--images-dir", type=Path, required=True)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--retries", type=int, default=5)
    parser.add_argument("--limit", type=int, default=0, help="0 = all images")
    args = parser.parse_args()

    data = json.loads(args.annotations.read_text(encoding="utf-8"))
    images = data["images"][: args.limit or None]
    args.images_dir.mkdir(parents=True, exist_ok=True)

    results = {"downloaded": 0, "cached": 0, "failed": []}
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {
            pool.submit(
                download,
                image.get("flickr_url") or image.get("coco_url"),
                args.images_dir / image["file_name"],
                args.retries,
            ): image
            for image in images
            if image.get("flickr_url") or image.get("coco_url")
        }
        for index, future in enumerate(as_completed(futures), start=1):
            image = futures[future]
            ok, detail = future.result()
            if ok:
                results[detail] += 1
            else:
                results["failed"].append({"file_name": image["file_name"], "error": detail})
            if index % 50 == 0:
                print(f"[download] {index}/{len(futures)} · failed so far: {len(results['failed'])}")

    (args.images_dir.parent / "download_report.json").write_text(
        json.dumps(results, indent=2), encoding="utf-8"
    )
    print(f"Done: {results['downloaded']} downloaded, {results['cached']} cached, {len(results['failed'])} failed")
    if results["failed"]:
        print("Re-run the script to retry the failures (it is resumable).")


if __name__ == "__main__":
    main()
