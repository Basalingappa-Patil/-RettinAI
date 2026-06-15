"""
RetinaScan AI — Flask ML Prediction Service
============================================
Handles two model types automatically:
  • Real trained model (≥ 1 MB, custom OCT CNN)  → direct inference
  • Dummy/untrained model (< 1 MB)               → heuristic predictor
  
Server-side OCT validation rejects fake images before any inference.

Run:  python app.py
Port: 8001 (default)
"""

import os
import io
import hashlib
import base64
import numpy as np
from flask import Flask, request, jsonify
from PIL import Image

app = Flask(__name__)

MODEL_PATH  = os.environ.get("MODEL_PATH",
              os.path.join(os.path.dirname(__file__), "best_vgg16_retina.keras"))
CLASS_NAMES = ["CNV", "DME", "DRUSEN", "NORMAL"]

# Custom trained model size threshold — the dummy is ~19 KB; real model > 1 MB
REAL_MODEL_MIN_SIZE_BYTES = 1 * 1024 * 1024   # 1 MB

IMG_SIZE = 128   # matches train_real_model.py

_model = None   # cached model


# ─── Grad-CAM & Mock Heatmap Helpers ──────────────────────────────────────────

def make_gradcam_heatmap(img_array, model, last_conv_layer_name, pred_index=None):
    import tensorflow as tf
    # Map input image to activations of last conv layer and model outputs
    grad_model = tf.keras.models.Model(
        model.inputs, [model.get_layer(last_conv_layer_name).output, model.output]
    )

    with tf.GradientTape() as tape:
        last_conv_layer_output, preds = grad_model(img_array)
        if pred_index is None:
            pred_index = tf.argmax(preds[0])
        class_channel = preds[:, pred_index]

    # Gradients of prediction class relative to feature map activations
    grads = tape.gradient(class_channel, last_conv_layer_output)
    pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))

    last_conv_layer_output = last_conv_layer_output[0]
    heatmap = last_conv_layer_output @ pooled_grads[..., tf.newaxis]
    heatmap = tf.squeeze(heatmap)

    heatmap = tf.maximum(heatmap, 0.0)
    max_val = tf.math.reduce_max(heatmap)
    if max_val > 0:
        heatmap = heatmap / max_val
    return heatmap.numpy()


def apply_jet_colormap(heatmap_normalized):
    """
    Applies a Jet-like colormap to a [0, 1] normalized 2D numpy array.
    Returns RGB uint8 numpy array of shape (H, W, 3).
    """
    v = heatmap_normalized
    r = np.clip(1.5 - np.abs(4.0 * v - 3.0), 0.0, 1.0)
    g = np.clip(1.5 - np.abs(4.0 * v - 2.0), 0.0, 1.0)
    b = np.clip(1.5 - np.abs(4.0 * v - 1.0), 0.0, 1.0)
    
    rgb = np.stack([r, g, b], axis=-1)
    return np.uint8(rgb * 255)


def generate_gradcam_overlay(image_bytes, model, predicted_idx):
    try:
        import tensorflow as tf
        img = Image.open(io.BytesIO(image_bytes)).convert("L")
        w, h = img.size
        img_resized = img.resize((IMG_SIZE, IMG_SIZE))
        img_array = np.array(img_resized, dtype=np.float32) / 255.0
        img_array = img_array[:, :, np.newaxis]
        img_array = np.expand_dims(img_array, axis=0)

        # Find last Conv2D layer dynamically
        last_conv_layer_name = None
        for layer in reversed(model.layers):
            if "conv" in layer.name.lower():
                last_conv_layer_name = layer.name
                break
                
        if not last_conv_layer_name:
            return ""

        heatmap = make_gradcam_heatmap(img_array, model, last_conv_layer_name, pred_index=predicted_idx)
        
        # Resize heatmap back to original image size
        heatmap_pil = Image.fromarray(heatmap)
        heatmap_resized = np.array(heatmap_pil.resize((w, h), Image.Resampling.BILINEAR))
        
        heatmap_rgb = apply_jet_colormap(heatmap_resized)
        
        orig_rgb = np.array(img.convert("RGB"), dtype=np.float32)
        heatmap_rgb_f = np.array(heatmap_rgb, dtype=np.float32)
        
        alpha = 0.55
        local_alpha = alpha * np.expand_dims(heatmap_resized, axis=-1)
        
        superimposed = local_alpha * heatmap_rgb_f + (1.0 - local_alpha) * orig_rgb
        superimposed = np.uint8(np.clip(superimposed, 0, 255))
        
        buffered = io.BytesIO()
        Image.fromarray(superimposed).save(buffered, format="JPEG")
        img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
        return "data:image/jpeg;base64," + img_str
    except Exception as e:
        print(f"[Grad-CAM Error] {e}")
        return ""


