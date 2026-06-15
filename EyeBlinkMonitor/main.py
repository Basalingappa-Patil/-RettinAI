import sys
import os
import json
import cv2
import time
from datetime import datetime
from PyQt6.QtWidgets import QApplication
from PyQt6.QtCore import QThread, pyqtSignal
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database.db_manager import DatabaseManager
from database.models import SessionRecord
from core.blink_detector import BlinkDetector
from core.analytics_engine import AnalyticsEngine
from gui.main_window import MainWindow
from gui.theme_manager import ThemeManager
from alerts.tray_manager import TrayManager
from alerts.notification_manager import NotificationManager
from alerts.toast_notification import ToastManager
from alerts.sound_manager import SoundManager

CONFIG_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "config.json")

STARE_ALERT_SECONDS = 20   # ← trigger stare alert after this many seconds without a blink


# ── Camera / Detection Thread ─────────────────────────────────────────────────

class CameraThread(QThread):
    frame_ready   = pyqtSignal(np.ndarray, dict)
    alert_signal  = pyqtSignal(int, str)

    def __init__(self, settings_dict: dict):
        super().__init__()
        self.settings_dict = settings_dict
        self.detector = BlinkDetector(self.settings_dict)
        self.running  = True
        self.paused   = False
        self.is_calibrating = False
        self.session_start_time = datetime.now()
        self.alerts_triggered   = 0

    def run(self):
        cam_index = self.settings_dict.get("camera_index", 0)
        cap = cv2.VideoCapture(cam_index)
        last_alert_time = 0.0

        while self.running:
            if self.paused:
                time.sleep(0.1)
                continue

            ret, frame = cap.read()
            if not ret:
                time.sleep(0.1)
                continue

            # ── Calibration mode ──────────────────────────────────────────
            if self.is_calibrating:
                if not hasattr(self, "_calibrator"):
                    from core.calibration import Calibrator

                    def _on_complete(threshold, _baseline):
                        self.settings_dict["ear_threshold"] = threshold
                        self.alert_signal.emit(
                            10,
                            f"Calibration complete!  EAR threshold set to {threshold:.4f}",
                        )
                        self.is_calibrating = False
                        if hasattr(self, "_calibrator"):
                            del self._calibrator

                    self._calibrator = Calibrator(duration=5.0, on_complete=_on_complete)
                    self._calibrator.start()

                frame = self.detector.process_frame_calibration(frame, self._calibrator)
                self.frame_ready.emit(frame, {
                    "ear": round(self.detector.ear, 4),
                    "blink_count": 0,
                    "blink_rate": 0,
                    "face_detected": self.detector.face_detected,
                    "brightness": round(self.detector.brightness, 1),
                    "time_since_last_blink": 0,
                })
                time.sleep(0.03)
                continue

            # ── Normal processing ─────────────────────────────────────────
            frame, result = self.detector.process_frame(frame)
            self.frame_ready.emit(frame, result)

            rate             = result.get("blink_rate", 0)
            time_since_blink = result.get("time_since_last_blink", 0)
            face_detected    = result.get("face_detected", False)
            cooldown         = self.settings_dict.get("alert_cooldown", 30)
            now              = time.time()

            if now - last_alert_time > cooldown:
                if face_detected and time_since_blink >= STARE_ALERT_SECONDS:
                    # Highest priority: stare / no-blink alert
                    self.alert_signal.emit(
                        3,
                        f"⚠  You haven't blinked for {int(time_since_blink)}s — "
                        "please blink to protect your eyes!",
                    )
                    self.alerts_triggered += 1
                    last_alert_time = now
                elif rate > 0 and rate < 10:
                    self.alert_signal.emit(
                        2, "Your blink rate is critically low. Please blink!"
                    )
                    self.alerts_triggered += 1
                    last_alert_time = now
                elif rate > 0 and rate < 15:
                    self.alert_signal.emit(1, "Gentle reminder: blink more often.")
                    self.alerts_triggered += 1
                    last_alert_time = now

            time.sleep(0.03)

        cap.release()
        self.detector.release()

    def stop(self):
        self.running = False
        self.wait()


# ── Settings ──────────────────────────────────────────────────────────────────

def load_settings() -> dict:
    defaults = {
        "ear_threshold":  0.22,
        "consec_frames":  3,
        "alert_cooldown": 30,
        "low_blink_thresh": 12,
        "camera_index":   0,
        "sound_enabled":  True,
        "popup_enabled":  True,
        "theme":          "Dark",
    }
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, "r") as f:
                defaults.update(json.load(f))
        except Exception:
            pass
    return defaults


