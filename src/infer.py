"""
Script Inferensi Cepat untuk Klasifikasi Citra X-Ray Dada
Contoh penggunaan:
    python src/infer.py --image dataset/test/PNEUMONIA/person100_bacteria_475.jpeg --model custom_cnn
    python src/infer.py --image dataset/test/NORMAL/IM-0001-0001.jpeg --model resnet50
    python src/infer.py --image dataset/test/PNEUMONIA/person100_bacteria_475.jpeg --model yolo
"""

import os
import argparse
import torch
from .dataset import preprocess_single_image
from .models import load_model


LABELS = {0: 'PNEUMONIA', 1: 'NORMAL'}


def infer_image(image_path, model_type='custom_cnn', weights_path=None, device=None):
    if device is None:
        device = 'cuda' if torch.cuda.is_available() else 'cpu'

    # 1. Inferensi menggunakan YOLOv8
    if model_type.lower() == 'yolo':
        from ultralytics import YOLO
        if weights_path is None:
            weights_path = 'models/yolov8_best.pt'
        
        yolo = YOLO(weights_path)
        results = yolo.predict(source=image_path, verbose=False)
        r = results[0]
        pred_idx = r.probs.top1
        class_name = r.names[pred_idx]
        confidence = float(r.probs.top1conf.cpu().numpy())
        return class_name, confidence

    # 2. Inferensi menggunakan PyTorch (Custom CNN / ResNet50)
    if weights_path is None:
        if model_type.lower() in ['custom_cnn', 'cnn']:
            weights_path = 'models/custom_cnn_weights.pth'
        else:
            weights_path = 'models/resnet50_weights.pth'

    model = load_model(model_type, weights_path, device=device)
    tensor, _ = preprocess_single_image(image_path)
    tensor = tensor.to(device)

    with torch.no_grad():
        output = model(tensor)
        prob_normal = torch.sigmoid(output).item()

    if prob_normal > 0.5:
        predicted_class = 'NORMAL'
        confidence = prob_normal
    else:
        predicted_class = 'PNEUMONIA'
        confidence = 1.0 - prob_normal

    return predicted_class, confidence


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description="Chest X-Ray Pneumonia Single Image Inference")
    parser.add_argument('--image', type=str, required=True, help="Path ke file citra X-Ray (.jpeg / .jpg / .png)")
    parser.add_argument('--model', type=str, default='custom_cnn', choices=['custom_cnn', 'resnet50', 'yolo'], help="Pilihan arsitektur model")
    parser.add_argument('--weights', type=str, default=None, help="Path ke file bobot (.pth atau .pt)")
    args = parser.parse_args()

    pred_class, conf = infer_image(args.image, model_type=args.model, weights_path=args.weights)
    print("\n" + "=" * 45)
    print("HASIL DIAGNOSIS CITRA X-RAY")
    print("=" * 45)
    print(f"File Citra  : {args.image}")
    print(f"Model       : {args.model.upper()}")
    print(f"Hasil       : {pred_class}")
    print(f"Confidence  : {conf * 100:.2f}%")
    print("=" * 45 + "\n")
