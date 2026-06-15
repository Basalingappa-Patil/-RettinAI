from PyQt6.QtWidgets import (QWidget, QVBoxLayout, QHBoxLayout, QLabel,
                              QFrame, QProgressBar, QSizePolicy)
from PyQt6.QtCore import Qt, pyqtSlot, QTimer
from PyQt6.QtGui import QImage, QPixmap, QColor
import cv2
import numpy as np
import time
from collections import deque
import pyqtgraph as pg
from gui.theme_manager import ThemeManager

# ── Colour helpers ──────────────────────────────────────────────────────────

def _rate_color(rate: int, is_dark: bool) -> str:
    if is_dark:
        if rate >= 15: return "#00ff88"   # Green
        elif rate >= 10: return "#ffaa00"  # Amber
        else: return "#ff3b3b"            # Red
    else:
        if rate >= 15: return "#00796b"   # Deep teal/green
        elif rate >= 10: return "#e65100"  # Dark orange
        else: return "#c62828"            # Dark red


def _pg_color(hex_color: str, alpha: int = 255):
    c = QColor(hex_color)
    return (c.red(), c.green(), c.blue(), alpha)


# ── StatCard widget ─────────────────────────────────────────────────────────

class StatCard(QFrame):
    def __init__(self, title: str, initial: str = "—"):
        super().__init__()
        self.setObjectName("stat_card")
        self.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Fixed)
        self.setMinimumHeight(68)

        ly = QVBoxLayout(self)
        ly.setContentsMargins(10, 8, 10, 8)
        ly.setSpacing(4)

        self._title_lbl = QLabel(title)
        self._title_lbl.setObjectName("dim_lbl")
        self._title_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self._title_lbl.setStyleSheet("font-size: 10px; font-weight: bold;")
        ly.addWidget(self._title_lbl)

        self._val_lbl = QLabel(initial)
        self._val_lbl.setObjectName("dim_lbl")
        self._val_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self._val_lbl.setStyleSheet("font-size: 17px; font-weight: bold;")
        ly.addWidget(self._val_lbl)

    def set_value(self, val: str, is_active: bool = False):
        self._val_lbl.setText(val)
        if is_active:
            self._val_lbl.setObjectName("cyan_lbl")
        else:
            self._val_lbl.setObjectName("dim_lbl")
        # Force Qt to re-evaluate the style sheet for this widget
        self._val_lbl.style().unpolish(self._val_lbl)
        self._val_lbl.style().polish(self._val_lbl)
        self._val_lbl.update()


# ── DashboardPage ───────────────────────────────────────────────────────────

