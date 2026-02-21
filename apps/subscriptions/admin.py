from django.contrib import admin
from .models import SubscriptionPlan, Subscription

@admin.register(SubscriptionPlan)
class SubscriptionPlanAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'price_monthly', 'max_users', 'max_patients', 'is_active')
    prepopulated_fields = {'slug': ('name',)}

@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = ('tenant', 'plan', 'status', 'start_date', 'end_date', 'is_valid')
    list_filter = ('status', 'plan')
    readonly_fields = ('is_valid',)

    def is_valid(self, obj):
        return obj.is_valid
    is_valid.boolean = True
