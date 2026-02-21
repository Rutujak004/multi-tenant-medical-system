from rest_framework import serializers
from apps.appointments.models import Appointment
from apps.medical_records.models import Prescription, LabReport

class PatientAppointmentSerializer(serializers.ModelSerializer):
    doctor_name = serializers.ReadOnlyField(source='doctor.get_full_name')
    
    class Meta:
        model = Appointment
        fields = ('id', 'doctor_name', 'start_time', 'end_time', 'status', 'reason')

class PatientPrescriptionSerializer(serializers.ModelSerializer):
    doctor_name = serializers.ReadOnlyField(source='medical_record.doctor.get_full_name')
    date = serializers.ReadOnlyField(source='medical_record.visit_date')

    class Meta:
        model = Prescription
        fields = ('id', 'date', 'medication_name', 'dosage', 'frequency', 'duration', 'notes', 'doctor_name')

class PatientLabReportSerializer(serializers.ModelSerializer):
    technician_name = serializers.ReadOnlyField(source='technician.get_full_name')

    class Meta:
        model = LabReport
        fields = ('id', 'test_name', 'test_date', 'report_file', 'result_summary', 'technician_name')
