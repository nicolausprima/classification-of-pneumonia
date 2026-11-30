import os
import re
import shutil
import cv2
import numpy as np
import torch
from torch.utils.data import Dataset, DataLoader
import torchvision.transforms as transforms
from sklearn.model_selection import StratifiedGroupKFold


DEFAULT_LABELS = ['PNEUMONIA', 'NORMAL']
VALID_EXT = ('.jpeg', '.jpg', '.png')

# Statistik ImageNet untuk citra grayscale 1-channel
IMAGENET_GRAY_MEAN = [float(np.mean([0.485, 0.456, 0.406]))]  # ~0.449
IMAGENET_GRAY_STD  = [float(np.mean([0.229, 0.224, 0.225]))]  # ~0.226


def extract_patient_id(fname):
    """
    Ekstrak ID pasien unik dari nama file dataset Chest X-Ray Pneumonia.
    Contoh: 'person1000_bacteria_2931.jpeg' -> 'person1000', 'IM-0429-0001-0001.jpeg' -> 'IM-0429'
    """
    if fname.startswith('person'):
        return fname.split('_')[0]
    m = re.match(r'^(NORMAL2-IM-\d+|IM-\d+)', fname)
    return m.group(1) if m else fname


def load_raw_images(data_dir, img_size=150, labels=DEFAULT_LABELS):
    """
    Membaca seluruh citra mentah dari folder sub-kelas (misal: dataset/train/NORMAL).
    Mengembalikan:
        images: np.ndarray shape (N, img_size, img_size)
        targets: np.ndarray shape (N,)
        patient_ids: np.ndarray shape (N,)
        filepaths: np.ndarray shape (N,)
    """
    if not os.path.exists(data_dir):
        raise FileNotFoundError(f"Direktori tidak ditemukan: {data_dir}")

    images, targets, patient_ids, filepaths = [], [], [], []

    for label_name in labels:
        class_idx = labels.index(label_name)
        folder = os.path.join(data_dir, label_name)
        if not os.path.exists(folder):
            continue

        for fname in sorted(os.listdir(folder)):
            if not fname.lower().endswith(VALID_EXT):
                continue
            fpath = os.path.join(folder, fname).replace('\\', '/')
            img = cv2.imread(fpath, cv2.IMREAD_GRAYSCALE)
            if img is None:
                continue
            resized = cv2.resize(img, (img_size, img_size))
            images.append(resized)
            targets.append(class_idx)
            patient_ids.append(extract_patient_id(fname))
            filepaths.append(fpath)

    return (
        np.array(images, dtype=np.uint8),
        np.array(targets, dtype=np.int64),
        np.array(patient_ids),
        np.array(filepaths)
    )


def import_and_prepare_dataset(dataset_dir='dataset', output_npz='dataset/preprocessed_data.npz',
                               img_size=150, n_splits_test=9, n_splits_val=7, random_state=42):
    """
    Pipeline import data mentah -> normalisasi [0, 1] -> re-split berbasis ID pasien
    (StratifiedGroupKFold 3-arah agar 0 pasien bocor antara train, val, dan test) -> simpan ke .npz
    """
    print(f"Membaca citra mentah dari {dataset_dir}...")
    train_dir = os.path.join(dataset_dir, 'train')
    val_dir   = os.path.join(dataset_dir, 'val')
    test_dir  = os.path.join(dataset_dir, 'test')

    x_tr_raw, y_tr_raw, pid_tr_raw, path_tr_raw = load_raw_images(train_dir, img_size=img_size)
    x_va_raw, y_va_raw, pid_va_raw, path_va_raw = load_raw_images(val_dir, img_size=img_size)
    x_te_raw, y_te_raw, pid_te_raw, path_te_raw = load_raw_images(test_dir, img_size=img_size)

    # Gabung seluruh split asli (train + val + test), lalu re-split stratified per ID pasien
    x_all = np.concatenate((x_tr_raw, x_va_raw, x_te_raw), axis=0)
    x_all = (x_all.astype(np.float32) / 255.0).reshape(-1, img_size, img_size, 1)
    y_all = np.concatenate((y_tr_raw, y_va_raw, y_te_raw), axis=0)
    pid_all = np.concatenate((pid_tr_raw, pid_va_raw, pid_te_raw), axis=0)
    path_all = np.concatenate((path_tr_raw, path_va_raw, path_te_raw), axis=0)

    sgkf_test = StratifiedGroupKFold(n_splits=n_splits_test, shuffle=True, random_state=random_state)
    tv_idx, test_idx = next(sgkf_test.split(x_all, y_all, groups=pid_all))

    sgkf_val = StratifiedGroupKFold(n_splits=n_splits_val, shuffle=True, random_state=random_state)
    tr_rel, va_rel = next(sgkf_val.split(x_all[tv_idx], y_all[tv_idx], groups=pid_all[tv_idx]))
    train_idx, val_idx = tv_idx[tr_rel], tv_idx[va_rel]

    x_train, x_val, x_test       = x_all[train_idx], x_all[val_idx], x_all[test_idx]
    y_train, y_val, y_test       = y_all[train_idx], y_all[val_idx], y_all[test_idx]
    pid_train, pid_val, pid_test = pid_all[train_idx], pid_all[val_idx], pid_all[test_idx]
    path_train, path_val, path_test = path_all[train_idx], path_all[val_idx], path_all[test_idx]

    assert len(set(pid_train) & set(pid_val)) == 0, "Terdeteksi pasien bocor antara train & val!"
    assert len(set(pid_train) & set(pid_test)) == 0, "Terdeteksi pasien bocor antara train & test!"
    assert len(set(pid_val) & set(pid_test)) == 0, "Terdeteksi pasien bocor antara val & test!"
    print(f"Selesai! Train: {len(x_train)} ({len(set(pid_train))} pasien), "
          f"Val: {len(x_val)} ({len(set(pid_val))} pasien), "
          f"Test: {len(x_test)} ({len(set(pid_test))} pasien) | Overlap: 0/0/0")

    os.makedirs(os.path.dirname(output_npz), exist_ok=True)
    np.savez_compressed(
        output_npz,
        x_train=x_train, y_train=y_train, path_train=path_train,
        x_val=x_val, y_val=y_val, path_val=path_val,
        x_test=x_test, y_test=y_test, path_test=path_test
    )
    print(f"Data tersimpan di {output_npz}")

    return x_train, y_train, x_val, y_val, x_test, y_test


