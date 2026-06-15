"""
ML Predictor — loads the VGG16 Keras model once at startup (singleton).

Preprocessing pipeline (must match training exactly):
  1. Resize image to 256 × 256
  2. Convert to numpy array
  3. Apply tf.keras.applications.vgg16.preprocess_input
  4. Add batch dimension → shape (1, 256, 256, 3)
  5. model.predict → softmax probabilities

Do NOT apply training augmentations (flip, rotation, zoom, translation)
during inference.
"""

import io
import os
import threading
from pathlib import Path
from PIL import Image

# Lazy import numpy & TF so Django starts even when ML packages are not installed
_model = None
_model_lock = threading.Lock()
_tf_available = False
_np_available = False

try:
    import numpy as np
    _np_available = True
except ImportError:
    pass

try:
    import tensorflow as tf
    from tensorflow.keras.applications.vgg16 import preprocess_input
    _tf_available = True
except ImportError:
    pass

CLASS_NAMES = ['CNV', 'DME', 'DRUSEN', 'NORMAL']
IMG_SIZE = 256


def _get_model():
    """Return the loaded Keras model (singleton, thread-safe)."""
    global _model
    if _model is not None:
        return _model

    with _model_lock:
        if _model is not None:
            return _model

        from django.conf import settings
        model_path = Path(settings.ML_MODEL_PATH)

        if not model_path.exists():
            return None   # Model file not placed yet — return None gracefully

        if not _tf_available:
            return None

        _model = tf.keras.models.load_model(str(model_path))
        print(f'[RetinaScan] ✅ VGG16 model loaded from {model_path}')
        return _model


def preprocess_image(image_file):
    """
    Accept a Django UploadedFile / file-like object or a file path.
    Returns a preprocessed numpy array of shape (1, 256, 256, 3).
    """
    if hasattr(image_file, 'read'):
        img = Image.open(io.BytesIO(image_file.read())).convert('RGB')
    else:
        img = Image.open(image_file).convert('RGB')

    img = img.resize((IMG_SIZE, IMG_SIZE))
    arr = np.array(img, dtype=np.float32)           # (256, 256, 3)
    arr = preprocess_input(arr)                      # VGG16 normalisation
    arr = np.expand_dims(arr, axis=0)               # (1, 256, 256, 3)
    return arr


def predict(image_file):
    """
    Run inference on an uploaded image file.

    Returns a dict:
      {
        'prediction':   'DME',
        'confidence':   '96.4%',
        'probabilities': {'CNV': 0.01, 'DME': 0.964, 'DRUSEN': 0.015, 'NORMAL': 0.011},
        'raw_probs':    [0.01, 0.964, 0.015, 0.011],
      }

    If the model file is missing, returns mock data so the frontend
    still works during development.
    """
    model = _get_model()

    if model is None:
        # ── Mock response when model file is not yet placed ──────────
        import random
        mock_probs = [round(random.uniform(0.01, 0.05), 4) for _ in range(4)]
        winner = random.randint(0, 3)
        mock_probs[winner] = round(1 - sum(mock_probs) + mock_probs[winner], 4)
        total = sum(mock_probs)
        mock_probs = [p / total for p in mock_probs]
        predicted_idx = mock_probs.index(max(mock_probs))   # pure Python — no numpy needed
        return {
            'prediction':    CLASS_NAMES[predicted_idx],
            'confidence':    f'{mock_probs[predicted_idx] * 100:.1f}%',
            'probabilities': {k: round(v, 4) for k, v in zip(CLASS_NAMES, mock_probs)},
            'raw_probs':     mock_probs,
            'mock':          True,   # flag so frontend/admin can see it's a mock
        }

    # ── Real inference ────────────────────────────────────────────
    if hasattr(image_file, 'seek'):
        image_file.seek(0)

    arr = preprocess_image(image_file)
    preds = model.predict(arr, verbose=0)[0]          # shape (4,)
    predicted_idx = int(np.argmax(preds))

    return {
        'prediction':    CLASS_NAMES[predicted_idx],
        'confidence':    f'{float(preds[predicted_idx]) * 100:.1f}%',
        'probabilities': {k: round(float(v), 4) for k, v in zip(CLASS_NAMES, preds)},
        'raw_probs':     [float(v) for v in preds],
        'mock':          False,
    }


# ─── Grad-CAM ──────────────────────────────────────────────────────

def generate_gradcam(image_file, predicted_class_idx: int):
    """
    Generate a Grad-CAM heatmap PNG (returned as bytes).
    Uses the last convolutional layer of VGG16: block5_conv3.
    Returns None if TF or the model is not available.
    """
    if not _tf_available:
        return None

    model = _get_model()
    if model is None:
        return None

    try:
        import cv2

        if hasattr(image_file, 'seek'):
            image_file.seek(0)

        arr = preprocess_image(image_file)  # (1, 256, 256, 3)

        # Find the last conv layer name
        last_conv_layer = None
        for layer in reversed(model.layers):
            if len(layer.output_shape) == 4:
                last_conv_layer = layer.name
                break

        if last_conv_layer is None:
            return None

        # Build grad model
        grad_model = tf.keras.models.Model(
            inputs=model.inputs,
            outputs=[model.get_layer(last_conv_layer).output, model.output],
        )

        with tf.GradientTape() as tape:
            conv_outputs, predictions = grad_model(arr)
            loss = predictions[:, predicted_class_idx]

        grads = tape.gradient(loss, conv_outputs)
        pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))

        conv_outputs = conv_outputs[0]
        heatmap = conv_outputs @ pooled_grads[..., tf.newaxis]
        heatmap = tf.squeeze(heatmap)
        heatmap = tf.maximum(heatmap, 0) / (tf.math.reduce_max(heatmap) + 1e-8)
        heatmap = heatmap.numpy()

        # Resize heatmap to 256×256 and apply colormap
        heatmap_resized = cv2.resize(heatmap, (IMG_SIZE, IMG_SIZE))
        heatmap_uint8   = np.uint8(255 * heatmap_resized)
        heatmap_color   = cv2.applyColorMap(heatmap_uint8, cv2.COLORMAP_JET)

        # Overlay on original image
        if hasattr(image_file, 'seek'):
            image_file.seek(0)
        original = Image.open(image_file).convert('RGB').resize((IMG_SIZE, IMG_SIZE))
        original_np  = np.array(original)
        original_bgr = cv2.cvtColor(original_np, cv2.COLOR_RGB2BGR)
        superimposed  = cv2.addWeighted(original_bgr, 0.6, heatmap_color, 0.4, 0)

        # Encode as PNG bytes
        success, buffer = cv2.imencode('.png', superimposed)
        if success:
            return buffer.tobytes()

    except Exception as e:
        print(f'[RetinaScan] Grad-CAM failed: {e}')

    return None
