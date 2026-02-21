from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from rest_framework.decorators import action
from django.http import HttpResponse
from io import BytesIO
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter

from apps.tenants.mixins import TenantMixin
from apps.appointments.models import Appointment
from apps.medical_records.models import Prescription, LabReport
from .portal_serializers import (
    PatientAppointmentSerializer, 
    PatientPrescriptionSerializer, 
    PatientLabReportSerializer
)

class IsPatientUser(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'PATIENT'

class PatientPortalViewSet(TenantMixin, viewsets.GenericViewSet):
    permission_classes = [IsPatientUser]

    def get_patient(self):
        try:
            return self.request.user.patient_profile
        except AttributeError:
            return None

    @action(detail=False, methods=['get'])
    def appointments(self, request):
        patient = self.get_patient()
        if not patient:
            return Response({"error": "No patient profile found for this user."}, status=404)
        
        appointments = Appointment.objects.filter(patient=patient).order_by('-start_time')
        serializer = PatientAppointmentSerializer(appointments, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def prescriptions(self, request):
        patient = self.get_patient()
        if not patient:
            return Response({"error": "No patient profile found for this user."}, status=404)
        
        prescriptions = Prescription.objects.filter(medical_record__patient=patient).order_by('-medical_record__visit_date')
        serializer = PatientPrescriptionSerializer(prescriptions, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def lab_reports(self, request):
        patient = self.get_patient()
        if not patient:
            return Response({"error": "No patient profile found for this user."}, status=404)
        
        reports = LabReport.objects.filter(patient=patient).order_by('-test_date')
        serializer = PatientLabReportSerializer(reports, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'])
    def download_prescription(self, request, pk=None):
        patient = self.get_patient()
        try:
            prescription = Prescription.objects.get(pk=pk, medical_record__patient=patient)
        except Prescription.DoesNotExist:
            return Response({"error": "Prescription not found."}, status=404)

        # Generate PDF
        buffer = BytesIO()
        p = canvas.Canvas(buffer, pagesize=letter)
        p.setFont("Helvetica-Bold", 16)
        p.drawString(100, 750, f"Medical Prescription - {prescription.medical_record.tenant.name}")
        
        p.setFont("Helvetica", 12)
        p.drawString(100, 720, f"Patient: {patient.first_name} {patient.last_name}")
        p.drawString(100, 705, f"Date: {prescription.medical_record.visit_date}")
        p.drawString(100, 690, f"Doctor: {prescription.medical_record.doctor.get_full_name()}")
        
        p.line(100, 670, 500, 670)
        
        p.setFont("Helvetica-Bold", 14)
        p.drawString(100, 640, f"Medication: {prescription.medication_name}")
        p.setFont("Helvetica", 12)
        p.drawString(100, 620, f"Dosage: {prescription.dosage}")
        p.drawString(100, 605, f"Frequency: {prescription.frequency}")
        p.drawString(100, 590, f"Duration: {prescription.duration}")
        
        if prescription.notes:
            p.drawString(100, 570, "Notes:")
            p.drawString(120, 555, prescription.notes)
            
        p.showPage()
        p.save()
        
        buffer.seek(0)
        response = HttpResponse(buffer, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="prescription_{pk}.pdf"'
        return response
