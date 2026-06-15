from dataclasses import dataclass
from typing import Optional

@dataclass
class SessionRecord:
    id: Optional[int]
    start_time: str
    end_time: str
    duration_minutes: float
    avg_blink_rate: float
    alerts_triggered: int
    health_score: float

@dataclass
class AlertRecord:
    id: Optional[int]
    session_id: int
    timestamp: str
    alert_level: int
