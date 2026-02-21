from rest_framework import serializers
from .models import Appointment

class AppointmentSerializer(serializers.ModelSerializer):
    patient_name = serializers.ReadOnlyField(source='patient.get_full_name')
    doctor_name = serializers.ReadOnlyField(source='doctor.get_full_name')

    class Meta:
        model = Appointment
        fields = ('id', 'patient', 'patient_name', 'doctor', 'doctor_name', 'start_time', 'end_time', 'reason', 'status', 'created_at')
        read_only_fields = ('id', 'created_at')

    def validate(self, data):
        start = data.get('start_time') or (self.instance.start_time if self.instance else None)
        end = data.get('end_time') or (self.instance.end_time if self.instance else None)
        
        if start and end and start >= end:
            raise serializers.ValidationError("End time must be after start time.")
        return data
