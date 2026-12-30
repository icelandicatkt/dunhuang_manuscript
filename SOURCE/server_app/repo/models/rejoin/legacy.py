"""Legacy v1 models for checkpoints trained before architecture upgrade."""
from __future__ import annotations

import torch
import torch.nn as nn
import torchvision.models as models


class RejoinBackboneV1(nn.Module):
    def __init__(self, pretrained: bool = False):
        super().__init__()
        weights = models.ResNet18_Weights.DEFAULT if pretrained else None
        resnet = models.resnet18(weights=weights)
        self.encoder = nn.Sequential(*list(resnet.children())[:-1])
        self.feature_dim = 512
        self.arch = "resnet18"

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.encoder(x).flatten(1)


class RejoinClassifierV1(nn.Module):
    def __init__(self, feat_dim: int = 512, hidden: int = 128):
        super().__init__()
        self.fusion = "concat"
        self.net = nn.Sequential(
            nn.Linear(feat_dim * 2, hidden),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(hidden, 1),
            nn.Sigmoid(),
        )

    def forward(self, feat1: torch.Tensor, feat2: torch.Tensor) -> torch.Tensor:
        return self.net(torch.cat([feat1, feat2], dim=1))


class PoseRegressorV1(nn.Module):
    def __init__(self, feat_dim: int = 512, hidden: int = 128):
        super().__init__()
        self.fusion = "concat"
        self.net = nn.Sequential(
            nn.Linear(feat_dim * 2, hidden),
            nn.ReLU(),
            nn.Linear(hidden, 3),
        )

    def forward(self, feat1: torch.Tensor, feat2: torch.Tensor) -> torch.Tensor:
        return self.net(torch.cat([feat1, feat2], dim=1))