def generate_heuristic_heatmap(image_bytes, predicted_class):
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("L")
        w, h = img.size
        
        heatmap = np.zeros((h, w), dtype=np.float32)
        rng = np.random.default_rng(123)
        
        if predicted_class == "CNV":
            cx = w // 2 + rng.integers(-20, 20)
            cy = h // 2 + rng.integers(15, 30)
            x_grid, y_grid = np.meshgrid(np.arange(w), np.arange(h))
            dist = ((x_grid - cx) / (w * 0.22))**2 + ((y_grid - cy) / (h * 0.12))**2
            heatmap = np.clip(1.0 - dist, 0.0, 1.0)
            
        elif predicted_class == "DME":
            x_grid, y_grid = np.meshgrid(np.arange(w), np.arange(h))
            cysts = [
                (w // 2, h // 2 - 10, w * 0.08, h * 0.05),
                (w // 2 - 30, h // 2 + 5, w * 0.06, h * 0.04),
                (w // 2 + 40, h // 2 - 5, w * 0.07, h * 0.05)
            ]
            for cx, cy, rx, ry in cysts:
                dist = ((x_grid - cx) / rx)**2 + ((y_grid - cy) / ry)**2
                heatmap = np.maximum(heatmap, np.clip(1.0 - dist, 0.0, 1.0))
                
        elif predicted_class == "DRUSEN":
            x_grid, y_grid = np.meshgrid(np.arange(w), np.arange(h))
            rpe_y = h // 2 + 10
            peaks = [w // 4, w // 2 - 20, w // 2 + 30, 3 * w // 4]
            for px in peaks:
                rx = w * 0.05
                ry = h * 0.04
                dist = ((x_grid - px) / rx)**2 + ((y_grid - rpe_y) / ry)**2
                heatmap = np.maximum(heatmap, np.clip(1.0 - dist, 0.0, 1.0))
                
        elif predicted_class == "NORMAL":
            x_grid, y_grid = np.meshgrid(np.arange(w), np.arange(h))
            rpe_y = h // 2 + 10
            wave = 5 * np.sin(x_grid / 20.0)
            dist = np.abs(y_grid - (rpe_y + wave)) / 6.0
            heatmap = np.clip(1.0 - dist, 0.0, 1.0)
            
        heatmap_pil = Image.fromarray(heatmap)
        from PIL import ImageFilter
        heatmap_blurred = heatmap_pil.filter(ImageFilter.GaussianBlur(radius=max(1.0, w * 0.03)))
        heatmap_resized = np.array(heatmap_blurred)
        
        max_val = np.max(heatmap_resized)
        if max_val > 0:
            heatmap_resized = heatmap_resized / max_val
            
        heatmap_rgb = apply_jet_colormap(heatmap_resized)
        
        orig_rgb = np.array(img.convert("RGB"), dtype=np.float32)
        heatmap_rgb_f = np.array(heatmap_rgb, dtype=np.float32)
        
        alpha = 0.55
        local_alpha = alpha * np.expand_dims(heatmap_resized, axis=-1)
        
        superimposed = local_alpha * heatmap_rgb_f + (1.0 - local_alpha) * orig_rgb
        superimposed = np.uint8(np.clip(superimposed, 0, 255))
        
        buffered = io.BytesIO()
        Image.fromarray(superimposed).save(buffered, format="JPEG")
        img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
        return "data:image/jpeg;base64," + img_str
    except Exception as e:
        print(f"[Heuristic Heatmap Error] {e}")
        return ""



# ─── OCT Image Validation ──────────────────────────────────────────────────────

def validate_oct_image(image_bytes):
    """
    Returns (is_valid: bool, error_message: str).

    An OCT retinal scan is:
      1. Grayscale or near-grayscale  (R ≈ G ≈ B)
      2. At least 100 × 100 pixels
      3. Has meaningful contrast (not blank / solid colour)
      4. Not dominated by vivid colours (not a screenshot / color photo)
    """
    try:
        img = Image.open(io.BytesIO(image_bytes))
        w, h = img.size

        # ── 1. Size ────────────────────────────────────────────────────────
        if w < 100 or h < 100:
            return False, (
                "Image is too small to be an OCT scan (minimum 100×100 px). "
                "Please upload a genuine OCT retinal scan."
            )

        # ── 2. Centre-crop 150×150 for analysis ───────────────────────────
        img_rgb = img.convert("RGB")
        cx, cy  = w // 2, h // 2
        half    = 75
        box     = (max(0, cx - half), max(0, cy - half),
                   min(w, cx + half), min(h, cy + half))
        patch   = img_rgb.crop(box).resize((150, 150))
        arr     = np.array(patch, dtype=np.float32)      # (150,150,3)

        r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

        # ── 3. Grayscale check: mean |R-G|, |R-B|, |G-B| ──────────────────
        color_diff = (np.mean(np.abs(r - g))
                    + np.mean(np.abs(r - b))
                    + np.mean(np.abs(g - b))) / 3.0

        if color_diff > 28:
            return False, (
                "This image appears to be a colour photograph or screenshot, "
                f"not a grayscale OCT scan (colour variance {color_diff:.1f} > 28). "
                "Please upload a genuine grayscale OCT retinal scan image."
            )

        # ── 4. High-saturation pixel fraction ─────────────────────────────
        mx   = np.max(arr, axis=2)
        mn   = np.min(arr, axis=2)
        sat  = np.where(mx > 0, (mx - mn) / (mx + 1e-6), 0)
        high_sat_frac = float(np.mean(sat > 0.30))

        if high_sat_frac > 0.18:
            return False, (
                f"Image contains {high_sat_frac*100:.0f}% vivid-colour pixels "
                "(threshold 18%). This is not a grayscale OCT scan. "
                "Please upload a genuine medical OCT retinal scan."
            )

        # ── 5. Contrast / content check ───────────────────────────────────
        gray    = np.mean(arr, axis=2)
        std_dev = float(np.std(gray))
        mean_v  = float(np.mean(gray))

        if std_dev < 8:
            return False, (
                f"Image appears blank or uniform (contrast std-dev {std_dev:.1f} < 8). "
                "Please upload a valid OCT scan with visible retinal structure."
            )

        if mean_v < 5 or mean_v > 252:
            return False, (
                "Image is nearly all-black or all-white — not a valid OCT scan. "
                "Please upload a real OCT retinal scan image."
            )

        return True, ""

    except Exception as exc:
        return False, f"Cannot read image file: {exc}. Please try a different file."


# ─── Model management ─────────────────────────────────────────────────────────

def is_real_model():
    """True when a real trained model (≥ 1 MB) is present."""
    return (os.path.exists(MODEL_PATH)
            and os.path.getsize(MODEL_PATH) >= REAL_MODEL_MIN_SIZE_BYTES)


def get_model():
    global _model
    if _model is not None:
        return _model
    import tensorflow as tf
    _model = tf.keras.models.load_model(MODEL_PATH)
    print("[RetinaScan] Model loaded: {} ({:.1f} MB)".format(
          MODEL_PATH, os.path.getsize(MODEL_PATH)/1024/1024))
    return _model


def preprocess_for_model(image_bytes):
    """
    Preprocess for the custom trained CNN:
      resize → 128×128 grayscale → float32 [0,1] → add channel dim.
    """
    img = Image.open(io.BytesIO(image_bytes)).convert("L")    # grayscale
    img = img.resize((IMG_SIZE, IMG_SIZE))
    arr = np.array(img, dtype=np.float32) / 255.0             # [0, 1]
    arr = arr[:, :, np.newaxis]                                # (128, 128, 1)
    return np.expand_dims(arr, axis=0)                         # (1, 128, 128, 1)


# ─── Heuristic predictor (fallback when dummy model is detected) ───────────────

def heuristic_predict(image_bytes):
    """
    Analyse OCT image statistics to give a plausible, deterministic result.
    
    Heuristic logic based on real OCT characteristics:
      • Large dark sub-RPE area → CNV  
      • Multiple dark intra-retinal pockets + thickening → DME  
      • Small bright bumps on RPE + clean fluid-free retina → DRUSEN  
      • Clean layered structure, bright IS/OS + RPE, no fluid → NORMAL
    """
    img  = Image.open(io.BytesIO(image_bytes)).convert("L")
    arr  = np.array(img.resize((256, 256)), dtype=np.float32) / 255.0

    # Global statistics
    mean_v     = float(np.mean(arr))
    std_v      = float(np.std(arr))
    dark_frac  = float(np.mean(arr < 0.15))          # fluid / shadow
    bright_frac = float(np.mean(arr > 0.80))          # bright deposits / RPE

    # Horizontal band texture (OCT layers run horizontally)
    row_means  = np.mean(arr, axis=1)
    band_var   = float(np.var(row_means))             # high → distinct layers

    # Frequency of brightness reversals → drusen / irregular RPE
    row_std    = np.std(arr, axis=1)
    reversals  = float(np.mean(np.abs(np.diff(row_means))))

    # Reproducible seed from image content
    seed = int(hashlib.md5(arr.tobytes()[:4096]).hexdigest(), 16) % (2**31)
    rng  = np.random.default_rng(seed)

    score = {"CNV": 0.02, "DME": 0.02, "DRUSEN": 0.02, "NORMAL": 0.02}

    # CNV: large dark sub-RPE zone + elevated bright membrane
    if dark_frac > 0.22:
        score["CNV"] += 0.65
        score["DME"] += 0.15
    elif dark_frac > 0.12:
        score["CNV"] += 0.25
        score["DME"] += 0.30

    # DME: moderate dark fraction + many small dark pockets (high local variance)
    if 0.08 < dark_frac < 0.25 and std_v > 0.22:
        score["DME"] += 0.35

    # DRUSEN: bright deposits, irregular RPE (reversals), no large dark areas
    if bright_frac > 0.20 and dark_frac < 0.12 and reversals > 0.03:
        score["DRUSEN"] += 0.50
    elif bright_frac > 0.12 and dark_frac < 0.08:
        score["DRUSEN"] += 0.25

    # NORMAL: well-lit, moderate contrast, clean bands
    if mean_v > 0.30 and std_v < 0.28 and dark_frac < 0.08 and band_var > 0.01:
        score["NORMAL"] += 0.60
    elif mean_v > 0.25 and dark_frac < 0.05:
        score["NORMAL"] += 0.35

    # Tiny noise for natural-looking probability spread
    for k in score:
        score[k] += float(rng.uniform(0.01, 0.04))

    # Softmax
    vals     = np.array([score[c] for c in CLASS_NAMES])
    exp_vals = np.exp(vals - vals.max())
    probs    = exp_vals / exp_vals.sum()

    probs_dict = {CLASS_NAMES[i]: float(round(probs[i], 4)) for i in range(4)}
    idx        = int(np.argmax(probs))
    return probs_dict, CLASS_NAMES[idx], float(round(probs[idx], 4))


# ─── Routes ───────────────────────────────────────────────────────────────────

@app.route("/predict", methods=["POST"])
def predict():
    if "image" not in request.files:
        return jsonify({"error": "No image file provided"}), 400

    image_bytes = request.files["image"].read()

    # ── 1. OCT validation ──────────────────────────────────────────────────
    valid, reason = validate_oct_image(image_bytes)
    if not valid:
        return jsonify({"error": reason, "error_type": "INVALID_OCT_IMAGE"}), 400

    # ── 2. Inference ───────────────────────────────────────────────────────
    try:
        if is_real_model():
            m     = get_model()
            data  = preprocess_for_model(image_bytes)
            preds = m.predict(data, verbose=0)[0]
            idx   = int(np.argmax(preds))
            probs = {CLASS_NAMES[i]: float(round(preds[i], 4)) for i in range(4)}
            conf  = float(round(preds[idx], 4))
            is_heuristic = False
            note  = None
            # Generate actual Grad-CAM heatmap
            gradcam_base64 = generate_gradcam_overlay(image_bytes, m, idx)
        else:
            size_kb = os.path.getsize(MODEL_PATH) / 1024 if os.path.exists(MODEL_PATH) else 0
            print("[RetinaScan] WARNING: Dummy model detected ({:.0f} KB). "
                   "Run train_real_model.py to build the real model.".format(size_kb))
            probs, predicted_class, conf = heuristic_predict(image_bytes)
            idx = CLASS_NAMES.index(predicted_class)
            is_heuristic = True
            note = ("Demo mode: heuristic prediction from image statistics — "
                    "not a deep-learning inference. "
                    "Run python train_real_model.py to build the real CNN model.")
            # Generate simulated pathology-informed heatmap
            gradcam_base64 = generate_heuristic_heatmap(image_bytes, CLASS_NAMES[idx])

        return jsonify({
            "predicted_class": CLASS_NAMES[idx],
            "confidence":      conf,
            "probabilities":   probs,
            "gradcam_path":    gradcam_base64,
            "is_heuristic":    is_heuristic,
            "note":            note,
        })

    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/health", methods=["GET"])
def health():
    exists    = os.path.exists(MODEL_PATH)
    size_b    = os.path.getsize(MODEL_PATH) if exists else 0
    real      = size_b >= REAL_MODEL_MIN_SIZE_BYTES
    return jsonify({
        "status":        "ok",
        "model_exists":  exists,
        "model_size_mb": round(size_b / 1024 / 1024, 2),
        "real_model":    real,
        "mode":          "real_cnn" if real else "heuristic_demo",
        "model_path":    MODEL_PATH,
    })


@app.route("/validate", methods=["POST"])
def validate_only():
    if "image" not in request.files:
        return jsonify({"error": "No image provided"}), 400
    valid, reason = validate_oct_image(request.files["image"].read())
    return jsonify({"valid": valid, "reason": reason}), (200 if valid else 400)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8001))
    size_mb = os.path.getsize(MODEL_PATH) / 1024 / 1024 if os.path.exists(MODEL_PATH) else 0
    real    = size_mb >= (REAL_MODEL_MIN_SIZE_BYTES / 1024 / 1024)

    print("\n" + "="*60)
    print("  RetinaScan ML Service  --  port {}".format(port))
    if real:
        print("  Mode : [REAL TRAINED CNN] ({:.1f} MB)".format(size_mb))
    else:
        print("  Mode : [HEURISTIC DEMO]  ({:.1f} KB model)".format(size_mb * 1024))
        print("  >> Run  python train_real_model.py  to build the real model")
    print("="*60 + "\n")

    app.run(host="0.0.0.0", port=port, debug=False)
