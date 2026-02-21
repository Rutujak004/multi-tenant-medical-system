from django.db import models
from django.utils.translation import gettext_lazy as _
from django.utils import timezone

class SubscriptionPlan(models.Model):
    name = models.CharField(max_length=100)
    slug = models.SlugField(unique=True)
    description = models.TextField()
    price_monthly = models.DecimalField(max_digits=10, decimal_places=2)
    max_users = models.PositiveIntegerField()
    max_patients = models.PositiveIntegerField()
    is_active = models.BooleanField(default=True)
    
    def __str__(self):
        return self.name

class Subscription(models.Model):
    STATUS_CHOICES = (
        ('active', _('Active')),
        ('expired', _('Expired')),
        ('cancelled', _('Cancelled')),
        ('trialing', _('Trialing')),
    )

    tenant = models.OneToOneField('tenants.Tenant', on_delete=models.CASCADE, related_name='subscription')
    plan = models.ForeignKey(SubscriptionPlan, on_delete=models.SET_NULL, null=True, blank=True, related_name='subscriptions')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='trialing')
    start_date = models.DateTimeField(auto_now_add=True)
    end_date = models.DateTimeField()
    
    def __str__(self):
        plan_name = self.plan.name if self.plan else 'No Plan'
        return f"{self.tenant.name} - {plan_name}"

    @property
    def is_valid(self):
        return self.status in ['active', 'trialing'] and self.end_date > timezone.now()

    def update_expiry_status(self):
        if self.end_date < timezone.now() and self.status != 'expired':
            self.status = 'expired'
            self.save(update_fields=['status'])
            # We could also deactivate the tenant here
            self.tenant.is_active = False
            self.tenant.save(update_fields=['is_active'])

class SubscriptionTransaction(models.Model):
    subscription = models.ForeignKey(Subscription, on_delete=models.CASCADE, related_name='transactions')
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    transaction_date = models.DateTimeField(auto_now_add=True)
    transaction_id = models.CharField(max_length=100, unique=True)
    status = models.CharField(max_length=20, default='paid')
    payment_method = models.CharField(max_length=50, blank=True)

    def __str__(self):
        return f"TXN {self.transaction_id} - {self.subscription.tenant.name}"

class PlatformActivity(models.Model):
    event = models.CharField(max_length=255)
    actor = models.CharField(max_length=100, default='System')
    timestamp = models.DateTimeField(auto_now_add=True)
    details = models.JSONField(null=True, blank=True)

    class Meta:
        verbose_name_plural = "Platform activities"
        ordering = ['-timestamp']

    def __str__(self):
        return f"{self.event} at {self.timestamp}"
