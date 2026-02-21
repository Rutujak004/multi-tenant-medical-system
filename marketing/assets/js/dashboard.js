document.addEventListener('DOMContentLoaded', function () {
    const role = localStorage.getItem('userRole');
    const accessToken = localStorage.getItem('accessToken');

    // 1. Authentication Check
    if (!accessToken) {
        window.location.href = 'login.html';
        return;
    }

    // 2. Sidebar Toggle
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', () => {
            sidebar.classList.toggle('active');
        });
    }

    // 3. Role-Based Navigation Rendering
    renderNavigation(role);

    // 4. Logout Functionality
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.clear();
            window.location.href = 'login.html';
        });
    }

    // 5. Update Profile Info
    const userRoleEl = document.getElementById('displayUserRole');
    if (userRoleEl && role) {
        userRoleEl.innerText = role.replace('_', ' ');
    }
});

function renderNavigation(role) {
    // Show items based on role
    const permissions = {
        'SUPER_ADMIN': ['nav-dashboard', 'nav-tenants', 'nav-plans', 'nav-revenue'],
        'HOSPITAL_ADMIN': ['nav-dashboard', 'nav-staff', 'nav-patients', 'nav-appointments', 'nav-billing'],
        'DOCTOR': ['nav-dashboard', 'nav-patients', 'nav-appointments', 'nav-medical-records'],
        'RECEPTIONIST': ['nav-dashboard', 'nav-patients', 'nav-appointments', 'nav-billing'],
        'LAB_TECHNICIAN': ['nav-dashboard', 'nav-patients', 'nav-lab-reports'],
        'PATIENT': ['nav-dashboard', 'nav-my-appointments', 'nav-my-prescriptions', 'nav-my-reports']
    };

    const visibleItems = permissions[role] || ['nav-dashboard'];

    visibleItems.forEach(itemId => {
        const item = document.getElementById(itemId);
        if (item) {
            item.style.display = 'block';
        }
    });
}
