class ThemeManager:
    _is_dark = True

    DARK_THEME = """
    /* Global Styles */
    QWidget {
        background-color: #08090d;
        color: #ffffff;
        font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
        font-size: 12px;
    }
    
    /* Header Bar styling */
    QFrame#header_bar {
        background-color: #0f111a;
        border-bottom: 1px solid #1a1d2e;
    }
    
    /* Title and Subtitle */
    QLabel#header_title {
        font-size: 20px;
        font-weight: bold;
        color: #00e5ff;
        background: transparent;
    }
    QLabel#header_logo {
        font-size: 22px;
        color: #00e5ff;
        background: transparent;
    }
    QLabel#header_subtitle {
        font-size: 11px;
        color: #8a8f98;
        background: transparent;
    }
    
    /* Tabs navigation styling */
    QTabWidget::pane {
        border-top: 1px solid #1a1d2e;
        background-color: #08090d;
    }
    QTabBar::tab {
        background-color: #0f111a;
        color: #8a8f98;
        border: 1px solid #1a1d2e;
        border-bottom-color: transparent;
        border-top-left-radius: 5px;
        border-top-right-radius: 5px;
        padding: 10px 18px;
        min-width: 120px;
        font-weight: bold;
    }
    QTabBar::tab:selected {
        background-color: #08090d;
        color: #00e5ff;
        border-bottom: 2px solid #00e5ff;
    }
    QTabBar::tab:hover {
        background-color: #161926;
        color: #ffffff;
    }
    
    /* Cards Layout */
    QFrame#card {
        background-color: #0f111a;
        border: 1px solid #1a1d2e;
        border-radius: 8px;
    }
    QFrame#stat_card {
        background-color: #0a0b12;
        border: 1px solid #141724;
        border-radius: 6px;
    }
    
    /* Section Headers */
    QLabel#section_header {
        font-size: 14px;
        font-weight: bold;
        color: #00e5ff;
        background: transparent;
    }
    QFrame#section_line {
        background-color: #1a1d2e;
        max-height: 1px;
        border: none;
    }
    
    /* Labels styling */
    QLabel {
        background: transparent;
        color: #ffffff;
    }
    QLabel#dim_lbl {
        color: #8a8f98;
    }
    QLabel#cyan_lbl {
        color: #00e5ff;
        font-weight: bold;
    }
    
    /* Buttons */
    QPushButton {
        background-color: #1a1d2e;
        border: 1px solid #2e344d;
        border-radius: 5px;
        padding: 8px 16px;
        color: #ffffff;
        font-weight: bold;
    }
    QPushButton:hover {
        background-color: #24293f;
        border-color: #3e4668;
    }
    QPushButton:pressed {
        background-color: #121420;
    }
    QPushButton#start_btn {
        background-color: #00bcd4;
        color: #000000;
        border: none;
    }
    QPushButton#start_btn:hover {
        background-color: #00e5ff;
    }
    QPushButton#stop_btn {
        background-color: #263238;
        color: #ffffff;
        border: none;
    }
    QPushButton#stop_btn:hover {
        background-color: #37474f;
    }
    QPushButton#theme_toggle_btn {
        background-color: transparent;
        border: 1px solid #2e344d;
        color: #8a8f98;
    }
    QPushButton#theme_toggle_btn:hover {
        background-color: #1a1d2e;
        color: #ffffff;
    }
    
    /* Sliders */
    QSlider::groove:horizontal {
        height: 6px;
        background: #121420;
        border-radius: 3px;
    }
    QSlider::handle:horizontal {
        background: #00e5ff;
        border: 1px solid #00bcd4;
        width: 14px;
        height: 14px;
        margin: -4px 0;
        border-radius: 7px;
    }
    QSlider::handle:horizontal:hover {
        background: #80f2ff;
    }
    
    /* Inputs */
    QSpinBox, QDoubleSpinBox, QComboBox {
        background-color: #1a1d2e;
        border: 1px solid #2e344d;
        border-radius: 4px;
        padding: 5px 8px;
        color: #ffffff;
    }
    QComboBox::drop-down {
        border: none;
    }
    
    /* Checkboxes */
    QCheckBox {
        spacing: 8px;
    }
    QCheckBox::indicator {
        width: 16px;
        height: 16px;
        border: 1px solid #2e344d;
        border-radius: 3px;
        background: #121420;
    }
    QCheckBox::indicator:checked {
        background: #00e5ff;
        border-color: #00bcd4;
    }
    
    /* Progress Bars */
    QProgressBar {
        border: 1px solid #1a1d2e;
        border-radius: 5px;
        text-align: center;
        background-color: #0a0b12;
        color: #ffffff;
    }
    QProgressBar::chunk {
        background-color: #00e5ff;
        border-radius: 4px;
    }
    
    /* Tables */
    QTableWidget {
        background-color: #0a0b12;
        border: 1px solid #1a1d2e;
        gridline-color: #141724;
        color: #ffffff;
    }
    QHeaderView::section {
        background-color: #0f111a;
        color: #8a8f98;
        padding: 8px;
        border: 1px solid #1a1d2e;
        font-weight: bold;
    }
    QTableWidget::item {
        padding: 6px;
        background-color: #0a0b12;
        color: #ffffff;
    }
    QTableWidget::item:selected {
        background-color: #1a1d2e;
        color: #00e5ff;
    }
    
    /* Scrollbars */
    QScrollBar:vertical {
        background: #08090d;
        width: 8px;
        border-radius: 4px;
    }
    QScrollBar::handle:vertical {
        background: #1a1d2e;
        border-radius: 4px;
    }
    """

    LIGHT_THEME = """
    /* Global Styles */
    QWidget {
        background-color: #eef1f6;
        color: #1e2530;
        font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
        font-size: 12px;
    }
    
    /* Header Bar styling */
    QFrame#header_bar {
        background-color: #ffffff;
        border-bottom: 1px solid #cfd5e0;
    }
    
    /* Title and Subtitle */
    QLabel#header_title {
        font-size: 20px;
        font-weight: bold;
        color: #00838f;
        background: transparent;
    }
    QLabel#header_logo {
        font-size: 22px;
        color: #00838f;
        background: transparent;
    }
    QLabel#header_subtitle {
        font-size: 11px;
        color: #5c687a;
        background: transparent;
    }
    
    /* Tabs navigation styling */
    QTabWidget::pane {
        border-top: 1px solid #cfd5e0;
        background-color: #eef1f6;
    }
    QTabBar::tab {
        background-color: #ffffff;
        color: #5c687a;
        border: 1px solid #cfd5e0;
        border-bottom-color: transparent;
        border-top-left-radius: 5px;
        border-top-right-radius: 5px;
        padding: 10px 18px;
        min-width: 120px;
        font-weight: bold;
    }
    QTabBar::tab:selected {
        background-color: #eef1f6;
        color: #00838f;
        border-bottom: 2px solid #00838f;
    }
    QTabBar::tab:hover {
        background-color: #f6f8fb;
        color: #1e2530;
    }
    
    /* Cards Layout */
    QFrame#card {
        background-color: #ffffff;
        border: 1px solid #cfd5e0;
        border-radius: 8px;
    }
    QFrame#stat_card {
        background-color: #f7f9fc;
        border: 1px solid #e2e7f0;
        border-radius: 6px;
    }
    
    /* Section Headers */
    QLabel#section_header {
        font-size: 14px;
        font-weight: bold;
        color: #00838f;
        background: transparent;
    }
    QFrame#section_line {
        background-color: #cfd5e0;
        max-height: 1px;
        border: none;
    }
    
    /* Labels styling */
    QLabel {
        background: transparent;
        color: #1e2530;
    }
    QLabel#dim_lbl {
        color: #5c687a;
    }
    QLabel#cyan_lbl {
        color: #00838f;
        font-weight: bold;
    }
    
    /* Buttons */
    QPushButton {
        background-color: #ffffff;
        border: 1px solid #cfd5e0;
        border-radius: 5px;
        padding: 8px 16px;
        color: #1e2530;
        font-weight: bold;
    }
    QPushButton:hover {
        background-color: #f6f8fb;
        border-color: #b0b9c9;
    }
    QPushButton:pressed {
        background-color: #e6eef8;
    }
    QPushButton#start_btn {
        background-color: #0097a7;
        color: #ffffff;
        border: none;
    }
    QPushButton#start_btn:hover {
        background-color: #00838f;
    }
    QPushButton#stop_btn {
        background-color: #78909c;
        color: #ffffff;
        border: none;
    }
    QPushButton#stop_btn:hover {
        background-color: #607d8b;
    }
    QPushButton#theme_toggle_btn {
        background-color: transparent;
        border: 1px solid #cfd5e0;
        color: #5c687a;
    }
    QPushButton#theme_toggle_btn:hover {
        background-color: #ffffff;
        color: #1e2530;
    }
    
    /* Sliders */
    QSlider::groove:horizontal {
        height: 6px;
        background: #e2e7f0;
        border-radius: 3px;
    }
    QSlider::handle:horizontal {
        background: #00838f;
        border: 1px solid #0097a7;
        width: 14px;
        height: 14px;
        margin: -4px 0;
        border-radius: 7px;
    }
    QSlider::handle:horizontal:hover {
        background: #00acc1;
    }
    
    /* Inputs */
    QSpinBox, QDoubleSpinBox, QComboBox {
        background-color: #ffffff;
        border: 1px solid #cfd5e0;
        border-radius: 4px;
        padding: 5px 8px;
        color: #1e2530;
    }
    QComboBox::drop-down {
        border: none;
    }
    
    /* Checkboxes */
    QCheckBox {
        spacing: 8px;
    }
    QCheckBox::indicator {
        width: 16px;
        height: 16px;
        border: 1px solid #cfd5e0;
        border-radius: 3px;
        background: #ffffff;
    }
    QCheckBox::indicator:checked {
        background: #00838f;
        border-color: #0097a7;
    }
    
    /* Progress Bars */
    QProgressBar {
        border: 1px solid #cfd5e0;
        border-radius: 5px;
        text-align: center;
        background-color: #f7f9fc;
        color: #1e2530;
    }
    QProgressBar::chunk {
        background-color: #00838f;
        border-radius: 4px;
    }
    
    /* Tables */
    QTableWidget {
        background-color: #ffffff;
        border: 1px solid #cfd5e0;
        gridline-color: #e2e7f0;
        color: #1e2530;
    }
    QHeaderView::section {
        background-color: #ffffff;
        color: #5c687a;
        padding: 8px;
        border: 1px solid #cfd5e0;
        font-weight: bold;
    }
    QTableWidget::item {
        padding: 6px;
        background-color: #ffffff;
        color: #1e2530;
    }
    QTableWidget::item:selected {
        background-color: #e0f7fa;
        color: #006064;
    }
    
    /* Scrollbars */
    QScrollBar:vertical {
        background: #eef1f6;
        width: 8px;
        border-radius: 4px;
    }
    QScrollBar::handle:vertical {
        background: #cfd5e0;
        border-radius: 4px;
    }
    """

    @staticmethod
    def apply_theme(app, is_dark: bool):
        ThemeManager._is_dark = is_dark
        if is_dark:
            app.setStyleSheet(ThemeManager.DARK_THEME)
        else:
            app.setStyleSheet(ThemeManager.LIGHT_THEME)

    @staticmethod
    def is_dark_mode() -> bool:
        return ThemeManager._is_dark
