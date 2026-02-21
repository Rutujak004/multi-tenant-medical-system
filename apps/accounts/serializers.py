from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import User


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ('id', 'email', 'first_name', 'last_name', 'full_name', 'role', 'tenant', 'is_active', 'date_joined')
        read_only_fields = ('id', 'tenant', 'date_joined')

    def get_full_name(self, obj):
        return obj.get_full_name()


class StaffCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})
    role = serializers.ChoiceField(choices=[
        (User.Role.DOCTOR, 'Doctor'),
        (User.Role.RECEPTIONIST, 'Receptionist'),
        (User.Role.LAB_TECHNICIAN, 'Lab Technician'),
    ])

    class Meta:
        model = User
        fields = ('email', 'first_name', 'last_name', 'role', 'password')

    def create(self, validated_data):
        from apps.tenants.utils import get_current_tenant
        tenant = get_current_tenant()
        user = User.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            role=validated_data['role'],
            tenant=tenant,
            is_active=True,
        )
        return user

    def to_representation(self, instance):
        return UserSerializer(instance).data


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = user.role
        token['email'] = user.email
        if user.tenant:
            token['tenant_id'] = user.tenant.id
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data['role'] = self.user.role
        data['email'] = self.user.email
        data['first_name'] = self.user.first_name
        data['last_name'] = self.user.last_name
        if self.user.tenant:
            data['tenant_id'] = self.user.tenant.id
            data['tenant_name'] = self.user.tenant.name
        data['redirect_to'] = f"/dashboard/{self.user.role.lower()}"
        return data
