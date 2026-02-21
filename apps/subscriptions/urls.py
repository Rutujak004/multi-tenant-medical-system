from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import SubscriptionPlanViewSet, SuperAdminDashboardView, TenantActivationView, ImpersonateTenantView

router = DefaultRouter()
router.register(r'plans', SubscriptionPlanViewSet, basename='subscriptionplan')

urlpatterns = [
    path('', include(router.urls)),
    path('dashboard/stats/', SuperAdminDashboardView.as_view(), name='superadmin_dashboard'),
    path('tenants/<int:tenant_id>/toggle-status/', TenantActivationView.as_view(), name='tenant_toggle_status'),
    path('tenants/<int:tenant_id>/impersonate/', ImpersonateTenantView.as_view(), name='tenant_impersonate'),
]
