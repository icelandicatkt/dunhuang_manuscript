import torch
import torch.nn as nn
import torchvision.models as models

_ARCHS = {
    "resnet18": (models.resnet18, models.ResNet18_Weights, 512),
    "resnet34": (models.resnet34, models.ResNet34_Weights, 512),
}


class RejoinBackbone(nn.Module):
    """缀合特征提取：torchvision ResNet，去掉分类头。"""

    def __init__(self, arch: str = "resnet34", pretrained: bool = True):
        super().__init__()
        if arch not in _ARCHS:
            raise ValueError(f"Unsupported arch: {arch}. Choose from {list(_ARCHS)}")
        builder, weights_cls, feat_dim = _ARCHS[arch]
        weights = weights_cls.DEFAULT if pretrained else None
        resnet = builder(weights=weights)
        self.encoder = nn.Sequential(*list(resnet.children())[:-1])
        self.feature_dim = feat_dim
        self.arch = arch

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.encoder(x).flatten(1)
