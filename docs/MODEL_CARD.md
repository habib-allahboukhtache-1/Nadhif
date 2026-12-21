# Nadhif Waste Detector — Model Card

## Model details

| Item         | Value                                                                           |
| ------------ | ------------------------------------------------------------------------------- |
| Name         | `nadhif-detector`                                                               |
| Version      | `0.1.0` (planned; **no model file is published yet**)                           |
| Task         | Object detection (bounding boxes), 6 waste classes                              |
| Architecture | YOLOX-Nano (Apache-2.0), anchor-free, CSPDarknet-Nano + PAN + decoupled head    |
| Parameters   | 0.91 M (as published by the YOLOX authors)                                      |
| Input        | RGB image, letterboxed, fixed size 640 (also exported at 416)                   |
| Output       | `[1, anchors, 5 + 6]` raw predictions; decoded + class-aware NMS in the browser |
| Runtime      | ONNX Runtime Web in a Web Worker (WebGPU, WASM fallback)                        |
| License      | Code Apache-2.0 (YOLOX); weights: see "License and provenance"                  |

## Status

**Not yet trained or evaluated.** The training notebook (`ml/notebooks/nadhif_train.ipynb`) is ready to run on a free Kaggle/Colab GPU, but it has not been run by the project author (no GPU/dataset in the development environment). **No accuracy number is claimed.** Every metric below is filled only from artifacts actually produced by a run.

## Intended use

- Assisting citizens and volunteers in spotting and sizing waste piles in Nadhif.
- Producing **editable suggestions** (boxes, classes, confidence) that a human reviews before submitting.
- Prioritizing cleanup sites with a transparent heuristic severity score.

## Out of scope / not for

- **Enforcement, policing or accusing anyone.** Outputs are suggestions for volunteers, not evidence.
- Identifying who dumped waste, people, faces, plates or vehicles.
- Medical, safety-critical or legal decisions.
- Precise waste weight or volume measurement (the kg figure is a labeled placeholder).

## Training data

- TACO (Trash Annotations in Context), 1,500 images / 4,784 annotations, remapped from 60 categories to 6 trainable classes.
- Split 70/15/15 by image, fixed seed 42 (see `docs/DATA.md` for counts and leakage caveats).
- TACO is mostly individual litter photographed in the wild, not bulky illegal dumps → **domain gap**.
- Data was not collected from Algeria or North Africa specifically → **geographic bias**.
- Images come from Flickr/OpenLitterMap with mixed licenses (715 unknown, 319 CC, 466 ODbL). Images are not redistributed in this repo.

## Metrics

**Status: not yet measured.** Do not quote numbers for this model until they come from a real run.

To fill this table: run the notebook, then copy `ml/artifacts/eval_test/metrics.json` and `eval_val/metrics.json` here verbatim.

| Metric                 | TACO val         | TACO test        | Local test set (Habib's photos) |
| ---------------------- | ---------------- | ---------------- | ------------------------------- |
| mAP50                  | not yet measured | not yet measured | not yet measured                |
| mAP50-95               | not yet measured | not yet measured | not yet measured                |
| Per-class AP50         | not yet measured | not yet measured | not yet measured                |
| Confusion matrix       | not yet measured | not yet measured | not yet measured                |
| ONNX fp16 size         | not yet measured | —                | —                               |
| Browser inference time | not yet measured | —                | —                               |

Thresholds (`conf 0.3`, `NMS IoU 0.45`) are untuned defaults and must be chosen on the validation split before the test split is read.

## Expected limitations and failure modes (to verify, not claims)

These are hypotheses to check in the error analysis, not measured results:

- Small objects (cigarettes, caps) at 640 px.
- Occluded or partly hidden objects.
- Glare, night photos, motion blur.
- Vegetation and camouflage backgrounds.
- Ambiguous classes (paper vs cardboard, metal vs plastic caps).
- Unseen waste types (furniture, tires, rubble piles) absent from TACO.

## Ethical considerations

- **Privacy:** photos are re-encoded client-side, which strips EXIF. Faces and license plates can still appear; the flag/hide flow and moderator tools exist, and face/plate blurring is deferred to Phase 6.
- **Misuse:** the model must not be used to target individuals. Nadhif never stores or infers identity.
- **Bias:** TACO is not representative of Algeria, of low-income neighborhoods, or of bulky dumps. Metrics will not transfer automatically.
- **Human in the loop:** every detection is editable and the user can submit without the model.

## License and provenance

- YOLOX code and pretrained weights: Apache-2.0 (verified on the official repository).
- Training data: TACO (repo MIT; per-image licenses mixed, see `docs/DATA.md`). Whether trained weights are affected by image licenses is an open question — **not legal advice**.
- ONNX Runtime / onnxruntime-web: MIT.
- This model card and the training scripts: MIT (same as the Nadhif repository).

## How to reproduce

See `docs/ML_PIPELINE.md`.
