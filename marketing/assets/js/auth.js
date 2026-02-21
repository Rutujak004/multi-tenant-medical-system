document.addEventListener('DOMContentLoaded', function () {
    const loginForm = document.getElementById('loginForm');
    const togglePassword = document.getElementById('togglePassword');
    const passwordInput = document.getElementById('password');
    const errorMessage = document.getElementById('errorMessage');
    const btnText = document.getElementById('btnText');
    const btnLoader = document.getElementById('btnLoader');

    // 1. Password Visibility Toggle
    togglePassword.addEventListener('click', function () {
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);
        this.querySelector('i').classList.toggle('fa-eye');
        this.querySelector('i').classList.toggle('fa-eye-slash');
    });

    // 2. Form Submission
    loginForm.addEventListener('submit', async function (e) {
        e.preventDefault();

        // Basic Validation
        if (!loginForm.checkValidity()) {
            e.stopPropagation();
            loginForm.classList.add('was-validated');
            return;
        }

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        // UI State: Loading
        btnText.innerText = 'Authenticating...';
        btnLoader.classList.remove('d-none');
        errorMessage.style.display = 'none';

        try {
            // Use Centralized API Service
            const data = await ApiService.loginUser(email, password);

            if (data) {
                // Store tokens and role
                localStorage.setItem('accessToken', data.access);
                localStorage.setItem('refreshToken', data.refresh);
                localStorage.setItem('userRole', data.role);
                localStorage.setItem('userEmail', data.email);
                localStorage.setItem('firstName', data.first_name || '');
                localStorage.setItem('lastName', data.last_name || '');
                localStorage.setItem('tenantName', data.tenant_name || '');

                // Redirect based on role
                redirectUser(data.role);
            }
        } catch (error) {
            console.error('Login error:', error);
            showError(error.message || 'Login failed. Please check your credentials.');
        } finally {
            btnText.innerText = 'Sign In';
            btnLoader.classList.add('d-none');
        }
    });

    function showError(msg) {
        errorMessage.innerText = msg;
        errorMessage.style.display = 'block';
    }

    function redirectUser(role) {
        const roleMap = {
            'SUPER_ADMIN': 'superadmin.html',
            'HOSPITAL_ADMIN': 'admin.html',
            'DOCTOR': 'doctor.html',
            'RECEPTIONIST': 'receptionist.html',
            'LAB_TECHNICIAN': 'lab.html',
            'PATIENT': 'patient.html'
        };

        const target = roleMap[role] || 'index.html';
        window.location.href = target;
    }
});
