import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
import torch
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score,
    f1_score, roc_auc_score, roc_curve, confusion_matrix
)


def predict_pytorch(model, dataloader, device='cpu'):
    """
    Prediksi seluruh data di DataLoader menggunakan model PyTorch.
    Mengembalikan (probs, preds, targets).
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


def predict_yolo(yolo_model, image_paths, batch_size=32, device=0):
    """
    Prediksi daftar path citra dengan YOLOv8-cls.
    Mengembalikan probabilitas kelas NORMAL (1) dan label prediksi (0: PNEUMONIA, 1: NORMAL).
    """
    results = yolo_model.predict(source=list(image_paths), batch=batch_size, device=device, verbose=False)
    probs_normal, preds = [], []
    for r in results:
        normal_idx = [k for k, v in r.names.items() if v == 'NORMAL'][0]
        prob_normal = float(r.probs.data[normal_idx].cpu().numpy())
        class_name = r.names[r.probs.top1]
        probs_normal.append(prob_normal)
        preds.append(0 if class_name == 'PNEUMONIA' else 1)

    return np.array(probs_normal), np.array(preds)


def compute_metrics(y_true, y_pred, y_prob=None, pos_label=0):
    """
    Hitung metrik evaluasi klasifikasi biner dengan pos_label=0 (PNEUMONIA) sebagai kelas positif.
    """
    acc  = accuracy_score(y_true, y_pred)
    prec = precision_score(y_true, y_pred, pos_label=pos_label, zero_division=0)
    rec  = recall_score(y_true, y_pred, pos_label=pos_label, zero_division=0)
    f1   = f1_score(y_true, y_pred, pos_label=pos_label, zero_division=0)
    rec_norm = recall_score(y_true, y_pred, pos_label=1, zero_division=0)
    auc  = roc_auc_score(y_true, y_prob) if y_prob is not None else np.nan

    return {
        'Accuracy': acc,
        'Precision (Pneumonia)': prec,
        'Recall (Pneumonia)': rec,
        'F1-Score (Pneumonia)': f1,
        'Recall (Normal)': rec_norm,
        'ROC-AUC': auc
    }


def plot_confusion_matrices(cm_dict, class_names=['PNEUMONIA', 'NORMAL'], save_path=None):
    """
    Plot confusion matrix per model berdampingan.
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


def plot_roc_curves(roc_dict, save_path=None):
    """
    Plot ROC curve beberapa model dalam satu grafik.
    roc_dict format: {'Nama Model': (y_true, y_prob)}
    """
    plt.figure(figsize=(8, 6))
    for name, (y_true, y_prob) in roc_dict.items():
        fpr, tpr, _ = roc_curve(y_true, y_prob)
        auc = roc_auc_score(y_true, y_prob)
        plt.plot(fpr, tpr, label=f"{name} (AUC = {auc:.3f})")

    plt.plot([0, 1], [0, 1], 'k--', label='Random Guess')
    plt.title('Receiver Operating Characteristic (ROC) Curve')
    plt.xlabel('False Positive Rate')
    plt.ylabel('True Positive Rate')
    plt.legend(loc='lower right')
    plt.grid(True, alpha=0.3)
    if save_path:
        plt.savefig(save_path, dpi=300)
    plt.show()
