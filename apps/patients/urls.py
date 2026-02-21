from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import PatientViewSet
from .portal_views import PatientPortalViewSet

router = DefaultRouter()
router.register(r'', PatientViewSet, basename='patient')
router.register(r'portal/me', PatientPortalViewSet, basename='patient-portal')

urlpatterns = [
    path('', include(router.urls)),
]
