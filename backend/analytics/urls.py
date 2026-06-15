from django.urls import path
from .views import (
    AnalyticsView,
    AdminUsersView,
    AdminUserBlockView,
    AdminUserDeleteView,
    AdminPredictionsView,
    AdminExportView,
)

urlpatterns = [
    path('analytics/',              AnalyticsView.as_view(),         name='admin-analytics'),
    path('users/',                  AdminUsersView.as_view(),         name='admin-users'),
    path('users/<uuid:pk>/block/',  AdminUserBlockView.as_view(),     name='admin-block-user'),
    path('users/<uuid:pk>/',        AdminUserDeleteView.as_view(),    name='admin-delete-user'),
    path('predictions/',            AdminPredictionsView.as_view(),   name='admin-predictions'),
    path('export/',                 AdminExportView.as_view(),        name='admin-export'),
]
