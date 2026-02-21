import pytest
from rest_framework.test import APIClient
from model_bakery import baker
from django.utils import timezone
from datetime import timedelta
from apps.accounts.models import User

@pytest.fixture
def api_client():
    return APIClient()

@pytest.fixture
def tenant():
    return baker.make('tenants.Tenant', name="Test Clinic", slug="test-clinic", is_active=True)

@pytest.fixture
def subscription(tenant):
    # Subscription is auto-created via signal when tenant is created
    from apps.subscriptions.models import Subscription, SubscriptionPlan
    sub = Subscription.objects.get(tenant=tenant)
    plan = baker.make('subscriptions.SubscriptionPlan', name="Basic", slug="basic")
    sub.plan = plan
    sub.status = 'active'
    sub.end_date = timezone.now() + timedelta(days=30)
    sub.save()
    return sub

@pytest.fixture
def hospital_admin(tenant):
    user = baker.make(
        'accounts.User',
        email='admin@test.com',
        role=User.Role.HOSPITAL_ADMIN,
        tenant=tenant,
        is_active=True
    )
    user.set_password('password123')
    user.save()
    return user

@pytest.fixture
def doctor(tenant):
    user = baker.make(
        'accounts.User',
        email='doctor@test.com',
        role=User.Role.DOCTOR,
        tenant=tenant,
        is_active=True
    )
    user.set_password('password123')
    user.save()
    return user

@pytest.fixture
def other_tenant():
    return baker.make('tenants.Tenant', name="Other Clinic", slug="other-clinic", is_active=True)

@pytest.fixture
def other_doctor(other_tenant):
    user = baker.make(
        'accounts.User',
        email='other@test.com',
        role=User.Role.DOCTOR,
        tenant=other_tenant,
        is_active=True
    )
    user.set_password('password123')
    user.save()
    return user
