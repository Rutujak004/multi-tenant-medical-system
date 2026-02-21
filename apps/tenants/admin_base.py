from django.contrib import admin
from .utils import get_current_tenant

class TenantFilterAdmin(admin.ModelAdmin):
    """
    Base Admin class to ensure data is filtered by tenant in the admin panel.
    """
    def get_queryset(self, request):
        qs = super().get_queryset(request)
        tenant = get_current_tenant()
        if tenant:
            return qs.filter(tenant=tenant)
        return qs

    def save_model(self, request, obj, form, change):
        if not obj.tenant_id:
            tenant = get_current_tenant()
            if tenant:
                obj.tenant = tenant
        super().save_model(request, obj, form, change)
