from PyQt6.QtWidgets import QWidget, QVBoxLayout, QLabel
import pyqtgraph as pg

class AnalyticsPage(QWidget):
    def __init__(self, db_manager):
        super().__init__()
        self.db_manager = db_manager
        self._init_ui()
        
    def _init_ui(self):
        layout = QVBoxLayout(self)
        layout.setContentsMargins(20, 20, 20, 20)
        
        header = QLabel("Analytics & Trends")
        header.setStyleSheet("font-size: 24px; font-weight: bold;")
        layout.addWidget(header)
        
        self.graph_widget = pg.PlotWidget()
        self.graph_widget.setBackground("transparent")
        self.graph_widget.setTitle("Average Blink Rate (Last 20 Sessions)")
        self.graph_widget.setLabel("left", "Blinks per Min")
        self.graph_widget.setLabel("bottom", "Session (Newest -> Oldest)")
        layout.addWidget(self.graph_widget)
        
    def refresh_data(self):
        sessions = self.db_manager.get_recent_sessions(20)
        if not sessions:
            self.graph_widget.clear()
            return
            
        rates = [s.avg_blink_rate for s in sessions]
        x = list(range(1, len(rates) + 1))
        
        self.graph_widget.clear()
        self.graph_widget.plot(x, rates, pen=pg.mkPen(color=(137, 180, 250), width=3), symbol='o')
