from django.urls import path
from .views import PredictView, PredictionHistoryView, PredictionDetailView, DownloadReportView

urlpatterns = [
    path('predict/',          PredictView.as_view(),           name='predict'),
    path('history/',          PredictionHistoryView.as_view(), name='prediction-history'),
    path('<uuid:pk>/',        PredictionDetailView.as_view(),  name='prediction-detail'),
]

# Report download has its own prefix — registered under /api/reports/ in root urls
# but we expose it here too for convenience
report_urls = [
    path('<uuid:pk>/pdf/',    DownloadReportView.as_view(),    name='download-report'),
]
