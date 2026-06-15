from PyQt6.QtWidgets import (QWidget, QVBoxLayout, QHBoxLayout, QLabel,
                              QSlider, QCheckBox, QPushButton, QMessageBox,
                              QComboBox, QApplication, QFrame, QScrollArea)
from PyQt6.QtCore import Qt, pyqtSignal
from gui.theme_manager import ThemeManager
import os
import json


class SettingsPage(QWidget):
    recalibrate_requested = pyqtSignal()
    apply_requested = pyqtSignal(dict)

    def __init__(self, settings_dict: dict):
        super().__init__()
        self.settings_dict = settings_dict
        self._init_ui()

    # ── Build UI ──────────────────────────────────────────────────────────────

    def _init_ui(self):
        # Outer layout with scroll area so content never clips
        outer = QVBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)
        outer.addWidget(scroll)

        container = QWidget()
        scroll.setWidget(container)

        main = QVBoxLayout(container)
        main.setContentsMargins(30, 24, 30, 24)
        main.setSpacing(18)

        # ── Detection Settings ────────────────────────────────────────────
        self._section(main, "Detection Settings")

        self.ear_slider, self.ear_val_lbl = self._slider_row(
            main, "EAR Threshold",
            10, 45, int(self.settings_dict.get("ear_threshold", 0.22) * 100),
            "Lower value = more sensitive to eye closure  (default 0.22)",
            is_double=True,
        )

        self.consec_slider, self.consec_val_lbl = self._slider_row(
            main, "Consec. Frames",
            1, 8, self.settings_dict.get("consec_frames", 3),
            "Consecutive frames below EAR needed to register a blink  (default 3)",
        )

        # ── Alert Settings ────────────────────────────────────────────────
        self._section(main, "Alert Settings")

        self.low_blink_slider, self.low_blink_val_lbl = self._slider_row(
            main, "Low Blink Threshold",
            5, 20, self.settings_dict.get("low_blink_thresh", 12),
            "Alert triggers when blinks/min drops below this value",
        )

        self.cooldown_slider, self.cooldown_val_lbl = self._slider_row(
            main, "Alert Cooldown (s)",
            10, 120, self.settings_dict.get("alert_cooldown", 30),
            "Minimum seconds between repeated alerts",
            step=5,
        )

        # ── Alert Types ───────────────────────────────────────────────────
        self._section(main, "Alert Types")

        cb_row = QHBoxLayout()
        cb_row.setSpacing(30)
        self.sound_enabled = QCheckBox("🔊  Play Sound")
        self.sound_enabled.setChecked(self.settings_dict.get("sound_enabled", True))
        self.popup_enabled = QCheckBox("🔔  Show Popup Notification")
        self.popup_enabled.setChecked(self.settings_dict.get("popup_enabled", True))
        cb_row.addWidget(self.sound_enabled)
        cb_row.addWidget(self.popup_enabled)
        cb_row.addStretch()
        main.addLayout(cb_row)

        # ── Camera ────────────────────────────────────────────────────────
        self._section(main, "Camera")

        self.camera_slider, self.camera_val_lbl = self._slider_row(
            main, "Camera Index",
            0, 3, self.settings_dict.get("camera_index", 0),
            "0 = built-in webcam,  1+ = external webcam",
        )

        # ── General Settings ──────────────────────────────────────────────
        self._section(main, "General Settings")

        theme_row = QHBoxLayout()
        theme_lbl = QLabel("App Theme:")
        theme_lbl.setStyleSheet("font-size: 13px; font-weight: bold;")
        theme_row.addWidget(theme_lbl)

        self.theme_combo = QComboBox()
        self.theme_combo.addItems(["Dark", "Light"])
        self.theme_combo.setCurrentText(self.settings_dict.get("theme", "Dark"))
        self.theme_combo.setMinimumWidth(120)
        self.theme_combo.currentTextChanged.connect(self._on_theme_changed)
        theme_row.addWidget(self.theme_combo)
        theme_row.addStretch()
        main.addLayout(theme_row)

        main.addSpacing(10)

        # ── Action Buttons ────────────────────────────────────────────────
        btn_row = QHBoxLayout()
        btn_row.setSpacing(12)

        self.recal_btn = QPushButton("🔄   Recalibrate")
        self.recal_btn.setObjectName("start_btn")
        self.recal_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.recal_btn.setMinimumWidth(130)
        self.recal_btn.clicked.connect(self.recalibrate_requested.emit)

        self.apply_btn = QPushButton("✔   Apply & Save")
        self.apply_btn.setObjectName("stop_btn")
        self.apply_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.apply_btn.setMinimumWidth(130)
        self.apply_btn.clicked.connect(self._on_apply)

        btn_row.addWidget(self.recal_btn)
        btn_row.addWidget(self.apply_btn)
        btn_row.addStretch()
        main.addLayout(btn_row)
        main.addStretch()

    # ── Helpers ───────────────────────────────────────────────────────────────

    def _section(self, parent_layout: QVBoxLayout, title: str):
        lbl = QLabel(title)
        lbl.setObjectName("section_header")
        lbl.setStyleSheet("margin-top: 6px; padding-bottom: 2px;")
        parent_layout.addWidget(lbl)

        line = QFrame()
        line.setFrameShape(QFrame.Shape.HLine)
        line.setObjectName("section_line")
        parent_layout.addWidget(line)

    def _slider_row(self, parent_layout: QVBoxLayout, label: str,
                    min_val: int, max_val: int, current: int,
                    hint: str = "", is_double: bool = False, step: int = 1):
        row = QHBoxLayout()
        row.setSpacing(12)

        lbl = QLabel(label)
        lbl.setStyleSheet("font-size: 13px; font-weight: bold; min-width: 160px;")
        row.addWidget(lbl)

        slider = QSlider(Qt.Orientation.Horizontal)
        slider.setRange(min_val, max_val)
        slider.setValue(current)
        slider.setSingleStep(step)
        slider.setMinimumWidth(240)
        row.addWidget(slider)

        display_text = f"{current / 100.0:.4f}" if is_double else str(current)
        val_lbl = QLabel(display_text)
        val_lbl.setObjectName("cyan_lbl")
        val_lbl.setStyleSheet("font-size: 13px; font-weight: bold; min-width: 55px;")
        row.addWidget(val_lbl)
        row.addStretch()
        parent_layout.addLayout(row)

        def _update(v):
            val_lbl.setText(f"{v / 100.0:.4f}" if is_double else str(v))

        slider.valueChanged.connect(_update)

        if hint:
            hint_lbl = QLabel(hint)
            hint_lbl.setObjectName("dim_lbl")
            hint_lbl.setStyleSheet("margin-left: 172px;")
            parent_layout.addWidget(hint_lbl)

        return slider, val_lbl

    # ── Sync helpers ──────────────────────────────────────────────────────────

    def sync_theme_combo(self, theme_text: str):
        """Called by MainWindow when the header toggle button is used."""
        self.theme_combo.blockSignals(True)
        self.theme_combo.setCurrentText(theme_text)
        self.theme_combo.blockSignals(False)
        self.settings_dict["theme"] = theme_text

    def update_sliders_from_settings(self):
        """Refresh EAR slider after recalibration."""
        ear = self.settings_dict.get("ear_threshold", 0.22)
        self.ear_slider.setValue(int(ear * 100))
        self.ear_val_lbl.setText(f"{ear:.4f}")

    # ── Slots ─────────────────────────────────────────────────────────────────

    def _on_theme_changed(self, text: str):
        app = QApplication.instance()
        if app:
            ThemeManager.apply_theme(app, is_dark=(text == "Dark"))
        self.settings_dict["theme"] = text
        # Sync the header button label via the main window
        mw = self.window()
        if hasattr(mw, "_is_dark"):
            mw._is_dark = (text == "Dark")
            mw._update_theme_btn_label()

    def _on_apply(self):
        self.settings_dict["ear_threshold"] = round(self.ear_slider.value() / 100.0, 4)
        self.settings_dict["consec_frames"] = self.consec_slider.value()
        self.settings_dict["low_blink_thresh"] = self.low_blink_slider.value()
        self.settings_dict["alert_cooldown"] = self.cooldown_slider.value()
        self.settings_dict["sound_enabled"] = self.sound_enabled.isChecked()
        self.settings_dict["popup_enabled"] = self.popup_enabled.isChecked()
        self.settings_dict["camera_index"] = self.camera_slider.value()
        self.settings_dict["theme"] = self.theme_combo.currentText()

        path = os.path.join(
            os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
            "config.json",
        )
        try:
            with open(path, "w") as f:
                json.dump(self.settings_dict, f, indent=2)
            self.apply_requested.emit(self.settings_dict)
            QMessageBox.information(self, "Settings Saved",
                                    "✔  Settings have been saved and applied.")
        except Exception as e:
            QMessageBox.critical(self, "Error", f"Could not save settings:\n{e}")
