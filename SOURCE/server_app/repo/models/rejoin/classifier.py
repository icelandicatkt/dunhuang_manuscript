import torch
import torch.nn as nn


def pair_features(feat1: torch.Tensor, feat2: torch.Tensor, fusion: str) -> torch.Tensor:
    """Fuse twin features for matching heads."""
    if fusion == "concat":
        return torch.cat([feat1, feat2], dim=1)
    if fusion == "diff_mul":
        return torch.cat([feat1, feat2, torch.abs(feat1 - feat2), feat1 * feat2], dim=1)
    raise ValueError(f"Unknown fusion mode: {fusion}")


def fusion_dim(feat_dim: int, fusion: str) -> int:
    if fusion == "concat":
        return feat_dim * 2
    if fusion == "diff_mul":
        return feat_dim * 4
    raise ValueError(f"Unknown fusion mode: {fusion}")


class RejoinClassifier(nn.Module):
    """缀合二分类器：双塔特征融合后输出同源概率。"""

    def __init__(self, feat_dim: int = 512, hidden: int = 256, fusion: str = "diff_mul"):
        super().__init__()
        self.fusion = fusion
        in_dim = fusion_dim(feat_dim, fusion)
        self.net = nn.Sequential(
            nn.Linear(in_dim, hidden),
            nn.BatchNorm1d(hidden),
            nn.ReLU(),
            nn.Dropout(0.25),
            nn.Linear(hidden, hidden // 2),
            nn.ReLU(),
            nn.Dropout(0.15),
            nn.Linear(hidden // 2, 1),
            nn.Sigmoid(),
        )

    def forward(self, feat1: torch.Tensor, feat2: torch.Tensor) -> torch.Tensor:
        return self.net(pair_features(feat1, feat2, self.fusion))


class PoseRegressor(nn.Module):
    """位姿回归：预测 (dx, dy, rotation)。"""

    def __init__(self, feat_dim: int = 512, hidden: int = 256, fusion: str = "diff_mul"):
        super().__init__()
        self.fusion = fusion
        in_dim = fusion_dim(feat_dim, fusion)
        self.net = nn.Sequential(
            nn.Linear(in_dim, hidden),
            nn.ReLU(),
            nn.Linear(hidden, 3),
        )

    def forward(self, feat1: torch.Tensor, feat2: torch.Tensor) -> torch.Tensor:
        return self.net(pair_features(feat1, feat2, self.fusion))
