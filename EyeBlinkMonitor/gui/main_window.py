from PyQt6.QtWidgets import (QMainWindow, QWidget, QHBoxLayout, QVBoxLayout,
                              QPushButton, QTabWidget, QLabel, QFrame, QApplication)
from PyQt6.QtCore import Qt, pyqtSignal
from gui.theme_manager import ThemeManager
from gui.dashboard import DashboardPage
from gui.history_page import HistoryPage
from gui.settings_page import SettingsPage


class MainWindow(QMainWindow):
    closed_signal = pyqtSignal()
    start_clicked = pyqtSignal()
    stop_clicked = pyqtSignal()

    def __init__(self, db_manager, settings_dict):
        super().__init__()
        self.setWindowTitle("Eye Blink Monitor — AI Vision Desktop App")
        self.setMinimumSize(1150, 720)
        self.db_manager = db_manager
        self.settings_dict = settings_dict
        self._is_dark = settings_dict.get("theme", "Dark") == "Dark"
        self._init_ui()

    def _init_ui(self):
        main_widget = QWidget()
        self.setCentralWidget(main_widget)
        layout = QVBoxLayout(main_widget)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(0)

        # ── Top Header Bar ──────────────────────────────────────────────────
        header_bar = QFrame()
        header_bar.setObjectName("header_bar")
        header_bar.setFixedHeight(62)
        header_layout = QHBoxLayout(header_bar)
        header_layout.setContentsMargins(20, 0, 20, 0)
        header_layout.setSpacing(10)

        # Logo + Title
        logo_lbl = QLabel("👁")
        logo_lbl.setObjectName("header_logo")
        title_label = QLabel("Eye Blink Monitor")
        title_label.setObjectName("header_title")
        subtitle_label = QLabel("  AI-powered real-time blink rate monitoring")
        subtitle_label.setObjectName("header_subtitle")

        header_layout.addWidget(logo_lbl)
        header_layout.addWidget(title_label)
        header_layout.addWidget(subtitle_label)
        header_layout.addStretch()

        # Theme toggle button (right side of header)
        self.theme_btn = QPushButton("☀ Light")
        self.theme_btn.setObjectName("theme_toggle_btn")
        self.theme_btn.setToolTip("Toggle Light / Dark theme")
        self.theme_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.theme_btn.setFixedWidth(90)
        self.theme_btn.clicked.connect(self._toggle_theme)
        header_layout.addWidget(self.theme_btn)

        # Start / Stop buttons
        self.start_btn = QPushButton("▶  Start")
        self.start_btn.setObjectName("start_btn")
        self.start_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.start_btn.setFixedWidth(90)
        self.start_btn.clicked.connect(self.start_clicked.emit)

        self.stop_btn = QPushButton("■  Stop")
        self.stop_btn.setObjectName("stop_btn")
        self.stop_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.stop_btn.setFixedWidth(90)
        self.stop_btn.clicked.connect(self.stop_clicked.emit)

        header_layout.addWidget(self.start_btn)
        header_layout.addWidget(self.stop_btn)

        layout.addWidget(header_bar)

        # ── Tab Widget ──────────────────────────────────────────────────────
        self.tab_widget = QTabWidget()
        layout.addWidget(self.tab_widget, stretch=1)

        self.dashboard_page = DashboardPage()
        self.settings_page = SettingsPage(self.settings_dict)
        self.history_page = HistoryPage(self.db_manager)

        self.tab_widget.currentChanged.connect(self._on_tab_changed)
        self.tab_widget.addTab(self.dashboard_page, "  📊  Monitor  ")
        self.tab_widget.addTab(self.settings_page, "  ⚙  Settings  ")
        self.tab_widget.addTab(self.history_page, "  📋  Session Summary  ")

        # Set initial button label based on theme
        self._update_theme_btn_label()

    def _toggle_theme(self):
        self._is_dark = not self._is_dark
        app = QApplication.instance()
        if app:
            ThemeManager.apply_theme(app, is_dark=self._is_dark)
        self.settings_dict["theme"] = "Dark" if self._is_dark else "Light"
        # Notify settings page combo box to stay in sync
        self.settings_page.sync_theme_combo(self.settings_dict["theme"])
        self._update_theme_btn_label()

    def _update_theme_btn_label(self):
        if self._is_dark:
            self.theme_btn.setText("☀  Light")
            self.theme_btn.setToolTip("Switch to Light theme")
        else:
            self.theme_btn.setText("🌙  Dark")
            self.theme_btn.setToolTip("Switch to Dark theme")

    def _on_tab_changed(self, index):
        if index == 2:
            self.history_page.refresh_data()

    def closeEvent(self, event):
        self.hide()
        self.closed_signal.emit()
        event.ignore()
