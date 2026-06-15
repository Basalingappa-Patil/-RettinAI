"""
dashboard_frame.py
Live stats panel: blink rate meter, session timer, blink count, EAR, status badge.
"""

import tkinter as tk
from tkinter import ttk
from core.state_manager import AppState

BG      = "#0a0a14"
CARD_BG = "#12121f"
FG      = "#e0e0e0"
DIM     = "#666688"
ACCENT  = "#00d4ff"
GREEN   = "#00ff88"
WARN    = "#ffaa00"
DANGER  = "#ff4444"

FONT_HUGE  = ("Segoe UI", 52, "bold")
FONT_BIG   = ("Segoe UI", 18, "bold")
FONT_MED   = ("Segoe UI", 12)
FONT_SMALL = ("Segoe UI", 9)
FONT_LABEL = ("Segoe UI", 8)


def _rate_colour(rate):
    if rate >= 12:
        return GREEN
    elif rate >= 7:
        return WARN
    else:
        return DANGER


class StatCard(tk.Frame):
    """Small card with a label + big value."""
    def __init__(self, parent, title, initial="—", **kwargs):
        super().__init__(parent, bg=CARD_BG,
                         highlightbackground="#1e1e35",
                         highlightthickness=1, **kwargs)
        tk.Label(self, text=title, font=FONT_LABEL,
                 bg=CARD_BG, fg=DIM).pack(pady=(8, 0))
        self._var = tk.StringVar(value=initial)
        self._lbl = tk.Label(self, textvariable=self._var,
                             font=FONT_BIG, bg=CARD_BG, fg=ACCENT)
        self._lbl.pack(pady=(0, 8), padx=14)

    def set(self, value, colour=None):
        self._var.set(str(value))
        if colour:
            self._lbl.configure(fg=colour)


class DashboardFrame(tk.Frame):
    def __init__(self, parent, **kwargs):
        super().__init__(parent, bg=BG, **kwargs)
        self._build()

    # ── Public API ────────────────────────────────────────────────────────────

    def update_stats(self, result: dict, elapsed_str: str, fps: float):
        rate   = result.get("blink_rate", 0)
        colour = _rate_colour(rate)

        # Big blink-rate number
        self._rate_var.set(str(rate))
        self._rate_lbl.configure(fg=colour)
        self._rate_unit.configure(fg=colour)

        # Status ring colour
        self._ring.configure(bg=colour)

        # Stat cards
        self._card_count.set(result.get("blink_count", 0), ACCENT)
        self._card_ear.set(f'{result.get("ear", 0):.3f}', DIM)
        self._card_fps.set(f"{fps:.0f}", DIM)
        self._card_brightness.set(
            f'{result.get("brightness", 0):.0f}', DIM)
        self._card_timer.set(elapsed_str, FG)

        # Health bar
        health = self._compute_health(rate)
        self._health_bar["value"] = health
        hc = GREEN if health >= 70 else (WARN if health >= 40 else DANGER)
        self._health_lbl.configure(text=f"Eye Health: {health}%", fg=hc)
        style = ttk.Style()
        style.configure("Health.Horizontal.TProgressbar",
                        troughcolor=CARD_BG, background=hc, thickness=10)

    def update_status(self, state: AppState, message: str, colour: str):
        self._status_var.set(f"  {message}  ")
        self._status_lbl.configure(bg=colour, fg="#000000"
                                   if colour in (GREEN, WARN, ACCENT) else "#ffffff")

    def show_calibration(self, progress: float, time_remaining: float):
        pct = int(progress * 100)
        self._rate_var.set(f"{pct}%")
        self._rate_lbl.configure(fg=ACCENT)
        self._rate_unit.configure(fg=ACCENT)
        self._status_var.set(f"  Calibrating… {time_remaining:.1f}s remaining  ")
        self._status_lbl.configure(bg=ACCENT, fg="#000000")

    # ── Layout ────────────────────────────────────────────────────────────────

    def _build(self):
        # ── Status badge ──────────────────────────────────────────────────────
        self._status_var = tk.StringVar(value="  Ready to start  ")
        self._status_lbl = tk.Label(self, textvariable=self._status_var,
                                    font=("Segoe UI", 9, "bold"),
                                    bg=DIM, fg="#ffffff",
                                    relief="flat", padx=6, pady=2)
        self._status_lbl.pack(pady=(10, 4))

        # ── Big rate display ──────────────────────────────────────────────────
        rate_frame = tk.Frame(self, bg=BG)
        rate_frame.pack(pady=6)

        # Colour ring
        self._ring = tk.Frame(rate_frame, bg=DIM,
                              width=120, height=120)
        self._ring.pack_propagate(False)
        self._ring.pack(side="left", padx=10)

        inner = tk.Frame(self._ring, bg=CARD_BG,
                         width=108, height=108)
        inner.place(relx=0.5, rely=0.5, anchor="center")

        self._rate_var = tk.StringVar(value="—")
        self._rate_lbl = tk.Label(inner, textvariable=self._rate_var,
                                  font=FONT_HUGE, bg=CARD_BG, fg=DIM)
        self._rate_lbl.place(relx=0.5, rely=0.45, anchor="center")

        self._rate_unit = tk.Label(inner, text="blinks/min",
                                   font=FONT_SMALL, bg=CARD_BG, fg=DIM)
        self._rate_unit.place(relx=0.5, rely=0.82, anchor="center")

        # Normal range label
        tk.Label(rate_frame,
                 text="Normal range:\n15–20 blinks/min",
                 font=FONT_SMALL, bg=BG, fg=DIM,
                 justify="left").pack(side="left", padx=8)

        # ── Health bar ────────────────────────────────────────────────────────
        hbar_frame = tk.Frame(self, bg=BG)
        hbar_frame.pack(fill="x", padx=20, pady=(4, 2))

        self._health_lbl = tk.Label(hbar_frame, text="Eye Health: —",
                                    font=FONT_SMALL, bg=BG, fg=DIM)
        self._health_lbl.pack(anchor="w")

        style = ttk.Style()
        style.configure("Health.Horizontal.TProgressbar",
                        troughcolor=CARD_BG, background=GREEN, thickness=10)
        self._health_bar = ttk.Progressbar(hbar_frame,
                                           style="Health.Horizontal.TProgressbar",
                                           orient="horizontal",
                                           length=300, maximum=100)
        self._health_bar.pack(fill="x", pady=2)

        # ── Stat cards ────────────────────────────────────────────────────────
        cards_frame = tk.Frame(self, bg=BG)
        cards_frame.pack(fill="x", padx=12, pady=8)

        self._card_timer      = StatCard(cards_frame, "Session Time", "00:00:00")
        self._card_count      = StatCard(cards_frame, "Total Blinks", "0")
        self._card_ear        = StatCard(cards_frame, "EAR Value",    "0.000")
        self._card_fps        = StatCard(cards_frame, "FPS",          "0")
        self._card_brightness = StatCard(cards_frame, "Brightness",   "—")

        for card in (self._card_timer, self._card_count, self._card_ear,
                     self._card_fps, self._card_brightness):
            card.pack(side="left", expand=True, fill="x", padx=3)

    @staticmethod
    def _compute_health(rate):
        if rate >= 15: return 100
        if rate >= 12: return 80
        if rate >= 8:  return 55
        if rate >= 5:  return 30
        return 10
