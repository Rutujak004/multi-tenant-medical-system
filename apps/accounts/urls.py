from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    CustomTokenObtainPairView, LogoutView, UserProfileView,
    DashboardStatsView, StaffListCreateView, StaffDetailView,
    ReceptionistStatsView, DoctorStatsView, LabStatsView,
)

urlpatterns = [
    path('login/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('login/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('logout/', LogoutView.as_view(), name='auth_logout'),
    path('profile/', UserProfileView.as_view(), name='user_profile'),
    path('dashboard/stats/', DashboardStatsView.as_view(), name='dashboard_stats'),
    path('receptionist/stats/', ReceptionistStatsView.as_view(), name='receptionist_stats'),
    path('doctor/stats/', DoctorStatsView.as_view(), name='doctor_stats'),
    path('lab/stats/', LabStatsView.as_view(), name='lab_stats'),
    path('staff/', StaffListCreateView.as_view(), name='staff_list_create'),
    path('staff/<int:pk>/', StaffDetailView.as_view(), name='staff_detail'),
]
