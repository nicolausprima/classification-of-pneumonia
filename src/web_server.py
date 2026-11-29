"""
Server web lokal PneumoVision dengan endpoint inferensi real-time (/api/infer).
Menjalankan static server untuk pneumovision-web sekaligus preload tiga model AI
(YOLOv8-cls, ResNet50, Custom CNN) agar uji foto unggahan berjalan cepat.

Penggunaan:
    python -m src.web_server
"""

import base64
import functools
import http.server
import json
import os
import socketserver
import tempfile
import threading

import torch
from ultralytics import YOLO

from .dataset import preprocess_single_image
from .models import load_model

PORT = int(os.environ.get("PORT", "8000"))
WEB_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "pneumovision-web"))

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
_INFER_LOCK = threading.Lock()
_MODELS = {}


def load_all_models():
    """Muat ketiga bobot model sekali saat startup server."""
    if _MODELS:
        return
    _MODELS["yolo"] = YOLO("models/yolov8_best.pt")
    _MODELS["resnet"] = load_model("resnet50", "models/resnet50_weights.pth", device=DEVICE)
    _MODELS["cnn"] = load_model("custom_cnn", "models/custom_cnn_weights.pth", device=DEVICE)


def _format_entry(pneu_prob):
    pneu_pct = max(0.0, min(100.0, pneu_prob * 100.0))
    norm_pct = 100.0 - pneu_pct
    if pneu_pct >= 50.0:
        verdict = "Pneumonia"
        conf = pneu_pct
    else:
        verdict = "Normal"
        conf = norm_pct
    return {
        "verdict": verdict,
        "confidence": f"{conf:.2f}%",
        "pneumonia": f"{pneu_pct:.2f}%",
        "normal": f"{norm_pct:.2f}%",
    }


def predict_all_models(image_path):
    """Jalankan inferensi YOLOv8-cls, ResNet50, dan Custom CNN pada satu file citra."""
    with _INFER_LOCK:
        load_all_models()

        # YOLOv8-cls
        yolo_res = _MODELS["yolo"].predict(source=image_path, verbose=False)[0]
        probs_tensor = yolo_res.probs.data.cpu().numpy()
        names = {int(k): str(v).upper() for k, v in yolo_res.names.items()}
        pneu_idx = next((idx for idx, name in names.items() if "PNEU" in name), 0)
        yolo_pneu_prob = float(probs_tensor[pneu_idx])

        # ResNet50
        t_res, _ = preprocess_single_image(image_path, normalize_imagenet=True)
        with torch.no_grad():
            res_norm_prob = torch.sigmoid(_MODELS["resnet"](t_res.to(DEVICE))).item()
        res_pneu_prob = 1.0 - res_norm_prob

        # Custom CNN
        t_cnn, _ = preprocess_single_image(image_path, normalize_imagenet=False)
        with torch.no_grad():
            cnn_norm_prob = torch.sigmoid(_MODELS["cnn"](t_cnn.to(DEVICE))).item()
        cnn_pneu_prob = 1.0 - cnn_norm_prob

    models_out = {
        "yolo": _format_entry(yolo_pneu_prob),
        "resnet": _format_entry(res_pneu_prob),
        "cnn": _format_entry(cnn_pneu_prob),
    }
    verdicts = [models_out[k]["verdict"] for k in ("yolo", "resnet", "cnn")]
    pneu_count = sum(1 for v in verdicts if v == "Pneumonia")
    if pneu_count == 3:
        summary = "Ketiga model sepakat: Pneumonia"
    elif pneu_count == 0:
        summary = "Ketiga model sepakat: Normal"
    else:
        summary = f"Model tidak sepakat ({pneu_count} Pneumonia, {3 - pneu_count} Normal)"

    return {"summary": summary, "models": models_out}


class PneumoHandler(http.server.SimpleHTTPRequestHandler):
    """Handler static file + endpoint POST /api/infer."""

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def _send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != "/api/infer":
            self._send_json(404, {"error": "Endpoint tidak ditemukan"})
            return

        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 20 * 1024 * 1024:
            self._send_json(400, {"error": "Ukuran berkas tidak valid (maks 20 MB)"})
            return

        try:
            raw = self.rfile.read(length)
            data = json.loads(raw.decode("utf-8"))
            img_b64 = data.get("image", "")
            if "," in img_b64:
                img_b64 = img_b64.split(",", 1)[1]
            img_bytes = base64.b64decode(img_b64)
        except Exception as exc:
            self._send_json(400, {"error": f"Payload citra tidak valid: {exc}"})
            return

        tmp_path = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
                tmp.write(img_bytes)
                tmp_path = tmp.name
            result = predict_all_models(tmp_path)
            self._send_json(200, result)
        except Exception as exc:
            self._send_json(500, {"error": f"Gagal menjalankan inferensi: {exc}"})
        finally:
            if tmp_path and os.path.exists(tmp_path):
                os.remove(tmp_path)


class ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    print(f"Memuat tiga model PneumoVision pada device={DEVICE}...", flush=True)
    load_all_models()
    print(f"Semua model siap. Server berjalan di http://127.0.0.1:{PORT}", flush=True)
    handler = functools.partial(PneumoHandler, directory=WEB_DIR)
    with ThreadedHTTPServer(("", PORT), handler) as httpd:
        httpd.serve_forever()


if __name__ == "__main__":
    main()
