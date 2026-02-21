import pytest
from django.urls import reverse
from rest_framework import status
from django.utils import timezone
from datetime import timedelta
from apps.accounts.models import User
from rest_framework_simplejwt.tokens import AccessToken


@pytest.mark.django_db
class TestAuthentication:
    """JWT login, token validation, and expired token rejection."""

    def test_login_success_returns_tokens_and_role(self, api_client, hospital_admin):
        """Valid credentials → 200 with access/refresh tokens and correct role."""
        url = reverse('token_obtain_pair')
        response = api_client.post(url, {'email': hospital_admin.email, 'password': 'password123'})

        assert response.status_code == status.HTTP_200_OK
        assert 'access' in response.data
        assert 'refresh' in response.data
        assert response.data['role'] == User.Role.HOSPITAL_ADMIN
        assert response.data['email'] == hospital_admin.email

    def test_login_wrong_password_rejected(self, api_client, hospital_admin):
        """Wrong password → 401."""
        url = reverse('token_obtain_pair')
        response = api_client.post(url, {'email': hospital_admin.email, 'password': 'WRONG'})
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_login_unknown_email_rejected(self, api_client):
        """Unknown email → 401, no account enumeration."""
        url = reverse('token_obtain_pair')
        response = api_client.post(url, {'email': 'nobody@example.com', 'password': 'whatever'})
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_expired_token_rejected(self, api_client, hospital_admin):
        """Expired access token → 401."""
        token = AccessToken.for_user(hospital_admin)
        token.set_exp(lifetime=-timedelta(minutes=1))   # already expired

        api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {str(token)}')
        response = api_client.get(reverse('user_profile'))
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_no_token_rejected(self, api_client):
        """Unauthenticated request → 401."""
        response = api_client.get(reverse('user_profile'))
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_jwt_contains_tenant_id(self, api_client, hospital_admin):
        """Token payload must carry tenant_id for the front-end."""
        url = reverse('token_obtain_pair')
        response = api_client.post(url, {'email': hospital_admin.email, 'password': 'password123'})
        assert response.status_code == status.HTTP_200_OK
        assert response.data.get('tenant_id') == hospital_admin.tenant.id


@pytest.mark.django_db
class TestRoleBasedAccess:
    """Granular RBAC: each role can only reach its own endpoints."""

    def test_doctor_cannot_access_admin_dashboard(self, api_client, doctor, subscription):
        """Doctors are not Hospital Admins → 403 on admin stats."""
        api_client.force_authenticate(user=doctor)
        response = api_client.get(reverse('dashboard_stats'))
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_hospital_admin_can_access_admin_dashboard(self, api_client, hospital_admin, subscription):
        """Hospital Admins → 200 on admin stats."""
        api_client.force_authenticate(user=hospital_admin)
        response = api_client.get(reverse('dashboard_stats'))
        assert response.status_code == status.HTTP_200_OK

    def test_unauthenticated_cannot_access_admin_dashboard(self, api_client):
        """No token → 401, not 403."""
        response = api_client.get(reverse('dashboard_stats'))
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_doctor_can_access_doctor_stats(self, api_client, doctor, subscription):
        """Doctors can access their own stats endpoint."""
        api_client.force_authenticate(user=doctor)
        response = api_client.get(reverse('doctor_stats'))
        assert response.status_code == status.HTTP_200_OK


@pytest.mark.django_db
class TestTenantIsolation:
    """No user should be able to read or write another tenant's data."""

    def test_cross_tenant_patient_returns_404(self, api_client, doctor, other_doctor, subscription):
        """Trying to fetch another tenant's patient PK → 404 (manager filters it out)."""
        from model_bakery import baker
        alien_patient = baker.make('patients.Patient', tenant=other_doctor.tenant)

        api_client.force_authenticate(user=doctor)
        response = api_client.get(reverse('patient-detail', kwargs={'pk': alien_patient.pk}))
        assert response.status_code == status.HTTP_404_NOT_FOUND

    def test_list_only_returns_own_tenant_patients(self, api_client, doctor, other_doctor, subscription):
        """Patient list must be scoped to the authenticated user's tenant."""
        from model_bakery import baker
        baker.make('patients.Patient', tenant=doctor.tenant, _quantity=3)
        baker.make('patients.Patient', tenant=other_doctor.tenant, _quantity=5)

        api_client.force_authenticate(user=doctor)
        response = api_client.get(reverse('patient-list'))
        assert response.status_code == status.HTTP_200_OK
        # Only the 3 patients from doctor's tenant should be visible
        assert response.data['count'] == 3

    def test_superadmin_sees_all_tenants(self, api_client):
        """SuperAdmin has no tenant restriction; can list all patients."""
        from model_bakery import baker
        import uuid
        uid = uuid.uuid4().hex[:6]
        t1 = baker.make('tenants.Tenant', name=f'Clinic-A-{uid}', slug=f'clinic-a-{uid}', is_active=True)
        t2 = baker.make('tenants.Tenant', name=f'Clinic-B-{uid}', slug=f'clinic-b-{uid}', is_active=True)
        baker.make('patients.Patient', tenant=t1, _quantity=2)
        baker.make('patients.Patient', tenant=t2, _quantity=3)

        superadmin = baker.make(
            'accounts.User',
            email='super@test.com',
            role=User.Role.SUPER_ADMIN,
            tenant=None,
            is_active=True,
            is_superuser=True,
            is_staff=True,
        )
        api_client.force_authenticate(user=superadmin)
        response = api_client.get(reverse('patient-list'))
        assert response.status_code == status.HTTP_200_OK
        # SuperAdmin bypasses TenantMixin → sees all patients
        assert response.data['count'] >= 5


@pytest.mark.django_db
class TestSubscriptionBlocking:
    """Expired subscription or deactivated tenant must block API access."""

    def test_expired_subscription_returns_402(self, api_client, hospital_admin, subscription):
        """Setting subscription status=expired and end_date in the past → 402."""
        subscription.end_date = timezone.now() - timedelta(days=1)
        subscription.status = 'expired'
        subscription.save()         # persisted to test DB; mixin re-fetches every request

        api_client.force_authenticate(user=hospital_admin)
        response = api_client.get(reverse('dashboard_stats'))
        assert response.status_code == status.HTTP_402_PAYMENT_REQUIRED

    def test_active_subscription_allows_access(self, api_client, hospital_admin, subscription):
        """Active subscription → normal 200 response."""
        assert subscription.is_valid        # sanity check on fixture
        api_client.force_authenticate(user=hospital_admin)
        response = api_client.get(reverse('dashboard_stats'))
        assert response.status_code == status.HTTP_200_OK

    def test_deactivated_tenant_returns_403(self, api_client, hospital_admin, subscription):
        """Deactivating the tenant → 403 even with a valid subscription."""
        tenant = hospital_admin.tenant
        tenant.is_active = False
        tenant.save()

        api_client.force_authenticate(user=hospital_admin)
        response = api_client.get(reverse('dashboard_stats'))
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_missing_subscription_returns_402(self, api_client, hospital_admin, subscription):
        """No subscription row at all → 402."""
        subscription.delete()

        api_client.force_authenticate(user=hospital_admin)
        response = api_client.get(reverse('dashboard_stats'))
        assert response.status_code == status.HTTP_402_PAYMENT_REQUIRED
