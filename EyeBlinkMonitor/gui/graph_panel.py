"""
graph_panel.py
Embeds two Matplotlib charts inside a Tkinter frame:
  1. Rolling blink rate — last 60 data-points (updates every second)
  2. Session overview  — full session blink rate timeline
"""

import tkinter as tk
import matplotlib
matplotlib.use("TkAgg")
import matplotlib.pyplot as plt
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg
from matplotlib.figure import Figure
from collections import deque

NORMAL_LOW  = 12
NORMAL_HIGH = 20
MAX_POINTS  = 60      # data points on rolling chart

# Dark theme colours
BG      = "#0a0a14"
FG      = "#cccccc"
ACCENT  = "#00d4ff"
WARN    = "#ffaa00"
DANGER  = "#ff4444"
GRID    = "#1e1e30"


def _apply_dark_style(ax, title):
    ax.set_facecolor(BG)
    ax.tick_params(colors=FG, labelsize=7)
    ax.title.set_color(FG)
    ax.title.set_fontsize(9)
    ax.set_title(title)
    for spine in ax.spines.values():
        spine.set_edgecolor(GRID)
    ax.grid(True, color=GRID, linewidth=0.5)
    ax.yaxis.label.set_color(FG)
    ax.xaxis.label.set_color(FG)


class GraphPanel(tk.Frame):
    def __init__(self, parent, **kwargs):
        super().__init__(parent, bg=BG, **kwargs)

        self._rolling: deque = deque([0] * MAX_POINTS, maxlen=MAX_POINTS)
        self._session_rates  = []

        self._build_figure()

    # ── Public API ────────────────────────────────────────────────────────────

    def push_rate(self, rate: float):
        """Add one blink-rate sample and redraw charts."""
        self._rolling.append(rate)
        self._session_rates.append(rate)
        self._redraw()

    def clear(self):
        self._rolling  = deque([0] * MAX_POINTS, maxlen=MAX_POINTS)
        self._session_rates = []
        self._redraw()

    # ── Private helpers ───────────────────────────────────────────────────────

    def _build_figure(self):
        self._fig = Figure(figsize=(5.6, 3.2), dpi=90, facecolor=BG)
        self._fig.subplots_adjust(hspace=0.55, left=0.1, right=0.97,
                                  top=0.90, bottom=0.12)

        self._ax1 = self._fig.add_subplot(2, 1, 1)
        self._ax2 = self._fig.add_subplot(2, 1, 2)

        _apply_dark_style(self._ax1, "Live Blink Rate (last 60 s)")
        _apply_dark_style(self._ax2, "Session Overview")

        self._canvas = FigureCanvasTkAgg(self._fig, master=self)
        self._canvas.get_tk_widget().pack(fill="both", expand=True)
        self._canvas.draw()

    def _redraw(self):
        # ── Rolling chart ────────────────────────────────────────────────────
        ax = self._ax1
        ax.clear()
        _apply_dark_style(ax, "Live Blink Rate (last 60 s)")
        data = list(self._rolling)
        xs   = list(range(len(data)))

        # Colour each bar by severity
        colours = []
        for v in data:
            if v >= NORMAL_LOW:
                colours.append(ACCENT)
            elif v >= 7:
                colours.append(WARN)
            else:
                colours.append(DANGER)

        ax.bar(xs, data, color=colours, width=1.0, edgecolor="none")
        ax.axhline(NORMAL_LOW,  color=WARN,   linewidth=0.8, linestyle="--",
                   label=f"Low ({NORMAL_LOW})")
        ax.axhline(NORMAL_HIGH, color=ACCENT, linewidth=0.8, linestyle="--",
                   label=f"Normal ({NORMAL_HIGH})")
        ax.set_ylim(0, 25)
        ax.set_xlim(0, MAX_POINTS)
        ax.set_ylabel("blinks/min", fontsize=7, color=FG)
        ax.legend(fontsize=6, facecolor=BG, edgecolor=GRID,
                  labelcolor=FG, loc="upper left")

        # ── Session overview chart ────────────────────────────────────────────
        ax2 = self._ax2
        ax2.clear()
        _apply_dark_style(ax2, "Session Overview")
        sr = self._session_rates
        if sr:
            sc = []
            for v in sr:
                sc.append(ACCENT if v >= NORMAL_LOW else (WARN if v >= 7 else DANGER))
            ax2.plot(sr, color=ACCENT, linewidth=1.0, alpha=0.8)
            ax2.fill_between(range(len(sr)), sr,
                             alpha=0.2, color=ACCENT)
            ax2.axhline(NORMAL_LOW, color=WARN, linewidth=0.8, linestyle="--")
            ax2.set_ylim(0, 25)
            ax2.set_ylabel("blinks/min", fontsize=7, color=FG)
        else:
            ax2.text(0.5, 0.5, "No data yet", transform=ax2.transAxes,
                     ha="center", va="center", color=FG, fontsize=8)

        try:
            self._canvas.draw_idle()
        except Exception:
            pass
