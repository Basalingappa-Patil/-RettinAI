"""
settings_panel.py
User-adjustable settings: EAR threshold, alert cooldown, camera index,
alert type toggle, and manual calibration trigger.
"""

import tkinter as tk
from tkinter import ttk

BG      = "#0a0a14"
CARD_BG = "#12121f"
FG      = "#e0e0e0"
DIM     = "#666688"
ACCENT  = "#00d4ff"
BORDER  = "#1e1e35"

FONT_TITLE = ("Segoe UI", 10, "bold")
FONT_LBL   = ("Segoe UI", 9)
FONT_SMALL = ("Segoe UI", 8)


class SettingsPanel(tk.Frame):
    """
    Renders settings controls and exposes get_settings() dict.
    Calls on_calibrate() when user requests recalibration.
    Calls on_apply()    when user clicks Apply.
    """

    def __init__(self, parent, settings: dict,
                 on_calibrate=None, on_apply=None, **kwargs):
        super().__init__(parent, bg=BG, **kwargs)
        self._settings     = settings
        self._on_calibrate = on_calibrate
        self._on_apply     = on_apply
        self._vars         = {}
        self._build()

    # ── Public API ────────────────────────────────────────────────────────────

    def get_settings(self) -> dict:
        """Return current widget values as a settings dict."""
        return {
            "ear_threshold":   round(self._vars["ear_threshold"].get(), 3),
            "consec_frames":   int(self._vars["consec_frames"].get()),
            "alert_cooldown":  int(self._vars["alert_cooldown"].get()),
            "low_blink_thresh": int(self._vars["low_blink_thresh"].get()),
            "camera_index":    int(self._vars["camera_index"].get()),
            "sound_enabled":   bool(self._vars["sound_enabled"].get()),
            "popup_enabled":   bool(self._vars["popup_enabled"].get()),
        }

    def load_settings(self, settings: dict):
        """Populate widgets from a settings dict."""
        mapping = {
            "ear_threshold":    ("ear_threshold",   0.25),
            "consec_frames":    ("consec_frames",   3),
            "alert_cooldown":   ("alert_cooldown",  30),
            "low_blink_thresh": ("low_blink_thresh", 12),
            "camera_index":     ("camera_index",    0),
            "sound_enabled":    ("sound_enabled",   True),
            "popup_enabled":    ("popup_enabled",   True),
        }
        for key, (var_key, default) in mapping.items():
            if var_key in self._vars:
                try:
                    self._vars[var_key].set(settings.get(key, default))
                except Exception:
                    pass

    # ── Layout ────────────────────────────────────────────────────────────────

    def _build(self):
        self._section("Detection Settings")

        self._slider("EAR Threshold",
                     "ear_threshold", tk.DoubleVar,
                     self._settings.get("ear_threshold", 0.25),
                     0.10, 0.45, 0.01,
                     "Lower = more sensitive to eye closure (default 0.25)")

        self._slider("Consec. Frames",
                     "consec_frames", tk.IntVar,
                     self._settings.get("consec_frames", 3),
                     1, 8, 1,
                     "Frames below EAR needed to count as a blink (default 3)")

        self._section("Alert Settings")

        self._slider("Low Blink Threshold",
                     "low_blink_thresh", tk.IntVar,
                     self._settings.get("low_blink_thresh", 12),
                     5, 18, 1,
                     "Alert triggers when blinks/min drops below this value")

        self._slider("Alert Cooldown (s)",
                     "alert_cooldown", tk.IntVar,
                     self._settings.get("alert_cooldown", 30),
                     10, 120, 5,
                     "Seconds between repeated alerts")

        self._section("Alert Types")
        self._checkbox("Play Sound",    "sound_enabled",
                       self._settings.get("sound_enabled", True))
        self._checkbox("Show Popup",    "popup_enabled",
                       self._settings.get("popup_enabled", True))

        self._section("Camera")
        self._slider("Camera Index",
                     "camera_index", tk.IntVar,
                     self._settings.get("camera_index", 0),
                     0, 3, 1,
                     "0 = built-in webcam, 1+ = external webcam")

        # ── Buttons ───────────────────────────────────────────────────────────
        btn_frame = tk.Frame(self, bg=BG)
        btn_frame.pack(pady=12, padx=10, fill="x")

        tk.Button(btn_frame, text="🔄  Recalibrate",
                  font=FONT_LBL, bg=ACCENT, fg="#000000",
                  relief="flat", cursor="hand2", padx=8, pady=4,
                  command=self._do_calibrate).pack(side="left", padx=4)

        tk.Button(btn_frame, text="✔  Apply",
                  font=FONT_LBL, bg="#2a2a40", fg=FG,
                  relief="flat", cursor="hand2", padx=8, pady=4,
                  command=self._do_apply).pack(side="left", padx=4)

    # ── Widget helpers ────────────────────────────────────────────────────────

    def _section(self, title):
        tk.Label(self, text=title, font=FONT_TITLE,
                 bg=BG, fg=ACCENT).pack(anchor="w", padx=12, pady=(12, 2))
        tk.Frame(self, bg=BORDER, height=1).pack(fill="x", padx=12, pady=1)

    def _slider(self, label, key, var_cls, initial,
                from_, to, resolution, hint=""):
        var = var_cls(value=initial)
        self._vars[key] = var

        row = tk.Frame(self, bg=BG)
        row.pack(fill="x", padx=14, pady=3)

        tk.Label(row, text=label, font=FONT_LBL,
                 bg=BG, fg=FG, width=22, anchor="w").pack(side="left")

        val_lbl = tk.Label(row, text=str(initial),
                           font=FONT_LBL, bg=BG, fg=ACCENT, width=6)
        val_lbl.pack(side="right")

        def _update(v, lbl=val_lbl, vr=var, res=resolution):
            if res < 1:
                lbl.config(text=f"{float(v):.2f}")
            else:
                lbl.config(text=str(int(float(v))))

        s = tk.Scale(row, variable=var, from_=from_, to=to,
                     resolution=resolution, orient="horizontal",
                     bg=BG, fg=FG, troughcolor=CARD_BG,
                     highlightthickness=0, sliderrelief="flat",
                     activebackground=ACCENT, length=180,
                     showvalue=False, command=_update)
        s.pack(side="left", padx=6)

        if hint:
            tk.Label(self, text=hint, font=FONT_SMALL,
                     bg=BG, fg=DIM).pack(anchor="w", padx=30)

    def _checkbox(self, label, key, initial):
        var = tk.BooleanVar(value=initial)
        self._vars[key] = var
        tk.Checkbutton(self, text=label, variable=var,
                       font=FONT_LBL, bg=BG, fg=FG,
                       selectcolor=CARD_BG,
                       activebackground=BG,
                       activeforeground=ACCENT).pack(anchor="w", padx=20, pady=2)

    def _do_calibrate(self):
        if self._on_calibrate:
            self._on_calibrate()

    def _do_apply(self):
        if self._on_apply:
            self._on_apply(self.get_settings())
