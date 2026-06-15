"""
data_logger.py
Handles CSV logging of per-second blink stats and end-of-session summaries.
"""

import csv
import json
import os
import threading
import time
from datetime import datetime
from pathlib import Path

from utils.file_utils import get_path

DATA_DIR     = get_path("data")
CSV_FILE     = DATA_DIR / "blink_data.csv"
SUMMARY_FILE = DATA_DIR / "session_summary.json"

CSV_HEADERS = [
    "timestamp", "blink_count", "blink_rate",
    "ear", "fps", "alert_triggered", "face_detected", "brightness"
]


class DataLogger:
    """Thread-safe logger. Call log_row() from any thread."""

    def __init__(self):
        self._lock = threading.Lock()
        DATA_DIR.mkdir(exist_ok=True)
        self._ensure_csv()
        self.session_start  = datetime.now()
        self._session_rows  = []   # in-memory for session summary
        self.total_alerts   = 0
        self._min_rate_seen = 999
        self._sum_rate      = 0
        self._row_count     = 0

    # ── Public API ────────────────────────────────────────────────────────────

    def log_row(self, blink_count, blink_rate, ear, fps,
                alert_triggered, face_detected, brightness):
        row = {
            "timestamp":       datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "blink_count":     blink_count,
            "blink_rate":      blink_rate,
            "ear":             round(ear, 4),
            "fps":             round(fps, 1),
            "alert_triggered": int(alert_triggered),
            "face_detected":   int(face_detected),
            "brightness":      round(brightness, 1),
        }
        with self._lock:
            self._append_csv(row)
            self._session_rows.append(row)
            if alert_triggered:
                self.total_alerts += 1
            if face_detected and blink_rate > 0:
                self._min_rate_seen = min(self._min_rate_seen, blink_rate)
                self._sum_rate += blink_rate
                self._row_count += 1

    def save_session_summary(self, duration_str):
        avg_rate = (self._sum_rate / self._row_count
                    if self._row_count else 0)
        eye_health = self._compute_health_score(avg_rate)
        summary = {
            "session_date":      self.session_start.strftime("%Y-%m-%d %H:%M"),
            "duration":          duration_str,
            "total_blinks":      self._session_rows[-1]["blink_count"] if self._session_rows else 0,
            "avg_blink_rate":    round(avg_rate, 1),
            "min_blink_rate":    self._min_rate_seen if self._min_rate_seen < 999 else 0,
            "total_alerts":      self.total_alerts,
            "eye_health_score":  eye_health,
        }
        with self._lock:
            # Append to history list
            existing = []
            if SUMMARY_FILE.exists():
                try:
                    with open(SUMMARY_FILE) as f:
                        existing = json.load(f)
                except Exception:
                    existing = []
            existing.append(summary)
            with open(SUMMARY_FILE, "w") as f:
                json.dump(existing, f, indent=2)
        return summary

    def load_recent_rates(self, n=60):
        """Return last n blink_rate values from CSV for graph plotting."""
        rows = []
        try:
            with open(CSV_FILE, newline="") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    rows.append(float(row.get("blink_rate", 0)))
        except Exception:
            pass
        return rows[-n:] if rows else []

    def load_session_history(self):
        try:
            with open(SUMMARY_FILE) as f:
                return json.load(f)
        except Exception:
            return []

    # ── Private helpers ───────────────────────────────────────────────────────

    def _ensure_csv(self):
        if not CSV_FILE.exists():
            with open(CSV_FILE, "w", newline="") as f:
                csv.writer(f).writerow(CSV_HEADERS)

    def _append_csv(self, row: dict):
        with open(CSV_FILE, "a", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=CSV_HEADERS)
            writer.writerow(row)

    @staticmethod
    def _compute_health_score(avg_rate):
        """Score 0–100 based on average blink rate vs normal (15-20)."""
        if avg_rate >= 15:
            return 100
        elif avg_rate >= 12:
            return 80
        elif avg_rate >= 8:
            return 55
        elif avg_rate >= 5:
            return 30
        else:
            return 10
