from rest_framework import serializers
from .models import Invoice, Payment

class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = '__all__'
        read_only_fields = ('id', 'tenant', 'payment_date')

class InvoiceSerializer(serializers.ModelSerializer):
    payments = PaymentSerializer(many=True, read_only=True)
    patient_name = serializers.ReadOnlyField(source='patient.get_full_name')
    paid_amount = serializers.SerializerMethodField()
    balance_amount = serializers.SerializerMethodField()

    class Meta:
        model = Invoice
        fields = ('id', 'patient', 'appointment', 'patient_name', 'amount', 'due_date', 'status', 'description', 'payments', 'paid_amount', 'balance_amount', 'created_at')
        read_only_fields = ('id', 'created_at')

    def get_paid_amount(self, obj):
        return sum(f.amount for f in obj.payments.all())

    def get_balance_amount(self, obj):
        return obj.amount - self.get_paid_amount(obj)
