# Data Sources, Licenses and Splits (Phase 3)

> Honesty note: this document separates **verified facts** (fetched from the official source or computed from the official annotations) from **assumptions**. Nothing here is a legal conclusion.

## 1. Primary dataset: TACO (Trash Annotations in Context)

| Property            | Value                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------- |
| Website             | http://tacodataset.org                                                                        |
| Repository          | https://github.com/pedropro/TACO (MIT license on the **toolkit/annotations repo**)            |
| Paper               | TACO: Trash Annotations in Context for Litter Detection (arXiv 2003.06975)                    |
| Images              | **1,500** (verified from `annotations.json`)                                                  |
| Annotations         | **4,784** instance annotations, COCO format                                                   |
| Categories          | **60** TACO categories in 28 super-categories                                                 |
| Image hosting       | Flickr originals mirrored to `img.tacodataset.org`; Zenodo DOI `10.5281/zenodo.3587843`       |
| Annotation download | `https://raw.githubusercontent.com/pedropro/TACO/master/data/annotations.json` (used here)    |
| Image download      | Official Zenodo release `TACO.zip` (2.72 GB, resumable): `https://zenodo.org/records/3587843` |
| Release license     | **CC BY 4.0** (verified via the Zenodo record API, December 2026)                             |

### Per-image licensing (the important caveat)

The TACO repo is MIT-licensed, the Zenodo dataset release is **CC BY 4.0**, but the **images are not all uniform**: many come from Flickr/OpenLitterMap with their own licenses. The `license` field of the 1,500 images in the official annotations is:

| Value                                   | Images  |
| --------------------------------------- | ------- |
| `null` (unknown)                        | **715** |
| `CC`                                    | **319** |
| `ODBL (c) OpenLitterMap & Contributors` | **466** |

Consequences we act on:

- **We do not redistribute TACO images in this repository.** The notebook downloads them; `ml/data/images/` is gitignored.
- The trained weights' license status with respect to the training images is **not something this document settles**. If TACO is used beyond a portfolio/research context, ask a lawyer. The model card states the provenance and this uncertainty plainly.
- Attribution for OpenLitterMap (ODbL) images is recorded in `docs/LICENSES.md`.
- The `null` license images are a known risk; a future dataset version could filter to explicitly licensed images only. That filter is not implemented yet.

## 2. Nadhif taxonomy (`ml/data/taxonomy.yaml`)

All 60 TACO categories are mapped exactly once (validated by `prepare_taco.py`). Counts and median box areas below were **computed from the official annotations** with `prepare_taco.py`.

| Nadhif class |    Trainable | TACO annotations | Median bbox area (px²) | Rationale                                                                    |
| ------------ | -----------: | ---------------: | ---------------------: | ---------------------------------------------------------------------------- |
| `plastic`    |          yes |        **2,252** |                 55,588 | Dominant material: film, bottles, caps, bags, cups, foam, straws             |
| `cigarette`  |          yes |          **667** |              **1,656** | TACO's most annotated category; kept separate to expose small-object failure |
| `mixed`      |          yes |          **563** |                  6,726 | Unlabeled litter + rope + merged rare classes                                |
| `metal`      |          yes |          **551** |                 47,368 | Cans, foil, caps, aerosol, scrap                                             |
| `cardboard`  |          yes |          **497** |                142,415 | Paper and cartons merged (visually ambiguous apart)                          |
| `glass`      |          yes |          **254** |                 13,900 | Bottles, jars, cups, broken glass                                            |
| `textile`    | no → `mixed` |              (7) |                      — | Too few examples (shoes/gloves) to learn honestly                            |
| `organic`    | no → `mixed` |              (8) |                      — | Too few examples; a per-class metric would be noise                          |
| `e_waste`    | no → `mixed` |              (2) |                      — | Too few examples; kept for the bulky-waste phase                             |
| **Total**    |              |        **4,784** |                        | Every annotation is mapped                                                   |

### Why cigarettes are kept but barely affect severity

- They are the **smallest** objects: median box area 1,656 px² vs 142,415 px² for cardboard (~86× smaller), so at 640 px many become a few pixels.
- The severity sensitivity analysis (`docs/SEVERITY.md`) shows that missing a cigarette box changes the score by **−0.08 points**, while missing the largest box changes it by **−23.22**.
- Decision: **keep `cigarette` as a model class** (it is 14% of annotations and hiding it would inflate mAP), but accept that its severity contribution is negligible. This is documented instead of silently dropping it.

### Excluded / merged classes

`textile`, `organic` and `e_waste` are defined in the taxonomy but merged into `mixed` for training because each has < 20 annotations. They can be trained later with the bulky-waste datasets.

## 3. Other dataset candidates (checked, mostly rejected)

