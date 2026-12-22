# Evaluation Protocol

> Status: **not yet run.** No model has been trained, so no metric is reported here. This document defines exactly how the numbers will be produced, so they can't be hand-picked later.

## Datasets

| Set                             | Role          | Used for                                                  |
| ------------------------------- | ------------- | --------------------------------------------------------- |
| TACO train split                | training      | weights only                                              |
| TACO val split                  | validation    | early stopping, confidence/NMS thresholds, error analysis |
| TACO test split                 | test          | **one** final report                                      |
| Local test set (Habib's photos) | external test | **one** final report after the model is frozen            |

The local set is never used for training, threshold selection or augmentation choices.

## Metrics

- **mAP50** and **mAP50-95** (COCO bbox).
- **Per-class AP50, precision and recall** at `maxDets=100`.
- **Confusion matrix** at IoU 0.5 (greedy match by score; unmatched predictions → background, unmatched GT → background column).
- Detection counts per image (density), not just averages.

Produced by `ml/evaluate.py` → `metrics.json`, `per_class.csv`, `confusion_matrix.csv`.

## Threshold selection

1. Sweep `conf ∈ {0.1, 0.2, 0.3, 0.4, 0.5}` and `NMS IoU ∈ {0.4, 0.45, 0.5, 0.6}` on **validation**.
2. Pick the pair maximizing mAP50-95 (ties → higher precision).
3. Freeze and apply to test + local set. Record the sweep in `ml/runs/results.csv`.

The current browser defaults (`0.3` / `0.45`) are **untuned** until this sweep exists.

## Error analysis (to fill after the first run)

At least **20 failure examples** from the validation split, each with an image crop, prediction, ground truth and category:

| Category                  |   Count | Example figure | Note                      |
| ------------------------- | ------: | -------------- | ------------------------- |
| Small objects             | pending | pending        | cigarettes/caps at 640 px |
| Occlusion                 | pending | pending        | partially hidden piles    |
| Glare / bad light         | pending | pending        | reflections, night        |
| Vegetation / camouflage   | pending | pending        | litter among leaves       |
| Ambiguous class           | pending | pending        | paper vs cardboard, caps  |
| Unseen waste type         | pending | pending        | furniture, rubble, tires  |
| Localization error        | pending | pending        | box too loose/tight       |
| Duplicate boxes           | pending | pending        | NMS failure               |
| Background false positive | pending | pending        | texture confused          |

Figures go in `docs/figures/` (generated from the notebook artifacts, never hand-drawn).

## Expected results

The local test set is expected to score **lower** than TACO because of:

- a different country, camera and waste mix (domain gap),
- bulky dumps that TACO barely contains,
- different lighting and clutter.

We will report it plainly even if mAP is low. A low number with an honest error analysis is worth more than a cherry-picked high one.

## Reproduce

```bash
# validation (choose thresholds)
python ml/evaluate.py --exp ml/configs/nadhif_yolox_nano.py --checkpoint <best_ckpt> \
  --ann ml/data/nadhif_coco/annotations/val.json --images ml/data/images --out ml/artifacts/eval_val \
  --tsize 640 --conf 0.3 --nms 0.45

# test (once)
python ml/evaluate.py --exp ml/configs/nadhif_yolox_nano.py --checkpoint <best_ckpt> \
  --ann ml/data/nadhif_coco/annotations/test.json --images ml/data/images --out ml/artifacts/eval_test \
  --tsize 640 --conf 0.3 --nms 0.45

# local set (once, after freezing)
python ml/evaluate.py --exp ml/configs/nadhif_yolox_nano.py --checkpoint <best_ckpt> \
  --ann ml/local_test/annotations.json --images ml/local_test/images --out ml/artifacts/eval_local
```

## Reporting rules

- Every number is labeled with the dataset and split it came from.
- No number is copied from a paper into the model card (only the authors' COCO benchmarks may be cited as such, clearly attributed).
- Bad results stay in the report.
