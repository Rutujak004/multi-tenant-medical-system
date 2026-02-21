from rest_framework import viewsets, filters
from django_filters.rest_framework import DjangoFilterBackend
from .models import Invoice, Payment
from .serializers import InvoiceSerializer, PaymentSerializer
from apps.tenants.mixins import TenantMixin
from apps.accounts.permissions import IsReceptionist, IsHospitalAdmin
from rest_framework.permissions import IsAuthenticated

class InvoiceViewSet(TenantMixin, viewsets.ModelViewSet):
    serializer_class = InvoiceSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'patient']
    search_fields = ['description', 'patient__first_name', 'patient__last_name']
    ordering_fields = ['due_date', 'created_at']

    def get_queryset(self):
        return Invoice.objects.select_related('patient').all()

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [(IsReceptionist | IsHospitalAdmin)()]
        return [IsAuthenticated()]

class PaymentViewSet(TenantMixin, viewsets.ModelViewSet):
    serializer_class = PaymentSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['invoice']

    def get_queryset(self):
        return Payment.objects.select_related('invoice', 'invoice__patient').all()

    def get_permissions(self):
        if self.action in ['create']:
            return [(IsReceptionist | IsHospitalAdmin)()]
        return [IsAuthenticated()]
