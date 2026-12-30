"""Build / load rejoin models with backward-compatible checkpoints."""
from __future__ import annotations

from pathlib import Path

import torch
import torch.nn as nn

from models.rejoin.backbone import RejoinBackbone
from models.rejoin.classifier import PoseRegressor, RejoinClassifier
from models.rejoin.legacy import PoseRegressorV1, RejoinBackboneV1, RejoinClassifierV1

DEFAULT_MODEL_CONFIG: dict = {
    "arch": "resnet34",
    "fusion": "diff_mul",
    "hidden": 256,
}

LEGACY_MODEL_CONFIG: dict = {
    "arch": "resnet18",
    "fusion": "concat",
    "hidden": 128,
    "version": 1,
}


def is_legacy_checkpoint(ckpt: dict) -> bool:
    return "model_config" not in ckpt


def normalize_model_config(config: dict | None) -> dict:
    base = dict(DEFAULT_MODEL_CONFIG)
    if config:
        base.update(config)
    return base


def build_rejoin_models(
    config: dict | None = None,
    *,
    pretrained: bool = False,
    device: torch.device | None = None,
) -> tuple[nn.Module, nn.Module, nn.Module, dict]:
    cfg = normalize_model_config(config)
    if cfg.get("version") == 1:
        backbone = RejoinBackboneV1(pretrained=pretrained)
        classifier = RejoinClassifierV1(feat_dim=backbone.feature_dim, hidden=cfg["hidden"])
        pose_regressor = PoseRegressorV1(feat_dim=backbone.feature_dim, hidden=cfg["hidden"])
    else:
        backbone = RejoinBackbone(arch=cfg["arch"], pretrained=pretrained)
        feat_dim = backbone.feature_dim
        classifier = RejoinClassifier(
            feat_dim=feat_dim,
            hidden=cfg["hidden"],
            fusion=cfg["fusion"],
        )
        pose_regressor = PoseRegressor(
            feat_dim=feat_dim,
            hidden=cfg["hidden"],
            fusion=cfg["fusion"],
        )
    if device is not None:
        backbone = backbone.to(device)
        classifier = classifier.to(device)
        pose_regressor = pose_regressor.to(device)
    return backbone, classifier, pose_regressor, cfg


def load_rejoin_checkpoint(
    ckpt_path: str | Path,
    device: torch.device,
) -> tuple[tuple[torch.nn.Module, torch.nn.Module, torch.nn.Module], dict]:
    ckpt = torch.load(ckpt_path, map_location=device, weights_only=True)
    cfg = LEGACY_MODEL_CONFIG if is_legacy_checkpoint(ckpt) else normalize_model_config(ckpt.get("model_config"))
    backbone, classifier, pose_regressor, cfg = build_rejoin_models(cfg, pretrained=False, device=device)
    backbone.load_state_dict(ckpt["backbone"])
    classifier.load_state_dict(ckpt["classifier"])
    pose_regressor.load_state_dict(ckpt["pose_regressor"])
    return (backbone, classifier, pose_regressor), cfg
