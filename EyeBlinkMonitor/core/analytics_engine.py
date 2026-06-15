from database.models import SessionRecord
from typing import List

class AnalyticsEngine:
    @staticmethod
    def calculate_health_score(avg_blink_rate: float, duration_minutes: float) -> float:
        """Calculate an overall eye health score (0-100)."""
        # Ideal blink rate is around 15-20 blinks per minute
        if avg_blink_rate >= 15:
            base_score = 100
        else:
            base_score = max(0, 100 - (15 - avg_blink_rate) * 5)
        
        # Long durations without breaks might slightly reduce health score
        penalty = max(0, (duration_minutes - 60) * 0.1)
        return round(max(0, min(100, base_score - penalty)), 1)

    @staticmethod
    def calculate_fatigue_risk(alerts_triggered: int, duration_minutes: float) -> str:
        """Determine fatigue risk based on alerts per minute."""
        if duration_minutes == 0:
            return "Low"
        alert_rate = alerts_triggered / duration_minutes
        if alert_rate > 0.5:
            return "High"
        elif alert_rate > 0.1:
            return "Moderate"
        return "Low"
