from rest_framework import serializers
from .models import Patient

class PatientSerializer(serializers.ModelSerializer):
    date_of_birth = serializers.DateField(required=False, allow_null=True)

    class Meta:
        model = Patient
        fields = ('id', 'first_name', 'last_name', 'gender', 'email', 'phone', 'date_of_birth', 'address', 'emergency_contact', 'created_at', 'updated_at')
        read_only_fields = ('id', 'created_at', 'updated_at')

