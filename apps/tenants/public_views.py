from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from apps.tenants.models import Tenant
from apps.patients.models import Patient
from apps.appointments.models import Appointment

class PublicStatsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({
            'total_hospitals': Tenant.objects.filter(is_active=True).count() + 150, # Adding base offset for "Trusted by"
            'total_patients': Patient.all_objects.count() + 12000,
            'total_appointments': Appointment.all_objects.count() + 45000,
        })
