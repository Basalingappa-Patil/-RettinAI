import uuid
from django.contrib.auth.models import AbstractUser
from django.db import models


class CustomUser(AbstractUser):
    class Role(models.TextChoices):
        USER   = 'USER',   'User'
        DOCTOR = 'DOCTOR', 'Doctor'
        ADMIN  = 'ADMIN',  'Admin'

    id              = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email           = models.EmailField(unique=True)
    role            = models.CharField(max_length=10, choices=Role.choices, default=Role.USER)
    is_verified     = models.BooleanField(default=False)
    is_blocked      = models.BooleanField(default=False)
    profile_picture = models.ImageField(upload_to='profiles/', blank=True, null=True)

    # Verification tokens
    email_verification_token = models.CharField(max_length=64, blank=True, null=True)
    password_reset_token     = models.CharField(max_length=64, blank=True, null=True)
    password_reset_expires   = models.DateTimeField(blank=True, null=True)

    USERNAME_FIELD  = 'email'
    REQUIRED_FIELDS = ['username']

    class Meta:
        db_table = 'users'
        ordering = ['-date_joined']

    def __str__(self):
        return f'{self.email} ({self.role})'

    @property
    def prediction_count(self):
        return self.prediction_set.count()


class ActivityLog(models.Model):
    id         = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user       = models.ForeignKey(CustomUser, on_delete=models.SET_NULL, null=True, blank=True)
    action     = models.CharField(max_length=255)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    metadata   = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'activity_logs'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.user} — {self.action}'
