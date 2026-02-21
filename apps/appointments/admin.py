from django.contrib import admin
from .models import Appointment
from apps.tenants.admin_base import TenantFilterAdmin

@admin.register(Appointment)
class AppointmentAdmin(TenantFilterAdmin):
    list_display = ('patient', 'doctor', 'start_time', 'status', 'tenant')
    list_filter = ('status', 'tenant')
