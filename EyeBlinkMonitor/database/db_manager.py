import sqlite3
import os
from typing import List
from database.models import SessionRecord, AlertRecord

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "eye_blink_monitor.db")

class DatabaseManager:
    def __init__(self, db_path: str = DB_PATH):
        self.db_path = db_path
        self._initialize_db()

    def _get_connection(self):
        return sqlite3.connect(self.db_path)

    def _initialize_db(self):
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS sessions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    start_time TEXT,
                    end_time TEXT,
                    duration_minutes REAL,
                    avg_blink_rate REAL,
                    alerts_triggered INTEGER,
                    health_score REAL
                )
            ''')
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS alerts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id INTEGER,
                    timestamp TEXT,
                    alert_level INTEGER,
                    FOREIGN KEY (session_id) REFERENCES sessions (id)
                )
            ''')
            conn.commit()

    def save_session(self, session: SessionRecord) -> int:
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute('''
                INSERT INTO sessions (start_time, end_time, duration_minutes, avg_blink_rate, alerts_triggered, health_score)
                VALUES (?, ?, ?, ?, ?, ?)
            ''', (session.start_time, session.end_time, session.duration_minutes, session.avg_blink_rate, session.alerts_triggered, session.health_score))
            conn.commit()
            return cursor.lastrowid

    def save_alert(self, alert: AlertRecord) -> int:
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute('''
                INSERT INTO alerts (session_id, timestamp, alert_level)
                VALUES (?, ?, ?)
            ''', (alert.session_id, alert.timestamp, alert.alert_level))
            conn.commit()
            return cursor.lastrowid

    def get_recent_sessions(self, limit: int = 20) -> List[SessionRecord]:
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute('''
                SELECT id, start_time, end_time, duration_minutes, avg_blink_rate, alerts_triggered, health_score
                FROM sessions
                ORDER BY id DESC
                LIMIT ?
            ''', (limit,))
            rows = cursor.fetchall()
            return [SessionRecord(*row) for row in rows]
