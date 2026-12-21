#!/usr/bin/env python3
"""
Export the trained Nadhif detector to ONNX and create fp16 / int8 variants.

- Fixed input shapes (default 640 and 416) so the browser always knows the shape.
- NMS stays OUT of the graph: the JS worker decodes and suppresses so boxes stay
  editable (and so PyTorch/ONNX raw outputs can be compared for parity).
- Records real file sizes and sha256 for apps/web/public/models/manifest.json.

NOT YET RUN here (no trained checkpoint in this environment). Run in the notebook.

Usage:
    python ml/export_onnx.py --exp ml/configs/nadhif_yolox_nano.py \
      --checkpoint YOLOX_outputs/nadhif-yolox-nano/best_ckpt.pth \
      --out-dir ml/artifacts/onnx --sizes 640 416
"""
import argparse
import hashlib
import json
import subprocess
import sys
from pathlib import Path

import onnx
import onnxruntime as ort
from onnxconverter_common import float16
from onnxruntime.quantization import QuantType, quantize_dynamic


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--exp", required=True)
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--out-dir", type=Path, default=Path("ml/artifacts/onnx"))
    parser.add_argument("--sizes", nargs="+", type=int, default=[640, 416])
    parser.add_argument("--opset", type=int, default=13)
    args = parser.parse_args()

    args.out_dir.mkdir(parents=True, exist_ok=True)
    metadata = {"opset": args.opset, "nms_in_graph": False, "variants": {}}

    for size in args.sizes:
        base = args.out_dir / f"nadhif-detector-{size}-fp32.onnx"
        command = [
            sys.executable,
            "-m",
            "yolox.tools.export_onnx",
            "-f",
            args.exp,
            "-c",
            str(args.checkpoint),
            "--output-name",
            str(base),
            "--opset",
            str(args.opset),
            "--input",
            str(size),
            str(size),
            "--no-onnxsim",
        ]
        print("[export]", " ".join(command))
        subprocess.run(command, check=True)

        onnx.checker.check_model(onnx.load(str(base)))

        fp16_path = args.out_dir / f"nadhif-detector-{size}-fp16.onnx"
        model = onnx.load(str(base))
        onnx.save(float16.convert_float_to_float16(model, keep_io_types=True), str(fp16_path))

        int8_path = args.out_dir / f"nadhif-detector-{size}-int8.onnx"
        quantize_dynamic(str(base), str(int8_path), weight_type=QuantType.QInt8)

        for variant, path in (("fp32", base), ("fp16", fp16_path), ("int8", int8_path)):
            session = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])
            input_shape = session.get_inputs()[0].shape
            metadata["variants"][f"{size}-{variant}"] = {
                "file": path.name,
                "size_bytes": path.stat().st_size,
                "size_mb": round(path.stat().st_size / 1_000_000, 2),
                "sha256": sha256(path),
                "input_shape": input_shape,
            }
            print(f"[export] {path.name}: {metadata['variants'][f'{size}-{variant}']['size_mb']} MB")

    (args.out_dir / "metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(f"[export] wrote {args.out_dir / 'metadata.json'}")
    print("[export] Accuracy of each variant is measured by ml/evaluate_onnx.py (not yet run).")


if __name__ == "__main__":
    main()
