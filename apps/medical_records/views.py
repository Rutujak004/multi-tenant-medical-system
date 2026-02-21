from rest_framework import viewsets, filters, status
from django_filters.rest_framework import DjangoFilterBackend
from .models import MedicalRecord, Prescription, LabReport
from .serializers import MedicalRecordSerializer, PrescriptionSerializer, LabReportSerializer
from apps.tenants.mixins import TenantMixin
from apps.accounts.permissions import IsDoctor, IsMedicalStaff, IsLabTechnician, IsHospitalAdmin
from rest_framework.permissions import IsAuthenticated

class MedicalRecordViewSet(TenantMixin, viewsets.ModelViewSet):
    serializer_class = MedicalRecordSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['patient', 'doctor', 'visit_date']
    search_fields = ['diagnosis', 'treatment_plan']

    def get_queryset(self):
        return MedicalRecord.objects.select_related('patient', 'doctor').prefetch_related('prescriptions').all()

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [(IsDoctor | IsHospitalAdmin)()]
        return [IsAuthenticated()]

class PrescriptionViewSet(TenantMixin, viewsets.ModelViewSet):
    serializer_class = PrescriptionSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['medical_record']

    def get_queryset(self):
        return Prescription.objects.select_related('medical_record', 'medical_record__patient').all()

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [(IsDoctor | IsHospitalAdmin)()]
        return [IsAuthenticated()]

class LabReportViewSet(TenantMixin, viewsets.ModelViewSet):
    serializer_class = LabReportSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['patient', 'test_date', 'technician', 'ordered_by', 'status']
    search_fields = ['test_name', 'result_summary']

    def get_queryset(self):
        return LabReport.objects.select_related('patient', 'technician', 'ordered_by').all()

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [(IsLabTechnician | IsDoctor | IsHospitalAdmin)()]
        return [IsAuthenticated()]
