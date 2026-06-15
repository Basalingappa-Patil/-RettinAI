from rest_framework import serializers
from .models import Prediction


class PredictionSerializer(serializers.ModelSerializer):
    gradcam_url  = serializers.ReadOnlyField()
    user_username = serializers.ReadOnlyField()
    user_email    = serializers.ReadOnlyField()

    class Meta:
        model  = Prediction
        fields = (
            'id', 'user', 'user_username', 'user_email',
            'image', 'original_filename',
            'predicted_class', 'confidence', 'probabilities',
            'gradcam_url', 'report_pdf',
            'created_at',
        )
        read_only_fields = ('id', 'user', 'created_at', 'gradcam_url')
