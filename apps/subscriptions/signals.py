from django.db.models.signals import post_save
from django.dispatch import receiver
from django.utils import timezone
from datetime import timedelta
from apps.tenants.models import Tenant
from .models import Subscription, SubscriptionPlan

@receiver(post_save, sender=Tenant)
def create_tenant_trial_subscription(sender, instance, created, **kwargs):
    if created and not getattr(instance, 'plan_requested', None):
        # Get or create a default trial plan
        plan, _ = SubscriptionPlan.objects.get_or_create(
            slug='trial',
            defaults={
                'name': 'Free Trial',
                'description': '30-day free trial',
                'price_monthly': 0,
                'max_users': 5,
                'max_patients': 100,
                'is_active': True
            }
        )
        
        # Create a subscription for the new tenant
        Subscription.objects.create(
            tenant=instance,
            plan=plan,
            status='trialing',
            end_date=timezone.now() + timedelta(days=30)
        )

        # Log Platform Activity
        from .models import PlatformActivity
        PlatformActivity.objects.create(
            event=f"New hospital registered: {instance.name}",
            actor="System",
            details={"tenant_id": instance.id, "plan": plan.slug}
        )
