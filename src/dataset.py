import os
import cv2
import numpy as np
import torch
from torch.utils.data import TensorDataset, DataLoader
from sklearn.model_selection import train_test_split


DEFAULT_LABELS = ['PNEUMONIA', 'NORMAL']


def load_raw_images(data_dir, img_size=150, labels=DEFAULT_LABELS):
    """
    Membaca seluruh citra mentah dari folder sub-kelas (misal: dataset/train/NORMAL).
    Mengembalikan:
        images: np.ndarray shape (N, img_size, img_size)
        labels: np.ndarray shape (N,)
    """
    if not os.path.exists(data_dir):
        raise FileNotFoundError(f"Direktori tidak ditemukan: {data_dir}")

    images = []
    targets = []

    for label_name in labels:
        class_idx = labels.index(label_name)
        folder = os.path.join(data_dir, label_name)
        if not os.path.exists(folder):
            continue

        for fname in os.listdir(folder):
            if fname.lower().endswith(('.jpeg', '.jpg', '.png')):
                fpath = os.path.join(folder, fname)
                try:
                    img = cv2.imread(fpath, cv2.IMREAD_GRAYSCALE)
                    if img is not None:
                        resized = cv2.resize(img, (img_size, img_size))
                        images.append(resized)
                        targets.append(class_idx)
                except Exception as e:
                    print(f"Gagal memuat {fpath}: {e}")

    return np.array(images, dtype=np.uint8), np.array(targets, dtype=np.int64)


def import_and_prepare_dataset(dataset_dir='dataset', output_npz='dataset/preprocessed_data.npz', 
                               img_size=150, val_size=0.15, random_state=42):
    """
    Pipeline lengkap import data mentah -> normalisasi -> re-split stratified -> simpan ke .npz
    """
    print(f"Membaca citra mentah dari {dataset_dir}...")
    train_dir = os.path.join(dataset_dir, 'train')
    val_dir   = os.path.join(dataset_dir, 'val')
    test_dir  = os.path.join(dataset_dir, 'test')

    x_train_raw, y_train_raw = load_raw_images(train_dir, img_size=img_size)
    x_val_raw,   y_val_raw   = load_raw_images(val_dir, img_size=img_size)
    x_test_raw,  y_test_raw  = load_raw_images(test_dir, img_size=img_size)

    # Normalisasi [0, 1] dan reshape channel (N, H, W, 1)
    x_train_norm = (x_train_raw.astype(np.float32) / 255.0).reshape(-1, img_size, img_size, 1)
    x_val_norm   = (x_val_raw.astype(np.float32) / 255.0).reshape(-1, img_size, img_size, 1)
    x_test_norm  = (x_test_raw.astype(np.float32) / 255.0).reshape(-1, img_size, img_size, 1)

    # Gabung train + val asli, lalu re-split stratified
    x_all = np.concatenate((x_train_norm, x_val_norm), axis=0)
    y_all = np.concatenate((y_train_raw, y_val_raw), axis=0)

    x_train_new, x_val_new, y_train_new, y_val_new = train_test_split(
        x_all, y_all, test_size=val_size, stratify=y_all, random_state=random_state
    )

    print(f"Selesai! Train: {len(x_train_new)}, Val: {len(x_val_new)}, Test: {len(x_test_norm)}")

    # Simpan ke .npz
    os.makedirs(os.path.dirname(output_npz), exist_ok=True)
    np.savez_compressed(
        output_npz,
        x_train=x_train_new, y_train=y_train_new,
        x_val=x_val_new, y_val=y_val_new,
        x_test=x_test_norm, y_test=y_test_raw
    )
    print(f"Data tersimpan di {output_npz}")

    return x_train_new, y_train_new, x_val_new, y_val_new, x_test_norm, y_test_raw


def load_preprocessed_data(npz_path='dataset/preprocessed_data.npz'):
    """
    Load data hasil preprocessing array (.npz)
    """
    if not os.path.exists(npz_path):
        raise FileNotFoundError(f"File dataset tidak ditemukan: {npz_path}")

    data = np.load(npz_path)
    return (
        data['x_train'], data['y_train'],
        data['x_val'], data['y_val'],
        data['x_test'], data['y_test']
    )


def create_dataloaders(x_train, y_train, x_val, y_val, x_test, y_test, batch_size=32):
    """
    Ubah numpy arrays menjadi PyTorch DataLoaders (B, 1, 150, 150)
    """
    def to_dataset(x, y):
        x_t = torch.tensor(x, dtype=torch.float32).permute(0, 3, 1, 2)
        y_t = torch.tensor(y, dtype=torch.float32).unsqueeze(1)
        return TensorDataset(x_t, y_t)

    train_ds = to_dataset(x_train, y_train)
    val_ds   = to_dataset(x_val, y_val)
    test_ds  = to_dataset(x_test, y_test)

    train_loader = DataLoader(train_ds, batch_size=batch_size, shuffle=True)
    val_loader   = DataLoader(val_ds, batch_size=batch_size, shuffle=False)
    test_loader  = DataLoader(test_ds, batch_size=batch_size, shuffle=False)

    return train_loader, val_loader, test_loader


def preprocess_single_image(image_path, img_size=150):
    """
    Preprocessing satu file citra X-Ray untuk keperluan inferensi langsung.
    Mengembalikan PyTorch tensor shape (1, 1, img_size, img_size) ternormalisasi [0, 1].
    """
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"File citra tidak ditemukan: {image_path}")

    img_arr = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
    if img_arr is None:
        raise ValueError(f"Gagal membaca file citra: {image_path}")

    resized = cv2.resize(img_arr, (img_size, img_size))
    normalized = resized.astype(np.float32) / 255.0
    tensor = torch.tensor(normalized).unsqueeze(0).unsqueeze(0)
    return tensor, resized