class DashboardPage(QWidget):
    def __init__(self):
        super().__init__()
        self._rolling = deque([0] * 60, maxlen=60)
        self._session_rates: list = []
        self._session_seconds = 0
        self._current_rate = 0
        self._last_frame_time: float = 0.0
        self._running = False

        self._timer = QTimer(self)
        self._timer.timeout.connect(self._tick)

        self._init_ui()

    # ── Build UI ─────────────────────────────────────────────────────────────

    def _init_ui(self):
        root = QHBoxLayout(self)
        root.setContentsMargins(16, 16, 16, 16)
        root.setSpacing(16)

        # ── LEFT: camera + graphs ───────────────────────────────────────────
        left = QVBoxLayout()
        left.setSpacing(10)

        # Camera feed
        self.video_label = QLabel("No Camera")
        self.video_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.video_label.setMinimumSize(440, 330)
        self.video_label.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Expanding)
        left.addWidget(self.video_label, stretch=3)

        # Live blink rate graph
        self.live_graph = self._make_graph("Live Blink Rate (last 60 s)")
        self.live_graph.setFixedHeight(135)
        left.addWidget(self.live_graph)

        # Session overview graph
        self.overview_graph = self._make_graph("Session Overview")
        self.overview_graph.setFixedHeight(135)
        left.addWidget(self.overview_graph)

        root.addLayout(left, stretch=5)

        # ── RIGHT: stats panel ──────────────────────────────────────────────
        right = QVBoxLayout()
        right.setSpacing(14)

        # Status badge
        self.status_label = QLabel("● Ready to start")
        self.status_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.status_label.setFixedHeight(32)
        right.addWidget(self.status_label)

        # Big blink-rate block + normal range label
        rate_row = QHBoxLayout()
        rate_row.setSpacing(16)

        self.rate_box = QFrame()
        self.rate_box.setObjectName("card")
        self.rate_box.setFixedSize(130, 130)
        rate_box_ly = QVBoxLayout(self.rate_box)
        rate_box_ly.setContentsMargins(0, 8, 0, 8)
        rate_box_ly.setSpacing(2)

        self.rate_num_lbl = QLabel("—")
        self.rate_num_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.rate_num_lbl.setObjectName("dim_lbl")
        self.rate_num_lbl.setStyleSheet("font-size: 52px; font-weight: bold;")
        rate_box_ly.addWidget(self.rate_num_lbl)

        self.rate_unit_lbl = QLabel("blinks / min")
        self.rate_unit_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.rate_unit_lbl.setObjectName("dim_lbl")
        self.rate_unit_lbl.setStyleSheet("font-size: 10px;")
        rate_box_ly.addWidget(self.rate_unit_lbl)

        rate_row.addWidget(self.rate_box)

        range_lbl = QLabel("Normal range:\n15 – 20 blinks/min")
        range_lbl.setObjectName("dim_lbl")
        range_lbl.setStyleSheet("font-size: 12px; line-height: 1.6;")
        range_lbl.setAlignment(Qt.AlignmentFlag.AlignVCenter | Qt.AlignmentFlag.AlignLeft)
        rate_row.addWidget(range_lbl)
        rate_row.addStretch()
        right.addLayout(rate_row)

        # Eye Health section
        health_ly = QVBoxLayout()
        health_ly.setSpacing(5)
        self.health_lbl = QLabel("Eye Health:  —")
        self.health_lbl.setObjectName("dim_lbl")
        self.health_lbl.setStyleSheet("font-size: 13px; font-weight: bold;")
        health_ly.addWidget(self.health_lbl)

        self.health_bar = QProgressBar()
        self.health_bar.setRange(0, 100)
        self.health_bar.setValue(0)
        self.health_bar.setTextVisible(False)
        self.health_bar.setFixedHeight(10)
        health_ly.addWidget(self.health_bar)
        right.addLayout(health_ly)

        # Divider
        divider = QFrame()
        divider.setFrameShape(QFrame.Shape.HLine)
        divider.setObjectName("section_line")
        right.addWidget(divider)

        # Stat cards row
        cards_row = QHBoxLayout()
        cards_row.setSpacing(8)
        self.card_timer = StatCard("Session Time", "00:00:00")
        self.card_blinks = StatCard("Total Blinks", "0")
        self.card_ear = StatCard("EAR Value", "0.000")
        self.card_fps = StatCard("FPS", "—")
        self.card_brightness = StatCard("Brightness", "—")
        for c in (self.card_timer, self.card_blinks, self.card_ear,
                  self.card_fps, self.card_brightness):
            cards_row.addWidget(c)
        right.addLayout(cards_row)

        right.addStretch()
        root.addLayout(right, stretch=4)

        self.set_status_stopped()
        self._clear_graphs()

    # ── Graph helper ─────────────────────────────────────────────────────────

    def _make_graph(self, title: str) -> pg.PlotWidget:
        gw = pg.PlotWidget()
        gw.setBackground("transparent")
        gw.showGrid(x=True, y=True, alpha=0.08)
        gw.getAxis("left").setLabel("blinks/min")
        gw.setMouseEnabled(x=False, y=False)
        gw.setMenuEnabled(False)
        return gw

    # ── Public API ────────────────────────────────────────────────────────────

    def set_status_running(self):
        is_dark = ThemeManager.is_dark_mode()
        if not self._running:
            self._running = True
            self._session_seconds = 0
            self._session_rates.clear()
            self._rolling = deque([0] * 60, maxlen=60)
            self._timer.start(1000)
        self.status_label.setText("● Session Active")
        bg = "#00695c" if is_dark else "#00796b"
        self.status_label.setStyleSheet(
            f"background-color: {bg}; color: #ffffff; font-weight: bold; "
            "border-radius: 6px; padding: 0 12px; font-size: 12px;"
        )
        video_bg = "#0f111a" if is_dark else "#ffffff"
        video_border = "#1a1d2e" if is_dark else "#cfd5e0"
        self.video_label.setStyleSheet(
            f"background-color: {video_bg}; border: 1px solid {video_border}; "
            "border-radius: 8px; color: #8a8f98; font-size: 14px;"
        )

    def set_status_stopped(self):
        is_dark = ThemeManager.is_dark_mode()
        self._running = False
        self._timer.stop()
        self.status_label.setText("● Session Stopped")
        bg = "#b71c1c" if is_dark else "#d32f2f"
        self.status_label.setStyleSheet(
            f"background-color: {bg}; color: #ffffff; font-weight: bold; "
            "border-radius: 6px; padding: 0 12px; font-size: 12px;"
        )
        self.video_label.setText("Camera Off")
        video_bg = "#0f111a" if is_dark else "#ffffff"
        video_border = "#1a1d2e" if is_dark else "#cfd5e0"
        text_color = "#8a8f98" if is_dark else "#5c687a"
        self.video_label.setStyleSheet(
            f"background-color: {video_bg}; border: 1px solid {video_border}; "
            f"border-radius: 8px; color: {text_color}; font-size: 16px; font-weight: bold;"
        )

    # ── Internal slots ────────────────────────────────────────────────────────

    def _tick(self):
        self._session_seconds += 1
        h = self._session_seconds // 3600
        m = (self._session_seconds % 3600) // 60
        s = self._session_seconds % 60
        self.card_timer.set_value(f"{h:02d}:{m:02d}:{s:02d}", is_active=False)

        self._rolling.append(self._current_rate)
        self._session_rates.append(self._current_rate)
        self._redraw_graphs()

    def _clear_graphs(self):
        self.live_graph.clear()
        self.overview_graph.clear()

    def _redraw_graphs(self):
        is_dark = ThemeManager.is_dark_mode()
        text_color = "#8a8f98" if is_dark else "#5c687a"
        pen_color = "#1a1d2e" if is_dark else "#cfd5e0"

        # Update axes dynamically
        self.live_graph.getAxis("left").setPen(pg.mkPen(color=pen_color, width=1))
        self.live_graph.getAxis("bottom").setPen(pg.mkPen(color=pen_color, width=1))
        self.live_graph.getAxis("left").setTextPen(pg.mkPen(color=text_color))
        self.live_graph.getAxis("bottom").setTextPen(pg.mkPen(color=text_color))
        self.live_graph.setTitle("Live Blink Rate (last 60 s)", color=text_color, size="8pt")

        self.overview_graph.getAxis("left").setPen(pg.mkPen(color=pen_color, width=1))
        self.overview_graph.getAxis("bottom").setPen(pg.mkPen(color=pen_color, width=1))
        self.overview_graph.getAxis("left").setTextPen(pg.mkPen(color=text_color))
        self.overview_graph.getAxis("bottom").setTextPen(pg.mkPen(color=text_color))
        self.overview_graph.setTitle("Session Overview", color=text_color, size="8pt")

        # ── Rolling chart ─────────────────────────────────────────────────
        self.live_graph.clear()
        data = list(self._rolling)
        xs = list(range(len(data)))
        color = _rate_color(self._current_rate, is_dark)
        fill = _pg_color(color, 40)
        self.live_graph.plot(
            xs, data,
            pen=pg.mkPen(color=color, width=2),
            fillLevel=0,
            fillBrush=fill,
        )
        ref_color = "#00e5ff" if is_dark else "#00838f"
        self.live_graph.addLine(y=15, pen=pg.mkPen(color=ref_color, width=1, style=Qt.PenStyle.DashLine))
        self.live_graph.setYRange(0, 28, padding=0)

        # ── Session overview chart ─────────────────────────────────────────
        self.overview_graph.clear()
        sr = self._session_rates
        if sr:
            xs2 = list(range(len(sr)))
            overview_color = "#00e5ff" if is_dark else "#00838f"
            self.overview_graph.plot(
                xs2, sr,
                pen=pg.mkPen(color=overview_color, width=2),
                fillLevel=0,
                fillBrush=_pg_color(overview_color, 25),
            )
            ref_line_color = "#ffaa00" if is_dark else "#e65100"
            self.overview_graph.addLine(y=15, pen=pg.mkPen(color=ref_line_color, width=1, style=Qt.PenStyle.DashLine))
            self.overview_graph.setYRange(0, 28, padding=0)

    # ── Frame update slot ─────────────────────────────────────────────────────

    @pyqtSlot(np.ndarray, dict)
    def update_frame(self, frame: np.ndarray, result: dict):
        is_dark = ThemeManager.is_dark_mode()
        # Render camera frame
        if frame is not None and frame.size > 0:
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            h, w, ch = rgb.shape
            q_img = QImage(rgb.data, w, h, ch * w, QImage.Format.Format_RGB888)
            pix = QPixmap.fromImage(q_img).scaled(
                self.video_label.width(),
                self.video_label.height(),
                Qt.AspectRatioMode.KeepAspectRatio,
                Qt.TransformationMode.SmoothTransformation,
            )
            self.video_label.setPixmap(pix)

        if not result:
            return

        # Make sure timer is running
        if not self._running:
            self.set_status_running()

        self._current_rate = result.get("blink_rate", 0)
        rate = self._current_rate
        color = _rate_color(rate, is_dark)

        # Big blink rate badge
        self.rate_num_lbl.setText(str(rate))
        self.rate_num_lbl.setStyleSheet(
            f"font-size: 52px; font-weight: bold; color: {color};"
        )
        self.rate_unit_lbl.setStyleSheet(f"font-size: 10px; color: {color};")
        rate_bg = "#0f111a" if is_dark else "#ffffff"
        self.rate_box.setStyleSheet(
            f"QFrame#card {{ border: 2px solid {color}; border-radius: 8px; "
            f"background-color: {rate_bg}; }}"
        )

        # Eye Health bar
        health = self._compute_health(rate)
        self.health_lbl.setText(f"Eye Health:  {health}%")
        self.health_lbl.setStyleSheet(
            f"font-size: 13px; font-weight: bold; color: {color};"
        )
        self.health_bar.setValue(health)
        self.health_bar.setStyleSheet(
            f"QProgressBar::chunk {{ background-color: {color}; border-radius: 3px; }}"
        )

        # Stat cards
        self.card_timer.set_value(self.card_timer._val_lbl.text(), is_active=False)
        self.card_blinks.set_value(str(result.get("blink_count", 0)), is_active=True)
        self.card_ear.set_value(f"{result.get('ear', 0.0):.3f}", is_active=False)
        bright = result.get("brightness", 0.0)
        self.card_brightness.set_value(f"{bright:.0f}", is_active=False)

        # FPS
        now = time.time()
        if self._last_frame_time > 0:
            dt = now - self._last_frame_time
            if dt > 0:
                fps = min(int(round(1.0 / dt)), 99)
                self.card_fps.set_value(str(fps), is_active=False)
        self._last_frame_time = now

    @staticmethod
    def _compute_health(rate: int) -> int:
        if rate >= 15: return 100
        if rate >= 12: return 80
        if rate >= 8:  return 55
        if rate >= 5:  return 35
        return 10
