import uuid
from django.db import models
from django.conf import settings


class Prediction(models.Model):
    id               = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user             = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    image            = models.ImageField(upload_to='scans/%Y/%m/%d/')
    original_filename = models.CharField(max_length=255, blank=True)
    predicted_class  = models.CharField(max_length=10)   # CNV | DME | DRUSEN | NORMAL
    confidence       = models.FloatField()
    probabilities    = models.JSONField()
    gradcam_image    = models.ImageField(upload_to='gradcam/%Y/%m/%d/', blank=True, null=True)
    report_pdf       = models.FileField(upload_to='reports/%Y/%m/%d/', blank=True, null=True)
    created_at       = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'predictions'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.user.email} — {self.predicted_class} ({self.confidence:.2%})'

    @property
    def user_username(self):
        return self.user.username

    @property
    def user_email(self):
        return self.user.email

    @property
    def gradcam_url(self):
        if self.gradcam_image:
            return self.gradcam_image.url
        return None
