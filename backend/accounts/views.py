import secrets
from datetime import timedelta

from django.utils import timezone
from django.core.mail import send_mail
from django.conf import settings

from rest_framework import status, generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated

from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from .models import CustomUser, ActivityLog
from .serializers import RegisterSerializer, UserProfileSerializer


# ─── Helpers ──────────────────────────────────────────────────────

def get_client_ip(request):
    x_fwd = request.META.get('HTTP_X_FORWARDED_FOR')
    return x_fwd.split(',')[0] if x_fwd else request.META.get('REMOTE_ADDR')


def log_activity(user, action, request=None, metadata=None):
    ActivityLog.objects.create(
        user=user,
        action=action,
        ip_address=get_client_ip(request) if request else None,
        metadata=metadata or {},
    )


def get_tokens(user):
    refresh = RefreshToken.for_user(user)
    return str(refresh.access_token), str(refresh)


# ─── Register ─────────────────────────────────────────────────────

class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        user = serializer.save()

        # Send verification email (fails silently if SMTP not configured)
        try:
            verify_url = f"{settings.FRONTEND_URL}/verify-email?token={user.email_verification_token}"
            send_mail(
                subject='Verify your RetinaScan AI account',
                message=f'Hi {user.username},\n\nClick the link below to verify your email:\n{verify_url}\n\nRetinaScan AI Team',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=True,
            )
        except Exception:
            pass

        log_activity(user, 'Registered', request)
        return Response({'detail': 'Registration successful. Check your email to verify your account.'}, status=status.HTTP_201_CREATED)


# ─── Login ────────────────────────────────────────────────────────

class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email    = request.data.get('email', '').strip().lower()
        password = request.data.get('password', '')

        if not email or not password:
            return Response({'detail': 'Email and password are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = CustomUser.objects.get(email=email)
        except CustomUser.DoesNotExist:
            return Response({'detail': 'Invalid credentials.'}, status=status.HTTP_401_UNAUTHORIZED)

        if not user.check_password(password):
            return Response({'detail': 'Invalid credentials.'}, status=status.HTTP_401_UNAUTHORIZED)

        if user.is_blocked:
            return Response({'detail': 'Your account has been blocked. Contact support.'}, status=status.HTTP_403_FORBIDDEN)

        access, refresh = get_tokens(user)
        log_activity(user, 'Login', request)

        return Response({
            'access':  access,
            'refresh': refresh,
            'user':    UserProfileSerializer(user).data,
        }, status=status.HTTP_200_OK)


# ─── Email Verification ────────────────────────────────────────────

class VerifyEmailView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token = request.data.get('token')
        if not token:
            return Response({'detail': 'Token is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = CustomUser.objects.get(email_verification_token=token)
        except CustomUser.DoesNotExist:
            return Response({'detail': 'Invalid or expired verification token.'}, status=status.HTTP_400_BAD_REQUEST)

        user.is_verified = True
        user.email_verification_token = None
        user.save()
        log_activity(user, 'Email Verified', request)
        return Response({'detail': 'Email verified successfully. You can now log in.'})


# ─── Forgot Password ──────────────────────────────────────────────

class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip().lower()
        try:
            user = CustomUser.objects.get(email=email)
        except CustomUser.DoesNotExist:
            # Don't reveal whether the email exists
            return Response({'detail': 'If this email is registered, a reset link has been sent.'})

        token = secrets.token_urlsafe(32)
        user.password_reset_token   = token
        user.password_reset_expires = timezone.now() + timedelta(hours=1)
        user.save()

        reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token}"
        try:
            send_mail(
                subject='Reset your RetinaScan AI password',
                message=f'Hi {user.username},\n\nClick the link to reset your password:\n{reset_url}\n\nThis link expires in 1 hour.\n\nRetinaScan AI Team',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=True,
            )
        except Exception:
            pass

        return Response({'detail': 'If this email is registered, a reset link has been sent.'})


# ─── Reset Password ───────────────────────────────────────────────

class ResetPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token    = request.data.get('token')
        password = request.data.get('password')

        if not token or not password:
            return Response({'detail': 'Token and new password are required.'}, status=status.HTTP_400_BAD_REQUEST)

        if len(password) < 8:
            return Response({'detail': 'Password must be at least 8 characters.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = CustomUser.objects.get(password_reset_token=token)
        except CustomUser.DoesNotExist:
            return Response({'detail': 'Invalid or expired reset token.'}, status=status.HTTP_400_BAD_REQUEST)

        if user.password_reset_expires and timezone.now() > user.password_reset_expires:
            return Response({'detail': 'Reset token has expired.'}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(password)
        user.password_reset_token   = None
        user.password_reset_expires = None
        user.save()
        log_activity(user, 'Password Reset', request)
        return Response({'detail': 'Password reset successful. You can now log in.'})


# ─── Profile ──────────────────────────────────────────────────────

class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserProfileSerializer(request.user).data)

    def patch(self, request):
        user = request.user
        data = request.data

        # Handle password change
        old_pw = data.get('old_password')
        new_pw = data.get('new_password')
        if old_pw and new_pw:
            if not user.check_password(old_pw):
                return Response({'detail': 'Current password is incorrect.'}, status=status.HTTP_400_BAD_REQUEST)
            user.set_password(new_pw)
            user.save()
            log_activity(user, 'Password Changed', request)
            return Response({'detail': 'Password changed successfully.'})

        # Handle profile update
        serializer = UserProfileSerializer(user, data=data, partial=True)
        if serializer.is_valid():
            serializer.save()
            log_activity(user, 'Profile Updated', request)
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ─── Token Refresh (re-export) ────────────────────────────────────
CustomTokenRefreshView = TokenRefreshView
