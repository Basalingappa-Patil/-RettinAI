"""
toast_notification.py
A custom bottom-right toast notification window that works reliably on Windows,
regardless of system tray icon configuration.
"""

from PyQt6.QtWidgets import QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton
from PyQt6.QtCore import Qt, QTimer, QPropertyAnimation, QEasingCurve, QRect, pyqtSignal
from PyQt6.QtGui import QScreen
from PyQt6.QtWidgets import QApplication


class ToastNotification(QWidget):
    """
    A frameless, always-on-top notification popup that slides in from the
    bottom-right corner — identical to Windows system notifications.
    Auto-dismisses after `duration_ms` milliseconds.
    """

    closed = pyqtSignal()

    LEVEL_STYLES = {
        1: {   # Info / gentle reminder
            "icon": "ℹ",
            "icon_color": "#00e5ff",
            "border": "#00e5ff",
            "title": "Gentle Reminder",
        },
        2: {   # Warning — low blink rate
            "icon": "⚠",
            "icon_color": "#ff9800",
            "border": "#ff9800",
            "title": "Eye Strain Warning",
        },
        3: {   # Critical — not blinking
            "icon": "🚨",
            "icon_color": "#f44336",
            "border": "#f44336",
            "title": "⚠  Blink Alert!",
        },
    }

    def __init__(self, level: int, message: str, duration_ms: int = 6000,
                 parent=None):
        super().__init__(parent)
        style = self.LEVEL_STYLES.get(level, self.LEVEL_STYLES[2])

        # ── Window flags: frameless, always on top, tool-window (no taskbar) ──
        self.setWindowFlags(
            Qt.WindowType.FramelessWindowHint |
            Qt.WindowType.WindowStaysOnTopHint |
            Qt.WindowType.Tool
        )
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        self.setAttribute(Qt.WidgetAttribute.WA_ShowWithoutActivating)

        self._build_ui(style, message)
        self.adjustSize()
        self.setFixedWidth(340)

        # Position: bottom-right of primary screen with margin
        self._position_bottom_right()

        # Auto-close timer
        self._close_timer = QTimer(self)
        self._close_timer.setSingleShot(True)
        self._close_timer.timeout.connect(self._slide_out)
        self._close_timer.start(duration_ms)

        # Progress bar timer (visual countdown)
        self._elapsed = 0
        self._duration = duration_ms
        self._progress_timer = QTimer(self)
        self._progress_timer.timeout.connect(self._tick_progress)
        self._progress_timer.start(50)

    # ── Build UI ──────────────────────────────────────────────────────────────

    def _build_ui(self, style: dict, message: str):
        border_color = style["border"]
        icon_color   = style["icon_color"]

        self.setStyleSheet(f"""
            QWidget#toast_container {{
                background-color: #1a1d2e;
                border: 1px solid {border_color};
                border-radius: 10px;
            }}
        """)

        # Outer container with object name for styling
        container = QWidget(self)
        container.setObjectName("toast_container")
        outer_ly = QVBoxLayout(self)
        outer_ly.setContentsMargins(0, 0, 0, 0)
        outer_ly.addWidget(container)

        inner_ly = QVBoxLayout(container)
        inner_ly.setContentsMargins(14, 12, 14, 10)
        inner_ly.setSpacing(8)

        # ── Header row: icon + title + close button ───────────────────────
        header_row = QHBoxLayout()
        header_row.setSpacing(8)

        icon_lbl = QLabel(style["icon"])
        icon_lbl.setStyleSheet(
            f"font-size: 22px; color: {icon_color}; background: transparent;"
        )
        header_row.addWidget(icon_lbl)

        title_lbl = QLabel(style["title"])
        title_lbl.setStyleSheet(
            f"font-size: 13px; font-weight: bold; color: {icon_color}; "
            "background: transparent;"
        )
        header_row.addWidget(title_lbl)
        header_row.addStretch()

        close_btn = QPushButton("✕")
        close_btn.setFixedSize(22, 22)
        close_btn.setStyleSheet("""
            QPushButton {
                background: transparent;
                color: #6b7280;
                border: none;
                font-size: 12px;
                font-weight: bold;
            }
            QPushButton:hover { color: #ffffff; }
        """)
        close_btn.clicked.connect(self._slide_out)
        header_row.addWidget(close_btn)

        inner_ly.addLayout(header_row)

        # ── Message ───────────────────────────────────────────────────────
        msg_lbl = QLabel(message)
        msg_lbl.setWordWrap(True)
        msg_lbl.setStyleSheet(
            "font-size: 12px; color: #c9d1d9; background: transparent; "
            "line-height: 1.5;"
        )
        inner_ly.addWidget(msg_lbl)

        # ── Progress bar (visual countdown strip) ─────────────────────────
        self._progress_bar = QWidget()
        self._progress_bar.setFixedHeight(3)
        self._progress_bar.setStyleSheet(
            f"background-color: {border_color}; border-radius: 2px;"
        )
        inner_ly.addWidget(self._progress_bar)

    # ── Positioning ───────────────────────────────────────────────────────────

    def _position_bottom_right(self):
        screen: QScreen = QApplication.primaryScreen()
        geo = screen.availableGeometry()   # excludes taskbar
        self.adjustSize()
        margin = 16
        x = geo.right()  - self.width()  - margin
        y = geo.bottom() - self.height() - margin
        self.move(x, y)
        self._target_x = x
        self._target_y = y

    # ── Animation ─────────────────────────────────────────────────────────────

    def _slide_in(self):
        screen = QApplication.primaryScreen()
        geo = screen.availableGeometry()
        start_y = geo.bottom() + 10           # start just off-screen below
        end_y   = self._target_y
        self.move(self._target_x, start_y)
        self.show()

        anim = QPropertyAnimation(self, b"geometry", self)
        anim.setDuration(280)
        anim.setEasingCurve(QEasingCurve.Type.OutCubic)
        anim.setStartValue(QRect(self._target_x, start_y,  self.width(), self.height()))
        anim.setEndValue(  QRect(self._target_x, end_y,    self.width(), self.height()))
        anim.start()
        self._anim = anim   # keep reference

    def _slide_out(self):
        self._close_timer.stop()
        self._progress_timer.stop()

        screen = QApplication.primaryScreen()
        geo = screen.availableGeometry()
        start_y = self.y()
        end_y   = geo.bottom() + self.height() + 20

        anim = QPropertyAnimation(self, b"geometry", self)
        anim.setDuration(240)
        anim.setEasingCurve(QEasingCurve.Type.InCubic)
        anim.setStartValue(QRect(self._target_x, start_y, self.width(), self.height()))
        anim.setEndValue(  QRect(self._target_x, end_y,   self.width(), self.height()))
        anim.finished.connect(self._destroy)
        anim.start()
        self._anim_out = anim

    def _destroy(self):
        self.closed.emit()
        self.close()
        self.deleteLater()

    # ── Progress countdown ────────────────────────────────────────────────────

    def _tick_progress(self):
        self._elapsed += 50
        fraction = max(0.0, 1.0 - self._elapsed / self._duration)
        new_width = int(fraction * (self.width() - 28))   # 28 = left+right margin
        self._progress_bar.setFixedWidth(max(0, new_width))

    # ── Override show to slide in ─────────────────────────────────────────────

    def showEvent(self, event):
        super().showEvent(event)


# ── Manager class: stacks multiple toasts ─────────────────────────────────────

class ToastManager:
    """
    Manages a queue of toasts so they stack above each other instead of
    overlapping when multiple arrive quickly.
    """

    def __init__(self):
        self._active: list[ToastNotification] = []

    def show(self, level: int, message: str, duration_ms: int = 6000):
        toast = ToastNotification(level, message, duration_ms)
        toast.closed.connect(lambda: self._on_closed(toast))
        self._reposition_all()
        self._active.append(toast)
        toast._position_bottom_right()
        toast._slide_in()

    def _on_closed(self, toast: ToastNotification):
        if toast in self._active:
            self._active.remove(toast)
        self._reposition_all()

    def _reposition_all(self):
        """Stack active toasts above each other."""
        screen = QApplication.primaryScreen()
        geo = screen.availableGeometry()
        margin = 16
        y = geo.bottom() - margin
        for t in reversed(self._active):
            y -= t.height() + 8
            t._target_x = geo.right() - t.width() - margin
            t._target_y = y
            t.move(t._target_x, t._target_y)
