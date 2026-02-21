from django.contrib import admin
from .models import MedicalRecord, Prescription, LabReport
from apps.tenants.admin_base import TenantFilterAdmin

class PrescriptionInline(admin.TabularInline):
    model = Prescription
    extra = 1

@admin.register(MedicalRecord)
class MedicalRecordAdmin(TenantFilterAdmin):
    list_display = ('patient', 'doctor', 'visit_date', 'tenant')
    inlines = [PrescriptionInline]

@admin.register(LabReport)
class LabReportAdmin(TenantFilterAdmin):
    list_display = ('patient', 'test_name', 'test_date', 'technician', 'tenant')
    list_filter = ('test_date', 'tenant')
