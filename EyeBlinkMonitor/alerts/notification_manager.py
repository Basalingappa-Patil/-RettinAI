from PyQt6.QtCore import QObject
from PyQt6.QtWidgets import QSystemTrayIcon

class NotificationManager(QObject):
    def __init__(self, tray_icon: QSystemTrayIcon):
        super().__init__()
        self.tray_icon = tray_icon

    def show_alert(self, level: int, message: str):
        """Show a desktop notification based on alert level."""
        if not self.tray_icon or not self.tray_icon.isVisible():
            return
            
        if level == 1:
            icon = QSystemTrayIcon.MessageIcon.Information
            title = "Gentle Reminder"
        elif level == 2:
            icon = QSystemTrayIcon.MessageIcon.Warning
            title = "Eye Strain Warning"
        else:
            icon = QSystemTrayIcon.MessageIcon.Critical
            title = "Critical Alert: Low Blinking"
            
        self.tray_icon.showMessage(title, message, icon, msecs=5000)
