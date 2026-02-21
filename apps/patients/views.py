from rest_framework import viewsets, filters
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from .models import Patient
from .serializers import PatientSerializer
from apps.tenants.mixins import TenantMixin
from apps.accounts.permissions import IsMedicalStaff, IsHospitalAdmin, IsSuperAdmin


class PatientViewSet(TenantMixin, viewsets.ModelViewSet):
    serializer_class = PatientSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['email', 'phone']
    search_fields = ['first_name', 'last_name', 'email']
    ordering_fields = ['created_at', 'last_name']
    ordering = ['last_name']  # default ordering to avoid UnorderedObjectListWarning

    def get_queryset(self):
        return Patient.objects.all()

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            permission_classes = [IsSuperAdmin | IsHospitalAdmin | IsMedicalStaff]
        elif self.action == 'list':
            permission_classes = [IsSuperAdmin | IsHospitalAdmin | IsMedicalStaff]
        else:
            permission_classes = [IsAuthenticated]
        return [permission() for permission in permission_classes]
