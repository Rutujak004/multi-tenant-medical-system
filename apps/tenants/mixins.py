from .utils import set_current_tenant, clear_current_tenant
from rest_framework.exceptions import PermissionDenied, APIException


class PaymentRequired(APIException):
    """HTTP 402 Payment Required – raised when tenant subscription is expired/invalid."""
    status_code = 402
    default_detail = {
        'message': 'Subscription expired or invalid. Please renew to continue.',
        'code': 'payment_required',
    }
    default_code = 'payment_required'


class TenantMixin:
    """
    Mixin for ViewSets/APIViews to enforce tenant context, active status,
    and subscription validity on every request.

    Must be listed BEFORE the view base class, e.g.:
        class MyView(TenantMixin, viewsets.ModelViewSet): ...
    """

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)

        if request.user.is_authenticated and not request.user.is_superuser:
            # Always fetch a fresh tenant row to avoid Django's cached FK.
            user = request.user
            tenant_id = user.tenant_id          # raw FK – no DB hit
            if not tenant_id:
                return

            # Fresh DB fetch so tests (and real requests) always see latest values.
            from apps.tenants.models import Tenant
            try:
                tenant = Tenant.objects.get(pk=tenant_id)
            except Tenant.DoesNotExist:
                raise PermissionDenied({
                    'message': 'Tenant not found.',
                    'code': 'tenant_not_found',
                })

            # 1. Tenant must be active.
            if not tenant.is_active:
                raise PermissionDenied({
                    'message': 'Your clinic account is deactivated. Please contact support.',
                    'code': 'account_deactivated',
                })

            # 2. Subscription must be valid (fresh lookup to bypass object cache).
            try:
                from apps.subscriptions.models import Subscription
                subscription = Subscription.objects.get(tenant=tenant)
                if not subscription.is_valid:
                    raise PaymentRequired()
            except Subscription.DoesNotExist:
                raise PaymentRequired()

            set_current_tenant(tenant)

    def finalize_response(self, request, response, *args, **kwargs):
        clear_current_tenant()
        return super().finalize_response(request, response, *args, **kwargs)
