from PyQt6.QtWidgets import QSystemTrayIcon, QMenu
from PyQt6.QtGui import QIcon, QAction
from PyQt6.QtCore import QObject, pyqtSignal
import os

class TrayManager(QObject):
    show_window_signal = pyqtSignal()
    pause_signal = pyqtSignal(bool)
    exit_signal = pyqtSignal()

    def __init__(self, parent=None, icon_path=None):
        super().__init__(parent)
        self.tray_icon = QSystemTrayIcon(parent)
        
        if icon_path is None:
            icon_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "icon.png")
            
        if os.path.exists(icon_path):
            self.tray_icon.setIcon(QIcon(icon_path))
        else:
            # Fallback empty icon
            self.tray_icon.setIcon(QIcon())
            
        self.tray_icon.setToolTip("Eye Blink Monitor AI")
        self.tray_icon.activated.connect(self._on_tray_activated)

        self._setup_menu()
        self.is_paused = False

    def _setup_menu(self):
        self.menu = QMenu()
        
        self.show_action = QAction("Open Dashboard")
        self.show_action.triggered.connect(self.show_window_signal.emit)
        self.menu.addAction(self.show_action)
        
        self.pause_action = QAction("Pause Monitoring")
        self.pause_action.triggered.connect(self._toggle_pause)
        self.menu.addAction(self.pause_action)
        
        self.menu.addSeparator()
        
        self.exit_action = QAction("Exit")
        self.exit_action.triggered.connect(self.exit_signal.emit)
        self.menu.addAction(self.exit_action)
        
        self.tray_icon.setContextMenu(self.menu)

    def _toggle_pause(self):
        self.is_paused = not self.is_paused
        if self.is_paused:
            self.pause_action.setText("Resume Monitoring")
        else:
            self.pause_action.setText("Pause Monitoring")
        self.pause_signal.emit(self.is_paused)

    def _on_tray_activated(self, reason):
        if reason == QSystemTrayIcon.ActivationReason.DoubleClick:
            self.show_window_signal.emit()

    def show(self):
        self.tray_icon.show()

    def hide(self):
        self.tray_icon.hide()
