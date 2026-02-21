from rest_framework import serializers
from .models import MedicalRecord, Prescription, LabReport

class PrescriptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Prescription
        fields = '__all__'
        read_only_fields = ('id', 'tenant')

class MedicalRecordSerializer(serializers.ModelSerializer):
    prescriptions = PrescriptionSerializer(many=True, read_only=True)
    patient_name = serializers.ReadOnlyField(source='patient.get_full_name')
    doctor_name = serializers.ReadOnlyField(source='doctor.get_full_name')

    class Meta:
        model = MedicalRecord
        fields = (
            'id', 'patient', 'patient_name', 'doctor', 'doctor_name', 
            'visit_date', 'diagnosis', 'treatment_plan', 'notes', 
            'blood_pressure', 'temperature', 'pulse_rate', 'respiratory_rate', 
            'weight', 'height', 'blood_sugar', 
            'prescriptions', 'created_at'
        )
        read_only_fields = ('id', 'created_at')

class LabReportSerializer(serializers.ModelSerializer):
    patient_name = serializers.ReadOnlyField(source='patient.get_full_name')
    technician_name = serializers.ReadOnlyField(source='technician.get_full_name')
    ordered_by_name = serializers.ReadOnlyField(source='ordered_by.get_full_name')

    class Meta:
        model = LabReport
        fields = '__all__'
        read_only_fields = ('id', 'tenant', 'created_at')