# ── Entry point ───────────────────────────────────────────────────────────────

def main():
    app = QApplication(sys.argv)
    QApplication.setQuitOnLastWindowClosed(False)

    settings = load_settings()
    ThemeManager.apply_theme(app, is_dark=(settings.get("theme", "Dark") == "Dark"))

    db_manager = DatabaseManager()

    tray_manager = TrayManager()
    tray_manager.show()

    notification_manager = NotificationManager(tray_manager.tray_icon)  # keep for tray fallback
    toast_manager        = ToastManager()
    sound_manager        = SoundManager()

    main_window   = MainWindow(db_manager, settings)
    camera_thread = CameraThread(settings)

    # Connect camera frames to dashboard
    camera_thread.frame_ready.connect(main_window.dashboard_page.update_frame)

    # ── Alert handler ─────────────────────────────────────────────────────
    def on_alert(level: int, message: str):
        if level == 10:
            # Calibration complete — refresh slider and show info dialog
            main_window.settings_page.update_sliders_from_settings()
            from PyQt6.QtWidgets import QMessageBox
            QMessageBox.information(main_window, "Calibration Complete", message)
            return

        if settings.get("popup_enabled", True):
            # Custom bottom-right toast (always works on Windows)
            toast_manager.show(level, message, duration_ms=7000)
            # Also attempt tray notification as a secondary channel
            try:
                notification_manager.show_alert(level, message)
            except Exception:
                pass
        if settings.get("sound_enabled", True):
            sound_manager.play()

    camera_thread.alert_signal.connect(on_alert)

    # ── System-tray actions ───────────────────────────────────────────────
    tray_manager.show_window_signal.connect(main_window.showNormal)
    tray_manager.show_window_signal.connect(main_window.activateWindow)

    def on_tray_pause(is_paused: bool):
        camera_thread.paused = is_paused
        if is_paused:
            main_window.dashboard_page.set_status_stopped()
        else:
            main_window.dashboard_page.set_status_running()

    tray_manager.pause_signal.connect(on_tray_pause)

    # ── Start / Stop buttons ──────────────────────────────────────────────
    def on_start():
        camera_thread.paused = False
        main_window.dashboard_page.set_status_running()

    def on_stop():
        camera_thread.paused = True
        main_window.dashboard_page.set_status_stopped()

    main_window.start_clicked.connect(on_start)
    main_window.stop_clicked.connect(on_stop)

    # ── Settings signals ──────────────────────────────────────────────────
    def on_recalibrate():
        from PyQt6.QtWidgets import QMessageBox
        QMessageBox.information(
            main_window, "Recalibrate",
            "Look at the camera with your eyes open naturally.\n\n"
            "Calibration will run for 5 seconds automatically.",
        )
        camera_thread.is_calibrating = True

    def on_settings_applied(new_settings: dict):
        camera_thread.settings_dict.update(new_settings)
        ThemeManager.apply_theme(
            app, is_dark=(new_settings.get("theme", "Dark") == "Dark")
        )

    main_window.settings_page.recalibrate_requested.connect(on_recalibrate)
    main_window.settings_page.apply_requested.connect(on_settings_applied)

    # ── Exit / session save ───────────────────────────────────────────────
    def on_exit():
        end_time = datetime.now()
        duration = max(
            (end_time - camera_thread.session_start_time).total_seconds() / 60.0,
            1 / 60,
        )
        avg_rate = camera_thread.detector.blink_count / duration
        health_score = AnalyticsEngine.calculate_health_score(avg_rate, duration)

        db_manager.save_session(SessionRecord(
            id=None,
            start_time=camera_thread.session_start_time.strftime("%Y-%m-%d %H:%M:%S"),
            end_time=end_time.strftime("%Y-%m-%d %H:%M:%S"),
            duration_minutes=duration,
            avg_blink_rate=avg_rate,
            alerts_triggered=camera_thread.alerts_triggered,
            health_score=health_score,
        ))
        camera_thread.stop()
        app.quit()

    tray_manager.exit_signal.connect(on_exit)
    main_window.closed_signal.connect(on_exit)

    # ── Launch ────────────────────────────────────────────────────────────
    camera_thread.start()
    main_window.show()

    sys.exit(app.exec())


if __name__ == "__main__":
    main()
