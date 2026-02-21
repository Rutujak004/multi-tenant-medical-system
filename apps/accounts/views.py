from rest_framework import status, generics
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from django.utils import timezone
from django.db.models import Sum, Count, Q
from datetime import timedelta
from drf_spectacular.utils import extend_schema

from .serializers import CustomTokenObtainPairSerializer, UserSerializer, StaffCreateSerializer
from .models import User
from .permissions import IsHospitalAdmin
from apps.tenants.mixins import TenantMixin
from apps.tenants.utils import get_current_tenant


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


@extend_schema(responses={205: None})
class LogoutView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        try:
            refresh_token = request.data.get("refresh")
            token = RefreshToken(refresh_token)
            token.blacklist()
            return Response(status=status.HTTP_205_RESET_CONTENT)
        except Exception:
            return Response(status=status.HTTP_400_BAD_REQUEST)


class UserProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


@extend_schema(responses={200: dict})
class DashboardStatsView(TenantMixin, APIView):
    """
    Returns aggregated stats for the Hospital Admin dashboard.
    """
    permission_classes = [IsAuthenticated, IsHospitalAdmin]

    def get(self, request):
        from apps.patients.models import Patient
        from apps.appointments.models import Appointment
        from apps.billing.models import Invoice, Payment

        tenant = get_current_tenant()
        date_param = request.query_params.get('date')
        if date_param:
            try:
                today = timezone.datetime.strptime(date_param, '%Y-%m-%d').date()
            except ValueError:
                today = timezone.now().date()
        else:
            today = timezone.now().date()

        week_start = today - timedelta(days=7)
        month_start = today.replace(day=1)

        # --- Patient Stats ---
        total_patients = Patient.objects.count()
        new_patients_this_month = Patient.objects.filter(
            created_at__date__gte=month_start
        ).count()

        # --- Appointment Stats ---
        today_appointments = Appointment.objects.filter(
            start_time__date=today
        ).count()
        pending_appointments = Appointment.objects.filter(
            status='scheduled'
        ).count()
        completed_appointments = Appointment.objects.filter(
            status='completed'
        ).count()

        # --- Revenue Stats ---
        def get_revenue(start_dt):
            pay_sum = Payment.objects.filter(payment_date__date__gte=start_dt).aggregate(total=Sum('amount'))['total'] or 0
            inv_sum = Invoice.objects.filter(status='paid', updated_at__date__gte=start_dt, payments__isnull=True).aggregate(total=Sum('amount'))['total'] or 0
            return float(pay_sum + inv_sum)

        weekly_revenue = get_revenue(week_start)
        monthly_revenue = get_revenue(month_start)
        revenue_today = get_revenue(today)

        pending_invoices = Invoice.objects.filter(status='pending').count()
        pending_amount = Invoice.objects.filter(status='pending').aggregate(
            total=Sum('amount')
        )['total'] or 0

        # --- Staff Stats ---
        total_doctors = User.objects.filter(
            tenant=tenant, role=User.Role.DOCTOR, is_active=True
        ).count()
        total_staff = User.objects.filter(
            tenant=tenant, is_active=True
        ).exclude(role__in=[User.Role.HOSPITAL_ADMIN, User.Role.PATIENT]).count()

        # --- Recent Appointments ---
        recent_appointments = Appointment.objects.select_related(
            'patient', 'doctor'
        ).order_by('-created_at')[:5]

        recent_appt_data = [
            {
                'id': a.id,
                'patient_name': a.patient.get_full_name(),
                'doctor_name': a.doctor.get_full_name(),
                'start_time': a.start_time.isoformat(),
                'status': a.status,
                'reason': a.reason,
            }
            for a in recent_appointments
        ]

        # --- Trends (Last 7 Days) ---
        trends = []
        for i in range(6, -1, -1):
            date = today - timedelta(days=i)
            day_pay = Payment.objects.filter(payment_date__date=date).aggregate(total=Sum('amount'))['total'] or 0
            day_inv = Invoice.objects.filter(status='paid', updated_at__date=date, payments__isnull=True).aggregate(total=Sum('amount'))['total'] or 0
            day_revenue = float(day_pay + day_inv)
            
            day_appts = Appointment.objects.filter(start_time__date=date).count()
            trends.append({
                'date': date.strftime('%b %d'),
                'revenue': day_revenue,
                'appointments': day_appts,
            })

        return Response({
            'patients': {
                'total': total_patients,
                'new_this_month': new_patients_this_month,
            },
            'appointments': {
                'today': today_appointments,
                'pending': pending_appointments,
                'completed': completed_appointments,
            },
            'revenue': {
                'weekly': float(weekly_revenue),
                'monthly': float(monthly_revenue),
                'pending_invoices': pending_invoices,
                'pending_amount': float(pending_amount),
            },
            'staff': {
                'total_doctors': total_doctors,
                'total_staff': total_staff,
            },
            'trends': trends,
            'recent_appointments': recent_appt_data,
        })


