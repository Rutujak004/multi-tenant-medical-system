from .utils import set_current_tenant, clear_current_tenant

from django.http import JsonResponse
from rest_framework import status

class TenantMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.user.is_authenticated and not request.user.is_superuser:
            tenant = getattr(request.user, 'tenant', None)
            if tenant:
                # 1. Check if tenant is active
                if not tenant.is_active:
                    return JsonResponse({
                        'status': 'error',
                        'code': 403,
                        'message': 'Your clinic account is deactivated. Please contact support.',
                        'errors': None
                    }, status=status.HTTP_403_FORBIDDEN)
                
                # 2. Check subscription
                subscription = getattr(tenant, 'subscription', None)
                if not subscription or not subscription.is_valid:
                    return JsonResponse({
                        'status': 'error',
                        'code': 402,
                        'message': 'Subscription expired or invalid. Please renew to continue.',
                        'errors': None
                    }, status=status.HTTP_402_PAYMENT_REQUIRED)

                set_current_tenant(tenant)
        
        try:
            response = self.get_response(request)
        finally:
            clear_current_tenant()
            
        return response
