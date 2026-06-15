from PyQt6.QtWidgets import (QWidget, QVBoxLayout, QHBoxLayout, QLabel,
                              QTableWidget, QTableWidgetItem, QHeaderView,
                              QPushButton, QFileDialog, QMessageBox, QFrame)
from PyQt6.QtCore import Qt
import pyqtgraph as pg
import csv
from gui.theme_manager import ThemeManager


class HistoryPage(QWidget):
    def __init__(self, db_manager):
        super().__init__()
        self.db_manager = db_manager
        self._init_ui()

    def _init_ui(self):
        layout = QVBoxLayout(self)
        layout.setContentsMargins(24, 20, 24, 20)
        layout.setSpacing(14)

        # ── Page header ───────────────────────────────────────────────────
        header_row = QHBoxLayout()
        title = QLabel("Session Summary  &  Trends")
        title.setObjectName("section_header")
        title.setStyleSheet("font-size: 18px; font-weight: bold;")
        header_row.addWidget(title)
        header_row.addStretch()

        self.export_btn = QPushButton("📤  Export CSV")
        self.export_btn.setObjectName("stop_btn")
        self.export_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.export_btn.setMinimumWidth(130)
        self.export_btn.clicked.connect(self._export_csv)
        header_row.addWidget(self.export_btn)
        layout.addLayout(header_row)

        # Divider
        line = QFrame()
        line.setFrameShape(QFrame.Shape.HLine)
        line.setObjectName("section_line")
        layout.addWidget(line)

        # ── Trend chart ───────────────────────────────────────────────────
        chart_card = QFrame()
        chart_card.setObjectName("card")
        chart_ly = QVBoxLayout(chart_card)
        chart_ly.setContentsMargins(14, 12, 14, 12)
        chart_ly.setSpacing(6)

        chart_title = QLabel("Average Blink Rate — Last 20 Sessions")
        chart_title.setObjectName("dim_lbl")
        chart_title.setStyleSheet("font-size: 12px; font-weight: bold;")
        chart_ly.addWidget(chart_title)

        self.graph = pg.PlotWidget()
        self.graph.setBackground("transparent")
        self.graph.setMinimumHeight(160)
        self.graph.setMaximumHeight(200)
        self.graph.showGrid(x=True, y=True, alpha=0.08)
        self.graph.getAxis("left").setLabel("blinks / min")
        self.graph.setMouseEnabled(x=False, y=False)
        self.graph.setMenuEnabled(False)
        chart_ly.addWidget(self.graph)

        layout.addWidget(chart_card)

        # ── Sessions table ────────────────────────────────────────────────
        table_card = QFrame()
        table_card.setObjectName("card")
        table_ly = QVBoxLayout(table_card)
        table_ly.setContentsMargins(14, 12, 14, 12)
        table_ly.setSpacing(8)

        table_title = QLabel("Recent Session Logs")
        table_title.setObjectName("dim_lbl")
        table_title.setStyleSheet("font-size: 12px; font-weight: bold;")
        table_ly.addWidget(table_title)

        self.table = QTableWidget()
        self.table.setColumnCount(5)
        self.table.setHorizontalHeaderLabels(
            ["Date / Time", "Duration (min)", "Avg Blink Rate", "Alerts", "Health Score"]
        )
        self.table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        self.table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        self.table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
        self.table.setAlternatingRowColors(True)
        self.table.verticalHeader().setVisible(False)
        self.table.setShowGrid(True)
        table_ly.addWidget(self.table)

        layout.addWidget(table_card, stretch=1)

    def refresh_data(self):
        is_dark = ThemeManager.is_dark_mode()
        text_color = "#8a8f98" if is_dark else "#5c687a"
        pen_color = "#1a1d2e" if is_dark else "#cfd5e0"

        # Update axes dynamically
        self.graph.getAxis("left").setPen(pg.mkPen(color=pen_color, width=1))
        self.graph.getAxis("bottom").setPen(pg.mkPen(color=pen_color, width=1))
        self.graph.getAxis("left").setTextPen(pg.mkPen(color=text_color))
        self.graph.getAxis("bottom").setTextPen(pg.mkPen(color=text_color))

        # ── Refresh table ─────────────────────────────────────────────────
        sessions = self.db_manager.get_recent_sessions(50)
        self.table.setRowCount(len(sessions))
        for row, s in enumerate(sessions):
            self.table.setItem(row, 0, QTableWidgetItem(str(s.start_time)))
            self.table.setItem(row, 1, QTableWidgetItem(f"{s.duration_minutes:.1f}"))
            self.table.setItem(row, 2, QTableWidgetItem(f"{s.avg_blink_rate:.1f}"))
            self.table.setItem(row, 3, QTableWidgetItem(str(s.alerts_triggered)))
            self.table.setItem(row, 4, QTableWidgetItem(f"{s.health_score:.1f}"))

        # ── Refresh trend chart ───────────────────────────────────────────
        self.graph.clear()
        graph_sessions = list(reversed(self.db_manager.get_recent_sessions(20)))
        if not graph_sessions:
            return

        rates = [s.avg_blink_rate for s in graph_sessions]
        xs = list(range(1, len(rates) + 1))

        accent_color = "#00e5ff" if is_dark else "#00838f"
        symbol_brush = "#ff9800" if is_dark else "#e65100"
        ref_color = "#00c853" if is_dark else "#00796b"

        self.graph.plot(
            xs, rates,
            pen=pg.mkPen(color=accent_color, width=2),
            symbol="o",
            symbolSize=7,
            symbolBrush=symbol_brush,
            symbolPen=pg.mkPen(color=accent_color, width=1),
        )
        # Normal range reference line
        self.graph.addLine(
            y=15,
            pen=pg.mkPen(color=ref_color, width=1, style=Qt.PenStyle.DashLine),
        )
        self.graph.setYRange(0, max(max(rates) + 3, 25), padding=0)

    def _export_csv(self):
        sessions = self.db_manager.get_recent_sessions(200)
        if not sessions:
            QMessageBox.information(self, "Export", "No session data to export.")
            return
        path, _ = QFileDialog.getSaveFileName(
            self, "Export Sessions", "", "CSV Files (*.csv)"
        )
        if not path:
            return
        try:
            with open(path, "w", newline="", encoding="utf-8") as f:
                w = csv.writer(f)
                w.writerow(["Date/Time", "Duration (min)",
                             "Avg Blink Rate", "Alerts", "Health Score"])
                for s in sessions:
                    w.writerow([s.start_time, f"{s.duration_minutes:.1f}",
                                 f"{s.avg_blink_rate:.1f}",
                                 s.alerts_triggered, f"{s.health_score:.1f}"])
            QMessageBox.information(self, "Export", f"✔  Exported to:\n{path}")
        except Exception as e:
            QMessageBox.critical(self, "Export Error", str(e))
