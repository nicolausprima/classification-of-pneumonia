import os
import torch
import torch.nn as nn
import torchvision.models as tv_models


class CustomCNN(nn.Module):
    """
    Model 1: 4-Layer Convolutional Neural Network (Baseline scratch)
    Input shape: (B, 1, 150, 150) dalam range [0, 1]
    Output shape: (B, 1) Logits
    """
    def __init__(self):
        super(CustomCNN, self).__init__()
        self.features = nn.Sequential(
            nn.Conv2d(1, 32, kernel_size=3, padding=1),
            nn.BatchNorm2d(32),
            nn.ReLU(),
            nn.MaxPool2d(2, 2),

            nn.Conv2d(32, 64, kernel_size=3, padding=1),
            nn.Dropout(0.1),
            nn.BatchNorm2d(64),
            nn.ReLU(),
            nn.MaxPool2d(2, 2),

            nn.Conv2d(64, 128, kernel_size=3, padding=1),
            nn.Dropout(0.2),
            nn.BatchNorm2d(128),
            nn.ReLU(),
            nn.MaxPool2d(2, 2),

            nn.Conv2d(128, 256, kernel_size=3, padding=1),
            nn.Dropout(0.2),
            nn.BatchNorm2d(256),
            nn.ReLU(),
            nn.MaxPool2d(2, 2),
        )
        self.classifier = nn.Sequential(
            nn.AdaptiveAvgPool2d((1, 1)),
            nn.Flatten(),
            nn.Linear(256, 128),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(128, 1)
        )

    def forward(self, x):
        return self.classifier(self.features(x))


def build_resnet50(pretrained=False):
    """
    Model 2: ResNet50 disesuaikan untuk 1 channel (Grayscale).
    Saat pretrained=True, bobot RGB conv1 dirata-ratakan ke 1-channel agar filter awal terjaga.
    """
    weights = tv_models.ResNet50_Weights.DEFAULT if pretrained else None
    model = tv_models.resnet50(weights=weights)

    old_conv1 = model.conv1
    new_conv1 = nn.Conv2d(1, 64, kernel_size=7, stride=2, padding=3, bias=False)
    if pretrained:
        with torch.no_grad():
            new_conv1.weight.copy_(old_conv1.weight.mean(dim=1, keepdim=True))
    model.conv1 = new_conv1

    model.fc = nn.Sequential(
        nn.Linear(model.fc.in_features, 128),
        nn.ReLU(),
        nn.Dropout(0.3),
        nn.Linear(128, 1)
    )
    return model


def load_model(model_name, weights_path, device='cpu'):
    """
    Load model weights dari file .pth
    """
    device = torch.device(device)
    name = model_name.lower()

    if name in ['custom_cnn', 'cnn', 'baseline']:
        model = CustomCNN()
    elif name in ['resnet50', 'resnet']:
        model = build_resnet50(pretrained=False)
    else:
        raise ValueError(f"Model tidak dikenal: {model_name}. Pilih 'custom_cnn' atau 'resnet50'.")

    if not os.path.exists(weights_path):
        raise FileNotFoundError(f"File bobot tidak ditemukan di {weights_path}")

    state_dict = torch.load(weights_path, map_location=device, weights_only=True)
    model.load_state_dict(state_dict)
    model.to(device)
    model.eval()
    return model
