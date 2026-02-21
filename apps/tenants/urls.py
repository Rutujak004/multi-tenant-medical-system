from django.urls import path
from .views import RegisterHospitalView
from .public_views import PublicStatsView

urlpatterns = [
    path('register/', RegisterHospitalView.as_view(), name='hospital_register'),
    path('public-stats/', PublicStatsView.as_view(), name='public_stats'),
]
