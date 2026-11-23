import os
import torch
import torch.nn as nn
import numpy as np
from sklearn.utils.class_weight import compute_class_weight


def get_pos_weight(y_train, device='cpu'):
    """
    Hitung bobot kelas untuk BCEWithLogitsLoss agar seimbang
    """
    weights = compute_class_weight('balanced', classes=np.unique(y_train), y=y_train)
    pos_weight = torch.tensor([weights[1] / weights[0]], dtype=torch.float32).to(device)
    return pos_weight


def train_model(model, train_loader, val_loader, criterion, optimizer, scheduler=None, 
                epochs=12, device='cpu', save_path=None):
    """
    Training loop dengan validasi per epoch dan checkpointing bobot terbaik
    """
    model.to(device)
    best_val_loss = float('inf')

    for epoch in range(epochs):
        model.train()
        train_loss, train_correct, total = 0, 0, 0
        for images, labels in train_loader:
            images, labels = images.to(device), labels.to(device)
            optimizer.zero_grad()
            outputs = model(images)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()

            train_loss += loss.item() * images.size(0)
            preds = (torch.sigmoid(outputs) > 0.5).float()
            train_correct += (preds == labels).sum().item()
            total += labels.size(0)

        model.eval()
        val_loss, val_correct, val_total = 0, 0, 0
        with torch.no_grad():
            for images, labels in val_loader:
                images, labels = images.to(device), labels.to(device)
                outputs = model(images)
                loss = criterion(outputs, labels)
                val_loss += loss.item() * images.size(0)
                preds = (torch.sigmoid(outputs) > 0.5).float()
                val_correct += (preds == labels).sum().item()
                val_total += labels.size(0)

        epoch_val_loss = val_loss / val_total
        if scheduler:
            scheduler.step(epoch_val_loss)

        train_acc = (train_correct / total) * 100
        val_acc = (val_correct / val_total) * 100

        print(f"Epoch [{epoch+1:02d}/{epochs:02d}] "
              f"| Train Loss: {train_loss/total:.4f} Acc: {train_acc:.2f}% "
              f"| Val Loss: {epoch_val_loss:.4f} Acc: {val_acc:.2f}%")

        if save_path and epoch_val_loss < best_val_loss:
            best_val_loss = epoch_val_loss
            os.makedirs(os.path.dirname(save_path), exist_ok=True)
            torch.save(model.state_dict(), save_path)
            print(f"  [Checkpoint] Best model tersimpan di {save_path} (Val Loss: {best_val_loss:.4f})")

    return model
