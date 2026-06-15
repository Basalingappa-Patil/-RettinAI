from database.models import SessionRecord
from typing import List

class RecommendationEngine:
    @staticmethod
    def get_recommendations(recent_sessions: List[SessionRecord]) -> List[str]:
        """Generate personalized recommendations based on recent session data."""
        recommendations = []
        if not recent_sessions:
            return ["Start a monitoring session to get personalized recommendations."]
        
        last_session = recent_sessions[0]
        
        if last_session.avg_blink_rate < 12:
            recommendations.append("Your blink rate was quite low. Try to blink more consciously.")
        
        if last_session.duration_minutes > 120:
            recommendations.append("You've been looking at the screen for a long time. Use the 20-20-20 rule!")
            
        if last_session.alerts_triggered > 5:
            recommendations.append("You had multiple low blink alerts. Consider taking a 5-minute screen break.")
            
        if not recommendations:
            recommendations.append("Great job! Your blink rate and screen habits look very healthy.")
            
        return recommendations
