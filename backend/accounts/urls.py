from django.urls import path
from .views import (
    RegisterView,
    LoginView,
    VerifyEmailView,
    ForgotPasswordView,
    ResetPasswordView,
    ProfileView,
    CustomTokenRefreshView,
)

urlpatterns = [
    path('register/',         RegisterView.as_view(),       name='auth-register'),
    path('login/',            LoginView.as_view(),           name='auth-login'),
    path('token/refresh/',    CustomTokenRefreshView.as_view(), name='token-refresh'),
    path('verify-email/',     VerifyEmailView.as_view(),    name='verify-email'),
    path('forgot-password/',  ForgotPasswordView.as_view(), name='forgot-password'),
    path('reset-password/',   ResetPasswordView.as_view(),  name='reset-password'),
    path('profile/',          ProfileView.as_view(),        name='profile'),
]
