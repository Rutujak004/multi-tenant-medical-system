/**
 * MediFlow API Service
 * Centralized service for all backend communication
 */

const API_CONFIG = {
    BASE_URL: 'http://127.0.0.1:8000/api/v1',
    LOGIN_URL: '/accounts/login/',
    REFRESH_URL: '/accounts/token/refresh/',
};

/**
 * Core Request Helper
 * Automatically handles JWT headers and 401 redirection
 */
async function apiRequest(endpoint, options = {}) {
    const token = localStorage.getItem('accessToken');

    const isFormData = options.body instanceof FormData;
    let body = options.body;

    if (body && !isFormData && typeof body === 'object') {
        body = JSON.stringify(body);
    }

    const headers = {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token && { 'Authorization': `Bearer ${token}` }),
        ...options.headers
    };

    const config = { ...options, headers, body };

    try {
        const response = await fetch(`${API_CONFIG.BASE_URL}${endpoint}`, config);

        // Handle Token Expiry / Unauthorized (ignore for login endpoint)
        if (response.status === 401 && !endpoint.includes(API_CONFIG.LOGIN_URL)) {
            console.warn('Session expired. Redirecting to login...');
            localStorage.clear();
            if (!window.location.pathname.includes('login.html')) {
                window.location.href = 'login.html';
            }
            return null;
        }

        // Handle empty responses (e.g. 204, 205)
        if (response.status === 204 || response.status === 205) {
            return { success: true };
        }

        const data = await response.json();

        if (!response.ok) {
            const error = new Error(data.detail || data.message || 'API Request Failed');
            error.status = response.status;
            error.data = data;
            throw error;
        }

        return data;
    } catch (err) {
        console.error(`API Error [${endpoint}]:`, err);
        throw err;
    }
}

/**
 * Reusable Service Functions
 */
const ApiService = {
    // ── Auth ──────────────────────────────────────────────────────────────────
    loginUser: async (email, password) => {
        return apiRequest(API_CONFIG.LOGIN_URL, {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
    },

    registerHospital: async (hospitalData) => {
        return apiRequest('/tenants/register/', {
            method: 'POST',
            body: JSON.stringify(hospitalData)
        });
    },

    // ── Dashboard ─────────────────────────────────────────────────────────────
    getDashboardStats: async (params = '') => {
        return apiRequest(`/accounts/dashboard/stats/${params}`);
    },

    getReceptionistStats: async (params = '') => {
        return apiRequest(`/accounts/receptionist/stats/${params}`);
    },

    getDoctorStats: async (params = '') => {
        return apiRequest(`/accounts/doctor/stats/${params}`);
    },

    getLabStats: async (params = '') => {
        return apiRequest(`/accounts/lab/stats/${params}`);
    },

    updateAppointmentStatus: async (id, status) => {
        return apiRequest(`/appointments/${id}/`, {
            method: 'PATCH',
            body: JSON.stringify({ status })
        });
    },

    // ── Staff ─────────────────────────────────────────────────────────────────
    getStaff: async (params = '') => {
        return apiRequest(`/accounts/staff/${params}`);
    },

    createStaff: async (staffData) => {
        return apiRequest('/accounts/staff/', {
            method: 'POST',
            body: JSON.stringify(staffData)
        });
    },

    deactivateStaff: async (id) => {
        return apiRequest(`/accounts/staff/${id}/`, {
            method: 'DELETE'
        });
    },

    // ── Patients ──────────────────────────────────────────────────────────────
    getPatients: async (params = '') => {
        return apiRequest(`/patients/${params}`);
    },

    createPatient: async (patientData) => {
        return apiRequest('/patients/', {
            method: 'POST',
            body: JSON.stringify(patientData)
        });
    },

    getPatient: async (id) => {
        return apiRequest(`/patients/${id}/`);
    },

    // ── Appointments ──────────────────────────────────────────────────────────
    getAppointments: async (params = '') => {
        return apiRequest(`/appointments/${params}`);
    },

    createAppointment: async (appointmentData) => {
        return apiRequest('/appointments/', {
            method: 'POST',
            body: JSON.stringify(appointmentData)
        });
    },

    // ── Billing ───────────────────────────────────────────────────────────────
    getInvoices: async (params = '') => {
        return apiRequest(`/billing/invoices/${params}`);
    },

    createInvoice: async (invoiceData) => {
        return apiRequest('/billing/invoices/', {
            method: 'POST',
            body: JSON.stringify(invoiceData)
        });
    },

    // ── Medical Records ───────────────────────────────────────────────────────
    getMedicalRecords: async (params = '') => {
        return apiRequest(`/medical-records/records/${params}`);
    },

    createMedicalRecord: async (recordData) => {
        return apiRequest('/medical-records/records/', {
            method: 'POST',
            body: JSON.stringify(recordData)
        });
    },

    createPrescription: async (prescriptionData) => {
        return apiRequest('/medical-records/prescriptions/', {
            method: 'POST',
            body: JSON.stringify(prescriptionData)
        });
    },

    createLabReport: async (reportData) => {
        return apiRequest('/medical-records/lab-reports/', {
            method: 'POST',
            body: JSON.stringify(reportData)
        });
    },

    getLabReports: async (params = '') => {
        return apiRequest(`/medical-records/lab-reports/${params}`);
    },

    updateLabReport: async (id, formData) => {
        return apiRequest(`/medical-records/lab-reports/${id}/`, {
            method: 'PATCH',
            body: formData
        });
    },

    // ── Patient Portal ────────────────────────────────────────────────────────
    getPatientReports: async () => {
        return apiRequest('/patients/portal/me/lab_reports/');
    },

    getPatientPrescriptions: async () => {
        return apiRequest('/patients/portal/me/prescriptions/');
    },

    getPatientAppointments: async () => {
        return apiRequest('/patients/portal/me/appointments/');
    },

    // ── Super Admin ───────────────────────────────────────────────────────────
    getSuperAdminStats: async () => {
        return apiRequest('/subscriptions/dashboard/stats/');
    },

    toggleTenantStatus: async (id, action) => {
        return apiRequest(`/subscriptions/tenants/${id}/toggle-status/`, {
            method: 'POST',
            body: JSON.stringify({ action })
        });
    },

    getSubscriptionPlans: async () => {
        return apiRequest('/subscriptions/plans/');
    },

    createSubscriptionPlan: async (planData) => {
        return apiRequest('/subscriptions/plans/', {
            method: 'POST',
            body: JSON.stringify(planData)
        });
    },

    impersonateTenant: async (id) => {
        return apiRequest(`/subscriptions/tenants/${id}/impersonate/`, {
            method: 'POST'
        });
    }
};

// Export to window for vanilla JS usage
window.ApiService = ApiService;
window.apiRequest = apiRequest;
