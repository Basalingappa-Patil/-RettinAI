from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import CustomUser, ActivityLog


@admin.register(CustomUser)
class CustomUserAdmin(UserAdmin):
    list_display  = ('email', 'username', 'role', 'is_verified', 'is_blocked', 'date_joined')
    list_filter   = ('role', 'is_verified', 'is_blocked')
    search_fields = ('email', 'username')
    ordering      = ('-date_joined',)

    fieldsets = UserAdmin.fieldsets + (
        ('RetinaScan Fields', {
            'fields': ('role', 'is_verified', 'is_blocked', 'profile_picture'),
        }),
    )


@admin.register(ActivityLog)
class ActivityLogAdmin(admin.ModelAdmin):
    list_display  = ('user', 'action', 'ip_address', 'created_at')
    list_filter   = ('action',)
    search_fields = ('user__email', 'action')
    readonly_fields = ('created_at',)