def load_preprocessed_data(npz_path='dataset/preprocessed_data.npz', return_paths=False):
    """
    Load data hasil preprocessing array (.npz).
    Jika return_paths=True dan path tersedia, kembalikan juga (path_train, path_val, path_test).
    """
    if not os.path.exists(npz_path):
        raise FileNotFoundError(f"File dataset tidak ditemukan: {npz_path}")

    data = np.load(npz_path, allow_pickle=False)
    arrays = (
        data['x_train'], data['y_train'],
        data['x_val'], data['y_val'],
        data['x_test'], data['y_test']
    )
    if return_paths:
        paths = (
            data['path_train'] if 'path_train' in data else None,
            data['path_val'] if 'path_val' in data else None,
            data['path_test'] if 'path_test' in data else None,
        )
        return arrays, paths
    return arrays


class ChestXrayDataset(Dataset):
    """
    PyTorch Dataset dengan dukungan transformasi on-the-fly pada tensor (1, H, W)
    """
    def __init__(self, x, y, transform=None):
        self.x = torch.tensor(x, dtype=torch.float32).permute(0, 3, 1, 2)
        self.y = torch.tensor(y, dtype=torch.float32).unsqueeze(1)
        self.transform = transform

    def __len__(self):
        return len(self.y)

    def __getitem__(self, idx):
        img = self.x[idx]
        if self.transform:
            img = self.transform(img)
        return img, self.y[idx]


def create_dataloaders(x_train, y_train, x_val, y_val, x_test, y_test,
                       batch_size=32, model_type='custom_cnn', augment_train=True):
    """
    Buat PyTorch DataLoaders:
    - Augmentasi on-the-fly (rotasi, translasi, scale, horizontal flip) hanya di train.
    - Normalisasi ImageNet grayscale otomatis aktif jika model_type='resnet50'.
    """
    train_ops = []
    if augment_train:
        train_ops.extend([
            transforms.RandomAffine(degrees=15, translate=(0.08, 0.08), scale=(0.95, 1.05)),
            transforms.RandomHorizontalFlip(p=0.5),
        ])

    eval_ops = []
    if model_type.lower() in ['resnet50', 'resnet']:
        norm = transforms.Normalize(mean=IMAGENET_GRAY_MEAN, std=IMAGENET_GRAY_STD)
        train_ops.append(norm)
        eval_ops.append(norm)

    train_tf = transforms.Compose(train_ops) if train_ops else None
    eval_tf  = transforms.Compose(eval_ops) if eval_ops else None

    train_loader = DataLoader(ChestXrayDataset(x_train, y_train, transform=train_tf), batch_size=batch_size, shuffle=True)
    val_loader   = DataLoader(ChestXrayDataset(x_val, y_val, transform=eval_tf), batch_size=batch_size, shuffle=False)
    test_loader  = DataLoader(ChestXrayDataset(x_test, y_test, transform=eval_tf), batch_size=batch_size, shuffle=False)

    return train_loader, val_loader, test_loader


def build_yolo_split_dir(path_train, y_train, path_val, y_val, path_test, y_test,
                         yolo_dir='dataset_yolo_split'):
    """
    Bangun folder split sementara untuk YOLOv8-cls sesuai split pasien tanpa mengubah dataset asli.
    """
    if os.path.exists(yolo_dir):
        shutil.rmtree(yolo_dir)

    label_names = {0: 'PNEUMONIA', 1: 'NORMAL'}
    for split_name, paths, labels in [
        ('train', path_train, y_train),
        ('val', path_val, y_val),
        ('test', path_test, y_test)
    ]:
        for fpath, lbl in zip(paths, labels):
            dst_dir = os.path.join(yolo_dir, split_name, label_names[int(lbl)])
            os.makedirs(dst_dir, exist_ok=True)
            dst_file = os.path.join(dst_dir, os.path.basename(str(fpath)))
            try:
                os.link(os.path.abspath(str(fpath)), os.path.abspath(dst_file))
            except OSError:
                shutil.copy2(str(fpath), dst_file)

    return yolo_dir


def preprocess_single_image(image_path, img_size=150, normalize_imagenet=False):
    """
    Preprocessing satu file citra X-Ray untuk keperluan inferensi langsung.
    Mengembalikan PyTorch tensor shape (1, 1, img_size, img_size).
    Set normalize_imagenet=True untuk ResNet50.
    """
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"File citra tidak ditemukan: {image_path}")

    img_arr = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
    if img_arr is None:
        raise ValueError(f"Gagal membaca file citra: {image_path}")

    resized = cv2.resize(img_arr, (img_size, img_size))
    normalized = resized.astype(np.float32) / 255.0
    tensor = torch.tensor(normalized).unsqueeze(0).unsqueeze(0)  # (1, 1, H, W)
    if normalize_imagenet:
        norm = transforms.Normalize(mean=IMAGENET_GRAY_MEAN, std=IMAGENET_GRAY_STD)
        tensor = norm(tensor.squeeze(0)).unsqueeze(0)
    return tensor, resized
