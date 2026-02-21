from rest_framework import serializers
from .models import Tenant
from apps.accounts.models import User
from django.db import transaction

class HospitalRegistrationSerializer(serializers.ModelSerializer):
    admin_email = serializers.EmailField(write_only=True)
    admin_password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})
    admin_first_name = serializers.CharField(write_only=True)
    admin_last_name = serializers.CharField(write_only=True)
    plan_slug = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = Tenant
        fields = ['name', 'slug', 'admin_email', 'admin_password', 'admin_first_name', 'admin_last_name', 'plan_slug']

    def create(self, validated_data):
        admin_email = validated_data.pop('admin_email')
        admin_password = validated_data.pop('admin_password')
        admin_first_name = validated_data.pop('admin_first_name')
        admin_last_name = validated_data.pop('admin_last_name')
        plan_slug = validated_data.pop('plan_slug', 'trial')

        with transaction.atomic():
            # 1. Create Tenant
            tenant = Tenant()
            for attr, value in validated_data.items():
                setattr(tenant, attr, value)
            
            # Prevent signal from creating trial if we have a plan
            tenant.plan_requested = plan_slug
            tenant.save()
            
            # 2. Create Subscription
            from apps.subscriptions.models import Subscription, SubscriptionPlan, PlatformActivity, SubscriptionTransaction
            from django.utils import timezone
            from datetime import timedelta
            import uuid

            try:
                plan = SubscriptionPlan.objects.get(slug=plan_slug)
            except SubscriptionPlan.DoesNotExist:
                # Fallback to trial if plan not found
                plan, _ = SubscriptionPlan.objects.get_or_create(slug='trial', defaults={
                    'name': 'Free Trial', 'description': '30-day trial', 'price_monthly': 0,
                    'max_users': 5, 'max_patients': 100, 'is_active': True
                })

            sub = Subscription.objects.create(
                tenant=tenant,
                plan=plan,
                status='active' if plan.price_monthly > 0 else 'trialing',
                end_date=timezone.now() + timedelta(days=30)
            )

            # 3. Create initial transaction if it's a paid plan
            if plan.price_monthly > 0:
                SubscriptionTransaction.objects.create(
                    subscription=sub,
                    amount=plan.price_monthly,
                    transaction_id=f"INIT-{uuid.uuid4().hex[:8].upper()}",
                    payment_method="System/Registration",
                    status="paid"
                )

            # 4. Log Platform Activity
            PlatformActivity.objects.create(
                event=f"Hospital Registered with {plan.name} Plan: {tenant.name}",
                actor="Registration System",
                details={"tenant_id": tenant.id, "plan": plan.slug, "amount": float(plan.price_monthly)}
            )

            # 5. Create Hospital Admin User
            User.objects.create_user(
                email=admin_email,
                password=admin_password,
                first_name=admin_first_name,
                last_name=admin_last_name,
                role=User.Role.HOSPITAL_ADMIN,
                tenant=tenant,
                is_active=True
            )
            
            return tenant

class TenantSerializer(serializers.ModelSerializer):
    plan_name = serializers.ReadOnlyField(source='subscription.plan.name')
    status = serializers.ReadOnlyField(source='subscription.status')
    doctor_count = serializers.SerializerMethodField()
    patient_count = serializers.SerializerMethodField()
    max_doctors = serializers.ReadOnlyField(source='subscription.plan.max_users')
    max_patients = serializers.ReadOnlyField(source='subscription.plan.max_patients')
    admin_email = serializers.SerializerMethodField()
    
    class Meta:
        model = Tenant
        fields = [
            'id', 'name', 'slug', 'created_at', 'is_active', 
            'plan_name', 'status', 'doctor_count', 'patient_count',
            'max_doctors', 'max_patients', 'admin_email'
        ]

    def get_doctor_count(self, obj):
        return User.objects.filter(tenant=obj, role='DOCTOR').count()

    def get_patient_count(self, obj):
        from apps.patients.models import Patient
        return Patient.all_objects.filter(tenant=obj).count()

    def get_admin_email(self, obj):
        admin = User.objects.filter(tenant=obj, role=User.Role.HOSPITAL_ADMIN).first()
        return admin.email if admin else "N/A"