| Candidate                                             | Domain                         | License status                                                   | Decision                                 | Reason                                                                                 |
| ----------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------- |
| **TACO**                                              | Individual litter, in the wild | Repo MIT; images mixed (715 unknown, 319 CC, 466 ODbL)           | **Accept**                               | Official COCO annotations, free, detection-ready; license caveats documented           |
| **OpenLitterMap**                                     | Litter reports on a map        | ODbL (per TACO image field)                                      | Accept as **source of TACO images only** | ODbL attribution required; no separate download used here                              |
| **UAVVaste**                                          | Aerial drone views of waste    | Not verified for this repo                                       | Reject (for now)                         | Aerial domain gap; license must be verified before use                                 |
| **AerialWaste**                                       | Aerial illegal dumping         | Commonly CC BY-NC 4.0 (not verified here)                        | Reject                                   | Non-commercial restriction would block reuse; verify before any future use             |
| **Open Images V7**                                    | General objects                | Images vary (CC BY variants), annotations CC BY 4.0 (per Google) | Reject                                   | No dedicated illegal-dumping class; huge download vs marginal value                    |
| **Kaggle waste classification sets** (TrashNet-style) | Single object, centered        | Varies per uploader                                              | Reject                                   | Classification, not detection; no boxes                                                |
| **Roboflow "waste detection" datasets**               | Various                        | Varies per project (often CC BY 4.0)                             | Not accepted                             | Each project's license and provenance must be checked individually; none verified here |
| **Local test set (Habib's photos)**                   | Real dumping sites in Algeria  | Owned by the collector                                           | **Accept for evaluation only**           | Never trained on; see §5                                                               |

"Not verified" means exactly that: it was not accepted without a verified license.

The TACO domain gap is real: TACO is mostly individual litter, while illegal dumps contain furniture, tires, rubble and bag piles. Bulky-waste data is deferred to Phase 5, where additional datasets can be vetted.

## 4. Splits (deterministic, seed 42)

Generated by `prepare_taco.py` and committed as `ml/data/splits/{train,val,test}.json` (image ids and file names only, no images).

| Split       | Images | Boxes | plastic | cigarette | mixed | metal | cardboard | glass |
| ----------- | -----: | ----: | ------: | --------: | ----: | ----: | --------: | ----: |
| train (70%) |  1,050 | 3,215 |   1,514 |       413 |   328 |   391 |       353 |   216 |
| val (15%)   |    225 |   823 |     402 |        98 |   156 |    93 |        59 |    15 |
| test (15%)  |    225 |   746 |     336 |       156 |    79 |    67 |        85 |    23 |

**Leakage risk (documented, not solved):** TACO has no photographer/source metadata, so images taken from the same location or Flickr user could end up in different splits. Splitting is by image id, which prevents exact duplicates but not scene-level leakage. Metrics must be read with that caveat.

## 5. Local test set (collected by Habib, never trained on)

### Collection protocol

- **50–150 photos** of real dumping or littering sites near you.
- Varied distance (1–15 m), angle, lighting (day, dusk), weather and surfaces.
- **No identifiable faces or license plates.** If unavoidable, blur them before exporting.
- **No home locations in metadata:** strip EXIF (the export step below does it), and do not photograph your own address.
- Shoot with the phone's normal camera; keep the original resolution.
- Store images in `ml/local_test/images/` (gitignored).

### Annotation guide (CVAT or Label Studio, both free/no card)

1. Create a project with **bounding boxes** and the six trainable Nadhif classes (`plastic`, `metal`, `cardboard`, `glass`, `cigarette`, `mixed`).
2. Draw a tight box around **each distinct waste object or pile**; if a pile is unidentifiable, use `mixed`.
3. Do **not** box shadows, background patterns, or objects smaller than ~10 px.
4. Box occluded objects if ≥ 30% is visible.
5. If you use an open-vocabulary detector to pre-label, **review every single box** before export; the guide must say pre-labeling was used in the dataset notes.
6. Export as **COCO 1.0** to `ml/local_test/annotations.json`.
7. Strip EXIF from every image: `exiftool -all= -overwrite_original ml/local_test/images/*` or re-save through any image editor.

### Use

The local set is used **once**, after the model is frozen, with `ml/evaluate.py --ann ml/local_test/annotations.json --images ml/local_test/images`. It must never influence thresholds, epochs or augmentation choices. Expect lower metrics than TACO: different camera, country, waste mix and class distribution.

## 6. Data layout on disk (all gitignored except the taxonomy, splits and stats)

```
ml/data/
  annotations.json        # official TACO annotations (downloaded)
  images/                 # 1500 TACO images (downloaded)
  nadhif_coco/            # prepared COCO: annotations/{train,val,test}.json + train2017/val2017/test2017/ image dirs (YOLOX layout)
  splits/                 # committed: deterministic image ids
  stats.json              # committed: class counts + median areas
  taxonomy.yaml           # committed: the mapping
ml/local_test/
  images/                 # gitignored personal photos
  annotations.json        # gitignored COCO export
```