class StaffListCreateView(TenantMixin, generics.ListCreateAPIView):
    """
    List all staff members or create a new staff member.
    """
    permission_classes = [IsAuthenticated, IsHospitalAdmin]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return StaffCreateSerializer
        return UserSerializer

    def get_queryset(self):
        tenant = get_current_tenant()
        role_filter = self.request.query_params.get('role', None)
        qs = User.objects.filter(tenant=tenant, is_active=True).exclude(
            role__in=[User.Role.HOSPITAL_ADMIN, User.Role.PATIENT]
        )
        if role_filter:
            qs = qs.filter(role=role_filter)
        return qs.order_by('role', 'first_name')


class StaffDetailView(TenantMixin, generics.RetrieveUpdateDestroyAPIView):
    """
    Retrieve, update or deactivate a staff member.
    """
    permission_classes = [IsAuthenticated, IsHospitalAdmin]
    serializer_class = UserSerializer

    def get_queryset(self):
        tenant = get_current_tenant()
        return User.objects.filter(tenant=tenant).exclude(role=User.Role.HOSPITAL_ADMIN)

    def destroy(self, request, *args, **kwargs):
        # Soft delete - deactivate instead of delete
        instance = self.get_object()
        instance.is_active = False
        instance.save()
        return Response({'message': 'Staff member deactivated successfully.'}, status=status.HTTP_200_OK)


@extend_schema(responses={200: dict})
class ReceptionistStatsView(TenantMixin, APIView):
    """
    Returns stats and data needed by the Receptionist dashboard.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from apps.patients.models import Patient
        from apps.appointments.models import Appointment
        from apps.billing.models import Invoice

        tenant = get_current_tenant()
        date_param = request.query_params.get('date')
        if date_param:
            try:
                today = timezone.datetime.strptime(date_param, '%Y-%m-%d').date()
            except ValueError:
                today = timezone.now().date()
        else:
            today = timezone.now().date()
            
        month_start = today.replace(day=1)

        # Today's appointments with full details
        today_appts = Appointment.objects.select_related(
            'patient', 'doctor'
        ).filter(start_time__date=today).order_by('start_time')

        appt_data = [
            {
                'id': a.id,
                'patient_id': a.patient.id,
                'patient_name': a.patient.get_full_name(),
                'doctor_name': a.doctor.get_full_name(),
                'doctor_id': a.doctor.id,
                'start_time': a.start_time.isoformat(),
                'end_time': a.end_time.isoformat(),
                'reason': a.reason or '',
                'status': a.status,
                'is_invoiced': hasattr(a, 'invoice'),
                'vitals': a.patient.medical_records.order_by('-visit_date').values(
                    'blood_pressure', 'temperature', 'pulse_rate', 'blood_sugar'
                ).first() if hasattr(a.patient, 'medical_records') else None
            }
            for a in today_appts
        ]

        # Summary counts
        total_patients = Patient.objects.count()
        new_today = Patient.objects.filter(created_at__date=today).count()
        new_this_month = Patient.objects.filter(created_at__date__gte=month_start).count()

        scheduled_today = today_appts.filter(status='scheduled').count()
        completed_today = today_appts.filter(status='completed').count()
        total_today = today_appts.count()

        pending_queries = Invoice.objects.filter(status='pending')
        pending_invoices = pending_queries.count()
        pending_amount = pending_queries.aggregate(total=Sum('amount'))['total'] or 0

        # Today's revenue (from paid invoices and payments)
        from apps.billing.models import Payment
        def get_revenue_for_date(dt):
            p_sum = Payment.objects.filter(payment_date__date=dt).aggregate(total=Sum('amount'))['total'] or 0
            i_sum = Invoice.objects.filter(status='paid', updated_at__date=dt, payments__isnull=True).aggregate(total=Sum('amount'))['total'] or 0
            return float(p_sum + i_sum)

        revenue_today = get_revenue_for_date(today)

        # Available doctors for booking
        doctors = User.objects.filter(
            tenant=tenant, role=User.Role.DOCTOR, is_active=True
        ).values('id', 'first_name', 'last_name', 'email')

        doctor_list = [
            {'id': d['id'], 'name': f"Dr. {d['first_name']} {d['last_name']}"}
            for d in doctors
        ]

        # --- Trends (Last 7 Days) ---
        trends = []
        for i in range(6, -1, -1):
            date = today - timedelta(days=i)
            day_appts = Appointment.objects.filter(start_time__date=date).count()
            trends.append({
                'date': date.strftime('%b %d'),
                'appointments': day_appts,
            })

        return Response({
            'summary': {
                'total_patients': total_patients,
                'new_today': new_today,
                'new_this_month': new_this_month,
                'appointments_today': total_today,
                'scheduled': scheduled_today,
                'completed': completed_today,
                'pending_invoices': pending_invoices,
                'pending_amount': float(pending_amount),
                'revenue_today': float(revenue_today),
            },
            'today_appointments': appt_data,
            'doctors': doctor_list,
            'trends': trends,
        })


@extend_schema(responses={200: dict})
class DoctorStatsView(TenantMixin, APIView):
    """
    Returns stats and data needed by the Doctor dashboard.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from apps.appointments.models import Appointment
        from apps.medical_records.models import MedicalRecord, LabReport
        
        today = timezone.now().date()
        user = request.user
        
        today_appts = Appointment.objects.filter(
            doctor=user, 
            start_time__date=today
        ).select_related('patient').order_by('start_time')
        
        upcoming = today_appts.filter(status='scheduled').count()
        completed = today_appts.filter(status='completed').count()
        
        recent_records = MedicalRecord.objects.filter(
            doctor=user
        ).select_related('patient').order_by('-created_at')[:5]
        
        pending_labs = LabReport.objects.filter(
            ordered_by=user,
            status='pending'
        ).count()

        return Response({
            'stats': {
                'today_appointments': today_appts.count(),
                'upcoming': upcoming,
                'completed': completed,
                'pending_labs': pending_labs
            },
            'appointments': [
                {
                    'id': a.id,
                    'patient_name': a.patient.get_full_name(),
                    'patient_id': a.patient.id,
                    'start_time': a.start_time.isoformat(),
                    'status': a.status,
                    'reason': a.reason or 'General consultation',
                    'vitals': a.patient.medical_records.order_by('-visit_date', '-created_at').values(
                        'blood_pressure', 'temperature', 'pulse_rate', 'blood_sugar'
                    ).first() if hasattr(a.patient, 'medical_records') else None
                } for a in today_appts
            ],
            'recent_records': [
                {
                    'id': r.id,
                    'patient_name': r.patient.get_full_name(),
                    'date': r.visit_date.isoformat(),
                    'diagnosis': r.diagnosis
                } for r in recent_records
            ]
        })


