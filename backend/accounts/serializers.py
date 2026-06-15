from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from .models import CustomUser


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    confirm_password = serializers.CharField(write_only=True)

    class Meta:
        model  = CustomUser
        fields = ('username', 'email', 'password', 'confirm_password', 'role')
        extra_kwargs = {
            'role': {'required': False},
        }

    def validate(self, attrs):
        if attrs['password'] != attrs.pop('confirm_password'):
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        # Only allow USER or DOCTOR roles via registration
        role = attrs.get('role', 'USER')
        if role not in ('USER', 'DOCTOR'):
            attrs['role'] = 'USER'
        return attrs

    def create(self, validated_data):
        import secrets
        user = CustomUser.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password'],
            role=validated_data.get('role', 'USER'),
            is_verified=False,
            email_verification_token=secrets.token_urlsafe(32),
        )
        return user


class UserProfileSerializer(serializers.ModelSerializer):
    prediction_count = serializers.ReadOnlyField()

    class Meta:
        model  = CustomUser
        fields = (
            'id', 'username', 'email', 'role',
            'is_verified', 'is_blocked', 'profile_picture',
            'date_joined', 'prediction_count',
        )
        read_only_fields = ('id', 'role', 'is_verified', 'is_blocked', 'date_joined')


class UserListSerializer(serializers.ModelSerializer):
    """Used by admin to list all users."""
    prediction_count = serializers.ReadOnlyField()

    class Meta:
        model  = CustomUser
        fields = (
            'id', 'username', 'email', 'role',
            'is_verified', 'is_blocked', 'date_joined', 'prediction_count',
        )


class LoginResponseSerializer(serializers.Serializer):
    """Shape returned after successful login."""
    access  = serializers.CharField()
    refresh = serializers.CharField()
    user    = UserProfileSerializer()
