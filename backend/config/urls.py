from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),

    # Auth & Users
    path('api/auth/',        include('accounts.urls')),

    # Predictions
    path('api/predictions/', include('predictions.urls')),

    # Reports
    path('api/reports/', include('predictions.urls')),

    # Admin analytics
    path('api/admin/',       include('analytics.urls')),
]

# Serve media files in development
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
