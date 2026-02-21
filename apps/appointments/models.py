from django.db import models
from apps.tenants.models import TenantAwareModel
from django.utils.translation import gettext_lazy as _
from django.conf import settings

class Appointment(TenantAwareModel):
    STATUS_CHOICES = (
        ('scheduled', _('Scheduled')),
        ('completed', _('Completed')),
        ('cancelled', _('Cancelled')),
        ('no_show', _('No Show')),
    )

    patient = models.ForeignKey('patients.Patient', on_delete=models.CASCADE, related_name='appointments')
    doctor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='doctor_appointments')
    start_time = models.DateTimeField(_('start time'), db_index=True)
    end_time = models.DateTimeField(_('end time'))
    reason = models.TextField(_('reason for appointment'), blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='scheduled', db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.patient} - {self.start_time}"
