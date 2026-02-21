"""
Management command to provision trial subscriptions for all tenants
that don't have one, and renew any expired subscriptions.

Usage:
    python manage.py provision_subscriptions
    python manage.py provision_subscriptions --days 60
"""
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta


class Command(BaseCommand):
    help = 'Provision or renew trial subscriptions for all tenants'

    def add_arguments(self, parser):
        parser.add_argument(
            '--days',
            type=int,
            default=30,
            help='Number of trial days to grant (default: 30)',
        )

    def handle(self, *args, **options):
        from apps.tenants.models import Tenant
        from apps.subscriptions.models import Subscription, SubscriptionPlan

        days = options['days']
        end_date = timezone.now() + timedelta(days=days)

        # Ensure trial plan exists
        plan, created = SubscriptionPlan.objects.get_or_create(
            slug='trial',
            defaults={
                'name': 'Free Trial',
                'description': f'{days}-day free trial',
                'price_monthly': 0,
                'max_users': 10,
                'max_patients': 500,
                'is_active': True,
            }
        )
        if created:
            self.stdout.write(self.style.SUCCESS(f'Created trial plan: {plan.name}'))

        tenants = Tenant.objects.all()
        created_count = 0
        renewed_count = 0
        ok_count = 0

        for tenant in tenants:
            sub = Subscription.objects.filter(tenant=tenant).first()

            if not sub:
                Subscription.objects.create(
                    tenant=tenant,
                    plan=plan,
                    status='trialing',
                    end_date=end_date,
                )
                created_count += 1
                self.stdout.write(f'  ✓ Created subscription for: {tenant.name}')

            elif not sub.is_valid:
                sub.status = 'trialing'
                sub.end_date = end_date
                sub.save(update_fields=['status', 'end_date'])

                # Re-activate tenant if it was deactivated
                if not tenant.is_active:
                    tenant.is_active = True
                    tenant.save(update_fields=['is_active'])

                renewed_count += 1
                self.stdout.write(f'  ↻ Renewed subscription for: {tenant.name}')

            else:
                ok_count += 1
                self.stdout.write(f'  ✓ OK: {tenant.name} (valid until {sub.end_date.strftime("%Y-%m-%d")})')

        self.stdout.write(self.style.SUCCESS(
            f'\nDone! Created: {created_count} | Renewed: {renewed_count} | Already OK: {ok_count}'
        ))
