from django.db import models
from apps.tenants.models import TenantAwareModel
from django.utils.translation import gettext_lazy as _
from django.conf import settings

class MedicalRecord(TenantAwareModel):
    patient = models.ForeignKey('patients.Patient', on_delete=models.CASCADE, related_name='medical_records')
    doctor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='recorded_visits')
    visit_date = models.DateField(_('visit date'))
    diagnosis = models.TextField(_('diagnosis'))
    treatment_plan = models.TextField(_('treatment plan'), blank=True)
    notes = models.TextField(_('notes'), blank=True)
    
    # Vitals
    blood_pressure = models.CharField(max_length=20, blank=True, null=True)
    temperature = models.CharField(max_length=20, blank=True, null=True)
    pulse_rate = models.CharField(max_length=20, blank=True, null=True)
    respiratory_rate = models.CharField(max_length=20, blank=True, null=True)
    weight = models.CharField(max_length=20, blank=True, null=True)
    height = models.CharField(max_length=20, blank=True, null=True)
    blood_sugar = models.CharField(max_length=20, blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Record for {self.patient} on {self.visit_date}"

class Prescription(TenantAwareModel):
    medical_record = models.ForeignKey(MedicalRecord, on_delete=models.CASCADE, related_name='prescriptions')
    medication_name = models.CharField(max_length=255)
    dosage = models.CharField(max_length=100)
    frequency = models.CharField(max_length=100)
    duration = models.CharField(max_length=100)
    notes = models.TextField(blank=True)

    def __str__(self):
        return f"{self.medication_name} for {self.medical_record.patient}"

class LabReport(TenantAwareModel):
    STATUS_CHOICES = (
        ('pending', _('Pending')),
        ('in_progress', _('In Progress')),
        ('completed', _('Completed')),
        ('cancelled', _('Cancelled')),
    )
    
    patient = models.ForeignKey('patients.Patient', on_delete=models.CASCADE, related_name='lab_reports')
    test_name = models.CharField(max_length=255)
    test_date = models.DateField()
    report_file = models.FileField(upload_to='lab_reports/%Y/%m/%d/', null=True, blank=True)
    result_summary = models.TextField(blank=True)
    remarks = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    technician = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='conducted_lab_tests')
    ordered_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='ordered_lab_tests')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.test_name} for {self.patient}"
