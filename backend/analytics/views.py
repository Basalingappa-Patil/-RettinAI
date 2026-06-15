from django.utils import timezone
from django.db.models import Count
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, BasePermission
from rest_framework import status
import csv
import io
from django.http import HttpResponse

from accounts.models import CustomUser, ActivityLog
from accounts.serializers import UserListSerializer
from predictions.models import Prediction
from predictions.serializers import PredictionSerializer


class IsAdminUser(BasePermission):
    """Only ADMIN role users can access these views."""
    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated and request.user.role == 'ADMIN'


# ─── Analytics Dashboard ──────────────────────────────────────────

class AnalyticsView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get(self, request):
        today = timezone.now().date()
        thirty_days_ago = timezone.now() - timezone.timedelta(days=30)

        # Aggregate counts
        total_users       = CustomUser.objects.exclude(role='ADMIN').count()
        total_predictions = Prediction.objects.count()
        today_predictions = Prediction.objects.filter(created_at__date=today).count()

        # Disease distribution
        disease_dist = dict(
            Prediction.objects
            .values('predicted_class')
            .annotate(count=Count('id'))
            .values_list('predicted_class', 'count')
        )

        # Daily prediction trend (last 30 days)
        from django.db.models.functions import TruncDate
        daily_qs = (
            Prediction.objects
            .filter(created_at__gte=thirty_days_ago)
            .annotate(date=TruncDate('created_at'))
            .values('date')
            .annotate(count=Count('id'))
            .order_by('date')
        )
        daily_predictions = [
            {'date': str(r['date']), 'count': r['count']}
            for r in daily_qs
        ]

        # Flagged cases (non-NORMAL predictions)
        flagged = Prediction.objects.exclude(predicted_class='NORMAL').count()

        # Recent activity (last 10 logs)
        recent_activity = []
        for log in ActivityLog.objects.select_related('user')[:10]:
            recent_activity.append({
                'user':   log.user.email if log.user else 'System',
                'action': log.action,
                'ip':     log.ip_address,
                'time':   log.created_at.strftime('%I:%M %p'),
                'created_at': log.created_at.isoformat(),
            })

        return Response({
            'total_users':        total_users,
            'total_predictions':  total_predictions,
            'today_predictions':  today_predictions,
            'flagged':            flagged,
            'disease_distribution': disease_dist,
            'daily_predictions':  daily_predictions,
            'recent_activity':    recent_activity,
        })


# ─── User Management ─────────────────────────────────────────────

class AdminUsersView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get(self, request):
        qs = CustomUser.objects.all()
        search = request.query_params.get('search')
        role   = request.query_params.get('role')
        if search:
            qs = qs.filter(email__icontains=search) | qs.filter(username__icontains=search)
        if role and role != 'ALL':
            qs = qs.filter(role=role)
        serializer = UserListSerializer(qs, many=True)
        return Response(serializer.data)


class AdminUserBlockView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def patch(self, request, pk):
        try:
            user = CustomUser.objects.get(pk=pk)
        except CustomUser.DoesNotExist:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        if user.role == 'ADMIN':
            return Response({'detail': 'Cannot block an admin account.'}, status=status.HTTP_403_FORBIDDEN)

        user.is_blocked = request.data.get('is_blocked', not user.is_blocked)
        user.save()
        action = 'blocked' if user.is_blocked else 'unblocked'
        return Response({'detail': f'User {action} successfully.', 'is_blocked': user.is_blocked})


class AdminUserDeleteView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def delete(self, request, pk):
        try:
            user = CustomUser.objects.get(pk=pk)
        except CustomUser.DoesNotExist:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        if user.role == 'ADMIN':
            return Response({'detail': 'Cannot delete an admin account.'}, status=status.HTTP_403_FORBIDDEN)

        user.delete()
        return Response({'detail': 'User deleted.'}, status=status.HTTP_204_NO_CONTENT)


# ─── All Predictions ─────────────────────────────────────────────

class AdminPredictionsView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get(self, request):
        qs = Prediction.objects.select_related('user').all()
        cls_filter = request.query_params.get('predicted_class')
        search     = request.query_params.get('search')
        if cls_filter and cls_filter != 'ALL':
            qs = qs.filter(predicted_class=cls_filter.upper())
        if search:
            qs = qs.filter(user__email__icontains=search) | qs.filter(user__username__icontains=search)

        from rest_framework.pagination import PageNumberPagination
        paginator = PageNumberPagination()
        paginator.page_size = int(request.query_params.get('page_size', 15))
        page = paginator.paginate_queryset(qs, request)
        serializer = PredictionSerializer(page, many=True, context={'request': request})
        return paginator.get_paginated_response(serializer.data)


# ─── CSV Export ───────────────────────────────────────────────────

class AdminExportView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get(self, request):
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="retinaai_predictions.csv"'

        writer = csv.writer(response)
        writer.writerow(['ID', 'User', 'Email', 'Prediction', 'Confidence', 'CNV', 'DME', 'DRUSEN', 'NORMAL', 'Created At'])

        for p in Prediction.objects.select_related('user').all():
            probs = p.probabilities or {}
            writer.writerow([
                str(p.id), p.user.username, p.user.email,
                p.predicted_class, f'{p.confidence*100:.2f}%',
                probs.get('CNV', ''), probs.get('DME', ''),
                probs.get('DRUSEN', ''), probs.get('NORMAL', ''),
                p.created_at.strftime('%Y-%m-%d %H:%M'),
            ])

        return response
