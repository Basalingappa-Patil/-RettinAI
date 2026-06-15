import io
import os
from django.core.files.base import ContentFile
from django.http import FileResponse, HttpResponse
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.pagination import PageNumberPagination

from .models import Prediction
from .serializers import PredictionSerializer
from . import ml_predictor
from accounts.views import log_activity


ALLOWED_TYPES = {'image/jpeg', 'image/jpg', 'image/png'}
MAX_FILE_SIZE = 10 * 1024 * 1024   # 10 MB


class PredictView(APIView):
    """
    POST /api/predictions/predict/
    Accepts multipart/form-data with field 'image'.
    Returns prediction result + saves to DB.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        image_file = request.FILES.get('image')
        if not image_file:
            return Response({'error': 'No image file provided.'}, status=status.HTTP_400_BAD_REQUEST)

        # Validate file type
        if image_file.content_type not in ALLOWED_TYPES:
            return Response({'error': 'Invalid file type. Use JPG or PNG.'}, status=status.HTTP_400_BAD_REQUEST)

        # Validate file size
        if image_file.size > MAX_FILE_SIZE:
            return Response({'error': 'File too large. Maximum size is 10 MB.'}, status=status.HTTP_400_BAD_REQUEST)

        # Run ML inference
        try:
            result = ml_predictor.predict(image_file)
        except Exception as e:
            return Response({'error': f'Prediction failed: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Generate Grad-CAM
        gradcam_data = None
        try:
            class_idx = ml_predictor.CLASS_NAMES.index(result['prediction'])
            gradcam_data = ml_predictor.generate_gradcam(image_file, class_idx)
        except Exception:
            pass

        # Save to DB
        image_file.seek(0)
        prediction = Prediction.objects.create(
            user=request.user,
            image=image_file,
            original_filename=image_file.name,
            predicted_class=result['prediction'],
            confidence=float(result['probabilities'][result['prediction']]),
            probabilities=result['probabilities'],
        )

        # Save Grad-CAM image if generated
        if gradcam_data:
            prediction.gradcam_image.save(
                f'gradcam_{prediction.id}.png',
                ContentFile(gradcam_data),
                save=True,
            )

        log_activity(request.user, f'Prediction — {result["prediction"]}', request,
                     {'prediction_id': str(prediction.id), 'confidence': result['confidence']})

        # Build response
        base_url = request.build_absolute_uri('/')
        response_data = {
            'id':            str(prediction.id),
            'prediction':    result['prediction'],
            'confidence':    result['confidence'],
            'probabilities': result['probabilities'],
            'mock':          result.get('mock', False),
            'gradcam_url':   request.build_absolute_uri(prediction.gradcam_image.url) if prediction.gradcam_image else None,
            'created_at':    prediction.created_at.isoformat(),
        }
        return Response(response_data, status=status.HTTP_201_CREATED)


class PredictionHistoryView(APIView):
    """GET /api/predictions/history/ — paginated list for current user."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Prediction.objects.filter(user=request.user)

        # Filter by class
        cls_filter = request.query_params.get('predicted_class')
        if cls_filter:
            qs = qs.filter(predicted_class=cls_filter.upper())

        # Search by date (naive — partial string match on created_at)
        search = request.query_params.get('search')
        if search:
            qs = qs.filter(original_filename__icontains=search)

        paginator = PageNumberPagination()
        paginator.page_size = int(request.query_params.get('page_size', 10))
        page = paginator.paginate_queryset(qs, request)
        serializer = PredictionSerializer(page, many=True, context={'request': request})
        return paginator.get_paginated_response(serializer.data)


class PredictionDetailView(APIView):
    """GET /api/predictions/<id>/ — single prediction (owner only)."""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            pred = Prediction.objects.get(pk=pk, user=request.user)
        except Prediction.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(PredictionSerializer(pred, context={'request': request}).data)


