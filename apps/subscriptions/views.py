from rest_framework import viewsets, views, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum, Count
from django.utils import timezone
from datetime import timedelta
from .models import SubscriptionPlan, Subscription, SubscriptionTransaction, PlatformActivity
from .serializers import SubscriptionPlanSerializer, SubscriptionSerializer
from apps.accounts.permissions import IsSuperAdmin
from apps.tenants.models import Tenant
from apps.patients.models import Patient
from apps.appointments.models import Appointment
from apps.accounts.models import User

class SubscriptionPlanViewSet(viewsets.ModelViewSet):
    queryset = SubscriptionPlan.objects.all()
    serializer_class = SubscriptionPlanSerializer
    
    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsSuperAdmin()]
        return [IsAuthenticated()]

class SuperAdminDashboardView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        # 1. Financial Metrics
        total_mrr = Subscription.objects.filter(status__in=['active', 'trialing']).aggregate(
            total=Sum('plan__price_monthly')
        )['total'] or 0
        total_arr = total_mrr * 12

        # 2. Tenant Counts
        total_tenants = Tenant.objects.count()
        active_subs = Subscription.objects.filter(status__in=['active', 'trialing']).count()
        trialing_tenants = Subscription.objects.filter(status='trialing').count()
        pending_approvals = Tenant.objects.filter(is_active=False).count()

        # 3. Global Platform Usage
        global_patients = Patient.all_objects.count()
        global_appointments = Appointment.all_objects.count()
        global_doctors = User.objects.filter(role=User.Role.DOCTOR).count()
        appts_today = Appointment.all_objects.filter(start_time__date=timezone.now().date()).count()

        # 4. Growth & Performance
        last_month = timezone.now() - timedelta(days=30)
        tenants_last_month = Tenant.objects.filter(created_at__lt=last_month).count()
        growth = ((total_tenants - tenants_last_month) / tenants_last_month * 100) if tenants_last_month > 0 else 100
        
        avg_revenue = (float(total_mrr) / active_subs) if active_subs > 0 else 0

        # 5. Plan popularity
        plan_stats = Subscription.objects.values('plan__name').annotate(count=Count('id')).order_by('-count')
        popular_plans = {item['plan__name'] or 'No Plan': item['count'] for item in plan_stats}

        # 6. Recent Tenants
        from apps.tenants.serializers import TenantSerializer
        recent_tenants_qs = Tenant.objects.select_related('subscription', 'subscription__plan').order_by('-created_at')[:10]
        recent_tenants = TenantSerializer(recent_tenants_qs, many=True).data

        # 7. Real Transactions & Activity
        recent_txns = SubscriptionTransaction.objects.select_related('subscription__tenant').order_by('-transaction_date')[:10]
        recent_activity_qs = PlatformActivity.objects.order_by('-timestamp')[:10]
        
        txn_data = [
            {
                'id': tx.transaction_id,
                'tenant': tx.subscription.tenant.name,
                'amount': float(tx.amount),
                'date': tx.transaction_date.isoformat(),
                'status': tx.status,
                'method': tx.payment_method
            }
            for tx in recent_txns
        ]
        
        activity_data = [
            {
                'id': act.id,
                'event': act.event,
                'actor': act.actor,
                'time': act.timestamp.isoformat()
            }
            for act in recent_activity_qs
        ]

        # 8. Trends (Last 6 Months)
        trends = []
        for i in range(5, -1, -1):
            date = timezone.now() - timedelta(days=i*30)
            month_label = date.strftime('%b')
            count_at_time = Tenant.objects.filter(created_at__lte=date).count()
            avg_mrr = (float(total_mrr) / active_subs) if active_subs > 0 else 120
            rev_at_time = count_at_time * avg_mrr
            
            trends.append({
                'month': month_label,
                'revenue': round(float(rev_at_time), 2),
                'tenants': count_at_time
            })

        return Response({
            'stats': {
                'total_tenants': total_tenants,
                'active_subscriptions': active_subs,
                'trialing_tenants': trialing_tenants,
                'monthly_recurring_revenue': float(total_mrr),
                'annual_recurring_revenue': float(total_arr),
                'pending_approvals': pending_approvals,
                'global_patients': global_patients,
                'global_appointments': global_appointments,
                'global_doctors': global_doctors,
                'appointments_today': appts_today,
                'growth_percentage': round(growth, 1),
                'avg_revenue_per_hospital': round(avg_revenue, 2),
                'popular_plans': popular_plans
            },
            'recent_tenants': recent_tenants,
            'trends': trends,
            'recent_activity': activity_data if activity_data else [
                {'id': 1, 'event': 'System monitoring active', 'actor': 'System', 'time': timezone.now().isoformat()}
            ],
            'recent_transactions': txn_data
        })

class TenantActivationView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request, tenant_id):
        try:
            tenant = Tenant.objects.get(id=tenant_id)
            action = request.data.get('action') # 'activate' or 'deactivate'
            
            if action == 'activate':
                tenant.is_active = True
                message = "Tenant activated successfully."
            elif action == 'deactivate':
                tenant.is_active = False
                message = "Tenant deactivated successfully."
            else:
                return Response({'error': 'Invalid action'}, status=status.HTTP_400_BAD_REQUEST)
            
            tenant.save()
            return Response({'message': message})
        except Tenant.DoesNotExist:
            return Response({'error': 'Tenant not found'}, status=status.HTTP_404_NOT_FOUND)


class ImpersonateTenantView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request, tenant_id):
        from rest_framework_simplejwt.tokens import RefreshToken
        try:
            tenant = Tenant.objects.get(id=tenant_id)
            admin_user = User.objects.filter(tenant=tenant, role=User.Role.HOSPITAL_ADMIN).first()
            
            if not admin_user:
                return Response({'error': 'No admin user found for this tenant.'}, status=status.HTTP_404_NOT_FOUND)
            
            refresh = RefreshToken.for_user(admin_user)
            return Response({
                'refresh': str(refresh),
                'access': str(refresh.access_token),
                'user': {
                    'email': admin_user.email,
                    'role': admin_user.role,
                    'firstName': admin_user.first_name,
                    'lastName': admin_user.last_name,
                    'tenant_id': admin_user.tenant_id
                }
            })
        except Tenant.DoesNotExist:
            return Response({'error': 'Tenant not found.'}, status=status.HTTP_404_NOT_FOUND)
