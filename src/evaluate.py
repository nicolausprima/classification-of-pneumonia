import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
import torch
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score,
    f1_score, roc_auc_score, roc_curve, confusion_matrix, classification_report
)


def predict_pytorch(model, dataloader, device='cpu'):
    """
    Prediksi seluruh data di DataLoader menggunakan model PyTorch
    """
    model.eval()
    probs, preds, targets = [], [], []
    with torch.no_grad():
        for images, labels in dataloader:
            images = images.to(device)
            outputs = model(images)
            prob = torch.sigmoid(outputs).cpu().numpy().ravel()
            pred = (prob > 0.5).astype(int)
            probs.extend(prob)
            preds.extend(pred)
            targets.extend(labels.int().numpy().ravel())

    return np.array(probs), np.array(preds), np.array(targets)


def compute_metrics(y_true, y_pred, y_prob=None):
    """
    Hitung metrik evaluasi klasifikasi biner
    """
    acc  = accuracy_score(y_true, y_pred)
    prec = precision_score(y_true, y_pred, zero_division=0)
    rec  = recall_score(y_true, y_pred, zero_division=0)
    f1   = f1_score(y_true, y_pred, zero_division=0)
    auc  = roc_auc_score(y_true, y_prob) if y_prob is not None else np.nan

    return {
        'Accuracy': acc,
        'Precision': prec,
        'Recall': rec,
        'F1-Score': f1,
        'ROC-AUC': auc
    }


def plot_confusion_matrices(cm_dict, class_names=['PNEUMONIA', 'NORMAL'], save_path=None):
    """
    Plot confusion matrix per model berdampingan
    cm_dict format: {'Nama Model': (y_true, y_pred)}
    """
    n = len(cm_dict)
    fig, axes = plt.subplots(1, n, figsize=(5 * n, 4))
    if n == 1:
        axes = [axes]

    for ax, (name, (y_true, y_pred)) in zip(axes, cm_dict.items()):
        cm = confusion_matrix(y_true, y_pred)
        sns.heatmap(cm, annot=True, fmt='d', cmap='Blues', ax=ax,
                    xticklabels=class_names, yticklabels=class_names)
        ax.set_title(f'CM: {name}')
        ax.set_xlabel('Predicted')
        ax.set_ylabel('Actual')

    plt.tight_layout()
    if save_path:
        plt.savefig(save_path, dpi=300)
    plt.show()
