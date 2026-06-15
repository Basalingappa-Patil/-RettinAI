"""
camera_panel.py
Tkinter frame that displays the live webcam feed (converted from OpenCV BGR).
"""

import tkinter as tk
from PIL import Image, ImageTk


class CameraPanel(tk.Frame):
    """
    Displays a live BGR frame (numpy array from OpenCV) inside a Tkinter Label.
    Call update_frame(bgr_frame) from the main thread periodically.
    """

    def __init__(self, parent, width=480, height=360, **kwargs):
        super().__init__(parent, bg="#0a0a14", **kwargs)
        self.cam_w = width
        self.cam_h = height

        self._placeholder = self._make_placeholder()

        self.label = tk.Label(
            self,
            image=self._placeholder,
            bg="#0a0a14",
            relief="flat",
            cursor="arrow",
        )
        self.label.pack(padx=4, pady=4)
        self._current_img = self._placeholder  # keep reference

    # ── Public API ────────────────────────────────────────────────────────────

    def update_frame(self, bgr_frame):
        """Convert and display an OpenCV BGR frame."""
        try:
            rgb   = bgr_frame[:, :, ::-1]          # BGR → RGB
            img   = Image.fromarray(rgb).resize(
                        (self.cam_w, self.cam_h), Image.NEAREST)
            photo = ImageTk.PhotoImage(img)
            self.label.configure(image=photo)
            self._current_img = photo               # prevent GC
        except Exception:
            pass

    def show_placeholder(self):
        self.label.configure(image=self._placeholder)
        self._current_img = self._placeholder

    # ── Private helpers ───────────────────────────────────────────────────────

    def _make_placeholder(self):
        """Dark grey placeholder image with camera icon text."""
        img = Image.new("RGB", (self.cam_w, self.cam_h), color=(18, 18, 30))
        from PIL import ImageDraw
        draw = ImageDraw.Draw(img)
        draw.text((self.cam_w // 2 - 70, self.cam_h // 2 - 10),
                  "📷  Camera Off", fill=(80, 80, 120))
        return ImageTk.PhotoImage(img)
