import os
import copy
import time
import torch
import numpy as np
from sklearn.utils.class_weight import compute_class_weight


def get_pos_weight(y_train, device='cpu'):
    """
    Hitung bobot kelas untuk BCEWithLogitsLoss agar seimbang
    """
    weights = compute_class_weight('balanced', classes=np.unique(y_train), y=y_train)
    pos_weight = torch.tensor([weights[1] / weights[0]], dtype=torch.float32).to(device)
    return pos_weight


def safe_torch_save(obj, path, retries=3):
    """
    Simpan checkpoint PyTorch secara atomik via file .tmp agar aman dari file lock Windows
    """
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)
    tmp_path = path + '.tmp'
    for attempt in range(retries):
        try:
            with open(tmp_path, 'wb') as f:
                torch.save(obj, f)
            os.replace(tmp_path, path)
            return
        except (PermissionError, RuntimeError, OSError):
            if attempt == retries - 1:
                raise
            time.sleep(1.0)


def train_model(model, train_loader, val_loader, criterion, optimizer, scheduler=None,
                epochs=12, device='cpu', save_path=None):
    """
    Training loop dengan validasi per epoch, restore bobot val_loss terendah,
    dan simpan checkpoint terbaik sekali di akhir training.
    """
    model.to(device)
    best_val_loss = float('inf')
    best_state = copy.deepcopy(model.state_dict())
    best_epoch = 0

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

        marker = ''
        if epoch_val_loss < best_val_loss:
            best_val_loss = epoch_val_loss
            best_state = copy.deepcopy(model.state_dict())
            best_epoch = epoch + 1
            marker = ' [BEST]'

        train_acc = (train_correct / total) * 100
        val_acc = (val_correct / val_total) * 100

        print(f"Epoch [{epoch+1:02d}/{epochs:02d}] "
              f"| Train Loss: {train_loss/total:.4f} Acc: {train_acc:.2f}% "
              f"| Val Loss: {epoch_val_loss:.4f} Acc: {val_acc:.2f}%{marker}")

    model.load_state_dict(best_state)
    if save_path:
        safe_torch_save(best_state, save_path)
    print(f"--> Restore & simpan bobot terbaik dari Epoch {best_epoch} (Val Loss: {best_val_loss:.4f})")
    return model