class DownloadReportView(APIView):
    """GET /api/reports/<id>/pdf/ — generate and return PDF report."""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            pred = Prediction.objects.get(pk=pk, user=request.user)
        except Prediction.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        # If PDF already exists, serve it
        if pred.report_pdf:
            return FileResponse(pred.report_pdf.open('rb'), content_type='application/pdf',
                                as_attachment=True, filename=f'RetinaScan_Report_{pk}.pdf')

        # Generate PDF with ReportLab
        try:
            pdf_bytes = _generate_pdf(pred, request)
        except Exception as e:
            return Response({'error': f'PDF generation failed: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Save for future requests
        pred.report_pdf.save(f'report_{pred.id}.pdf', ContentFile(pdf_bytes), save=True)

        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="RetinaScan_Report_{pk}.pdf"'
        return response


def _generate_pdf(pred: Prediction, request) -> bytes:
    """Generate a styled PDF medical report for a prediction."""
    from reportlab.lib.pagesizes import A4
    from reportlab.lib import colors
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import cm
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
    from reportlab.lib.enums import TA_CENTER, TA_LEFT

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4,
                            topMargin=2*cm, bottomMargin=2*cm,
                            leftMargin=2*cm, rightMargin=2*cm)

    styles = getSampleStyleSheet()
    title_style   = ParagraphStyle('Title',   parent=styles['Title'],   fontSize=22, textColor=colors.HexColor('#0f4c75'), spaceAfter=6)
    heading_style = ParagraphStyle('Heading', parent=styles['Heading2'], fontSize=13, textColor=colors.HexColor('#1b6ca8'), spaceBefore=12)
    body_style    = ParagraphStyle('Body',    parent=styles['Normal'],  fontSize=10, leading=14)
    label_style   = ParagraphStyle('Label',   parent=styles['Normal'],  fontSize=9,  textColor=colors.grey)

    DISEASE_DESC = {
        'CNV':    'Choroidal Neovascularization — Abnormal blood vessel growth beneath the retina. Immediate ophthalmological review recommended.',
        'DME':    'Diabetic Macular Edema — Fluid accumulation in the macular region due to diabetic retinopathy. Monitor HbA1c and consult a retinal specialist.',
        'DRUSEN': 'Drusen deposits detected — Early indicator of Age-Related Macular Degeneration (AMD). Schedule regular follow-up eye examinations.',
        'NORMAL': 'No pathological changes detected in the retinal OCT scan. Continue routine annual eye examinations.',
    }

    story = []
    story.append(Paragraph('RetinaScan AI', title_style))
    story.append(Paragraph('Medical Diagnostic Report', ParagraphStyle('Sub', parent=styles['Normal'], fontSize=12, textColor=colors.grey, spaceAfter=4)))
    story.append(HRFlowable(width='100%', thickness=1, color=colors.HexColor('#0f4c75')))
    story.append(Spacer(1, 0.3*cm))

    # Patient info table
    story.append(Paragraph('Patient Information', heading_style))
    patient_data = [
        ['Patient Name', pred.user.username,           'Report Date', pred.created_at.strftime('%B %d, %Y')],
        ['Email',        pred.user.email,              'Report ID',   str(pred.id)[:8].upper()],
        ['Role',         pred.user.role,               'Scan File',   pred.original_filename or 'N/A'],
    ]
    t = Table(patient_data, colWidths=[3.5*cm, 6*cm, 3*cm, 5*cm])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (0,-1), colors.HexColor('#eaf4fb')),
        ('BACKGROUND', (2,0), (2,-1), colors.HexColor('#eaf4fb')),
        ('FONTSIZE',   (0,0), (-1,-1), 9),
        ('GRID',       (0,0), (-1,-1), 0.5, colors.HexColor('#ccddee')),
        ('PADDING',    (0,0), (-1,-1), 5),
    ]))
    story.append(t)

    # Diagnosis result
    story.append(Paragraph('AI Diagnostic Result', heading_style))
    diag_color = {'CNV': '#dc2626', 'DME': '#d97706', 'DRUSEN': '#7c3aed', 'NORMAL': '#16a34a'}.get(pred.predicted_class, '#0f4c75')
    confidence_pct = f'{pred.confidence * 100:.1f}%'
    diag_data = [['Predicted Condition', 'Confidence Score', 'Model', 'Accuracy']]
    diag_data.append([pred.predicted_class, confidence_pct, 'VGG16 Transfer Learning', '~95.5%'])
    dt = Table(diag_data, colWidths=[5*cm, 4*cm, 5.5*cm, 3*cm])
    dt.setStyle(TableStyle([
        ('BACKGROUND',  (0,0), (-1,0),  colors.HexColor('#0f4c75')),
        ('TEXTCOLOR',   (0,0), (-1,0),  colors.white),
        ('FONTSIZE',    (0,0), (-1,-1), 10),
        ('FONTNAME',    (0,0), (-1,0),  'Helvetica-Bold'),
        ('FONTNAME',    (0,1), (0,1),   'Helvetica-Bold'),
        ('TEXTCOLOR',   (0,1), (0,1),   colors.HexColor(diag_color)),
        ('GRID',        (0,0), (-1,-1), 0.5, colors.HexColor('#ccddee')),
        ('ALIGN',       (0,0), (-1,-1), 'CENTER'),
        ('PADDING',     (0,0), (-1,-1), 8),
    ]))
    story.append(dt)

    # Probability distribution
    story.append(Paragraph('Class Probabilities', heading_style))
    prob_headers = [['Class', 'Probability', 'Bar']]
    for cls, prob in pred.probabilities.items():
        pct = prob * 100
        bar = '█' * int(pct / 5) + '░' * (20 - int(pct / 5))
        prob_headers.append([cls, f'{pct:.2f}%', bar])
    pt = Table(prob_headers, colWidths=[3*cm, 3*cm, 11.5*cm])
    pt.setStyle(TableStyle([
        ('BACKGROUND',  (0,0), (-1,0),  colors.HexColor('#1b6ca8')),
        ('TEXTCOLOR',   (0,0), (-1,0),  colors.white),
        ('FONTSIZE',    (0,0), (-1,-1), 9),
        ('FONTNAME',    (0,0), (-1,0),  'Helvetica-Bold'),
        ('GRID',        (0,0), (-1,-1), 0.3, colors.lightgrey),
        ('PADDING',     (0,0), (-1,-1), 6),
        ('FONTNAME',    (1,1), (1,-1),  'Helvetica-Bold'),
    ]))
    story.append(pt)

    # Clinical recommendation
    story.append(Paragraph('Clinical Recommendation', heading_style))
    story.append(Paragraph(DISEASE_DESC.get(pred.predicted_class, ''), body_style))
    story.append(Spacer(1, 0.5*cm))
    story.append(Paragraph('⚠ DISCLAIMER: This AI-generated report is for clinical decision support only. It is not a substitute for professional medical diagnosis. Always consult a qualified ophthalmologist.', label_style))
    story.append(Spacer(1, 0.3*cm))
    story.append(HRFlowable(width='100%', thickness=0.5, color=colors.grey))
    story.append(Paragraph(f'Generated by RetinaScan AI Platform · {pred.created_at.strftime("%Y-%m-%d %H:%M UTC")}', label_style))

    doc.build(story)
    return buf.getvalue()
