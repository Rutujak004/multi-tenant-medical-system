from rest_framework import viewsets, filters
from django_filters.rest_framework import DjangoFilterBackend
from .models import Appointment
from .serializers import AppointmentSerializer
from apps.tenants.mixins import TenantMixin
from apps.accounts.permissions import IsMedicalStaff, IsHospitalAdmin
from rest_framework.permissions import IsAuthenticated

class AppointmentViewSet(TenantMixin, viewsets.ModelViewSet):
    serializer_class = AppointmentSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'doctor', 'patient']
    search_fields = ['reason', 'patient__first_name', 'patient__last_name']
    ordering_fields = ['start_time', 'created_at']

    def get_queryset(self):
        return Appointment.objects.select_related('patient', 'doctor').all()

    def get_permissions(self):
        return [IsAuthenticated()]
