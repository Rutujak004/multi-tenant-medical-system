from rest_framework import serializers
from .models import SubscriptionPlan, Subscription
from django.db.models import Sum

class SubscriptionPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubscriptionPlan
        fields = '__all__'

class SubscriptionSerializer(serializers.ModelSerializer):
    tenant_name = serializers.ReadOnlyField(source='tenant.name')
    plan_name = serializers.ReadOnlyField(source='plan.name')

    class Meta:
        model = Subscription
        fields = '__all__'

class RevenueDashboardSerializer(serializers.Serializer):
    total_revenue = serializers.DecimalField(max_digits=15, decimal_places=2)
    active_subscriptions = serializers.IntegerField()
    total_tenants = serializers.IntegerField()
    popular_plans = serializers.DictField()