@extend_schema(responses={200: dict})
class LabStatsView(TenantMixin, APIView):
    """
    Returns stats and data needed by the Lab Technician dashboard.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from apps.medical_records.models import LabReport
        
        today = timezone.now().date()
        
        assigned_today = LabReport.objects.filter(created_at__date=today).count()
        pending = LabReport.objects.filter(status='pending').select_related('patient', 'ordered_by').order_by('created_at')
        in_progress = LabReport.objects.filter(status='in_progress').count()
        completed_today = LabReport.objects.filter(status='completed', created_at__date=today).count()
        urgent_count = LabReport.objects.filter(status='pending', test_name__icontains='urgent').count()
        
        all_active = LabReport.objects.exclude(status='completed').select_related('patient', 'ordered_by').order_by('-created_at')
        completed_list = LabReport.objects.filter(status='completed').select_related('patient', 'ordered_by').order_by('-created_at')
        
        return Response({
            'stats': {
                'total_assigned': assigned_today,
                'pending_tests': pending.count(),
                'in_progress': in_progress,
                'completed_today': completed_today,
                'urgent_count': urgent_count
            },
            'tests': [
                {
                    'id': l.id,
                    'patient_name': l.patient.get_full_name(),
                    'patient_id': l.patient.id,
                    'test_name': l.test_name,
                    'ordered_by': l.ordered_by.get_full_name() if l.ordered_by else 'Unknown',
                    'date': l.test_date.isoformat(),
                    'created_at': l.created_at.isoformat(),
                    'status': l.status
                } for l in all_active[:50]
            ],
            'recent_completed': [
                {
                    'id': l.id,
                    'patient_name': l.patient.get_full_name(),
                    'patient_id': l.patient.id,
                    'test_name': l.test_name,
                    'ordered_by': l.ordered_by.get_full_name() if l.ordered_by else 'Unknown',
                    'date': l.test_date.isoformat(),
                    'completed_at': l.created_at.isoformat(), # Using created_at for completed date for now
                    'status': l.status,
                    'report_file': l.report_file.url if l.report_file else None,
                    'summary': l.result_summary
                } for l in completed_list[:20]
            ]
        })
