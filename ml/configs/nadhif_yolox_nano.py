"""
Nadhif detector experiment: YOLOX-Nano (Apache-2.0) on 6 merged waste classes.

This file is consumed by the upstream YOLOX training tools:
    python -m yolox.tools.train -f ml/configs/nadhif_yolox_nano.py -d 1 -b 16 --fp16

It has NOT been executed in the local environment (no GPU / no TACO images here).
Small API adjustments may be needed if the pinned upstream YOLOX commit changes;
the notebook records the resolved commit in the run log.
"""
import os
import sys
from pathlib import Path

from yolox.exp import Exp as MyExp

# Upstream YOLOX's SimOTA crashes on GT boxes with no candidate anchor (tiny
# TACO boxes). Apply the idempotent guard from ml/patch_yolox.py before the
# model is built, so any entry point (train, evaluate, export) is protected.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from patch_yolox import patch_yolox  # noqa: E402

patch_yolox(Path(sys.modules["yolox"].__file__).resolve().parent.parent)


class Exp(MyExp):
    def __init__(self):
        super().__init__()

        # --- Architecture: YOLOX-Nano -------------------------------------
        self.depth = 0.33
        self.width = 0.25
        self.depthwise = True
        self.act = "silu"
        self.exp_name = "nadhif-yolox-nano"

        # --- Reproducibility ----------------------------------------------
        self.seed = 42

        # --- Classes (must match ml/data/taxonomy.yaml) -------------------
        self.num_classes = 6
        self.class_names = ["plastic", "metal", "cardboard", "glass", "cigarette", "mixed"]

        # --- Input ---------------------------------------------------------
        self.input_size = (640, 640)
        self.test_size = (640, 640)
        self.mosaic_scale = (0.5, 1.5)
        self.random_size = (14, 26)  # smaller range for 640 than 480-832

        # --- Data (prepared by ml/data/prepare_taco.py) --------------------
        self.data_dir = os.environ.get("NADHIF_DATA", "ml/data/nadhif_coco")
        self.train_ann = "train.json"
        self.val_ann = "val.json"
        self.test_ann = "test.json"

        # --- Training schedule --------------------------------------------
        # Keep only the latest and best checkpoints (Kaggle disk is limited).
        self.save_history_ckpt = False
        self.max_epoch = 100
        self.warmup_epochs = 3
        self.eval_interval = 5
        self.no_aug_epochs = 10
        self.basic_lr_per_img = 0.01 / 64.0
        self.scheduler = "yoloxwarmcos"
        self.weight_decay = 5e-4
        self.momentum = 0.9

        # --- Augmentation ---------------------------------------------------
        self.mosaic_prob = 0.5
        self.mixup_prob = 0.0
        self.flip_prob = 0.5
        self.hsv_prob = 1.0
        self.enable_mixup = False

        # Class weighting is intentionally not hacked into YOLOX: the model
        # trains on the natural distribution and the imbalance is reported in
        # the evaluation instead (see docs/EVALUATION.md).
