/**
 * MediFlow Hospital Admin Dashboard
 * Full dynamic data integration with premium UX
 */

// ─── State ───────────────────────────────────────────────────────────────────
const State = {
    currentSection: 'dashboard',
    stats: null,
    staffCurrentRole: '',
    apptCurrentStatus: '',
    invoiceCurrentStatus: '',
    patientPage: 1,
    patientSearch: '',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
}

function formatDate(isoString) {
    if (!isoString) return '—';
    return new Date(isoString).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(isoString) {
    if (!isoString) return '—';
    return new Date(isoString).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function getInitials(name) {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

function avatarColor(name) {
    const colors = [
        'linear-gradient(135deg,#4F46E5,#818CF8)',
        'linear-gradient(135deg,#10B981,#34D399)',
        'linear-gradient(135deg,#F59E0B,#FCD34D)',
        'linear-gradient(135deg,#F43F5E,#FB7185)',
        'linear-gradient(135deg,#8B5CF6,#A78BFA)',
        'linear-gradient(135deg,#0EA5E9,#38BDF8)',
    ];
    let hash = 0;
    for (let c of name) hash = c.charCodeAt(0) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('appToast');
    const msg = document.getElementById('toastMessage');
    toast.className = `toast align-items-center text-white border-0 bg-${type === 'success' ? 'success' : 'danger'}`;
    msg.textContent = message;
    new bootstrap.Toast(toast, { delay: 3500 }).show();
}

function setEl(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

function animateNumber(id, target, prefix = '', suffix = '') {
    const el = document.getElementById(id);
    if (!el) return;
    const duration = 800;
    const startNum = 0;
    const startTime = performance.now();
    function update(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(startNum + (target - startNum) * eased);
        el.textContent = prefix + current.toLocaleString() + suffix;
        if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
}

function renderPagination(totalCount, pageSize, currentPage, onPageChange, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const totalPages = Math.ceil(totalCount / pageSize);
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    let html = `
        <button class="btn btn-sm btn-light rounded-pill px-3" ${currentPage === 1 ? 'disabled' : ''} onclick="${onPageChange}(${currentPage - 1})">Prev</button>
    `;

    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= currentPage - 1 && i <= currentPage + 1)) {
            html += `
                <button class="btn btn-sm ${i === currentPage ? 'btn-primary' : 'btn-light'} rounded-circle" style="width:32px;height:32px;padding:0;" onclick="${onPageChange}(${i})">${i}</button>
            `;
        } else if (i === currentPage - 2 || i === currentPage + 2) {
            html += `<span class="text-muted">...</span>`;
        }
    }

    html += `
        <button class="btn btn-sm btn-light rounded-pill px-3" ${currentPage === totalPages ? 'disabled' : ''} onclick="${onPageChange}(${currentPage + 1})">Next</button>
    `;

    container.innerHTML = html;
}

window.changePatientPage = (page) => {
    State.patientPage = page;
    loadPatients();
};

// ─── Section Navigation ───────────────────────────────────────────────────────
function showSection(name) {
    const sections = ['dashboard', 'staff', 'patients', 'appointments', 'billing'];
    sections.forEach(s => {
        const el = document.getElementById(`section-${s}`);
        if (el) el.style.display = s === name ? 'block' : 'none';
    });

    // Update sidebar active state
    document.querySelectorAll('#sidebar ul li').forEach(li => li.classList.remove('active'));
    const navMap = { dashboard: 'nav-dashboard', staff: 'nav-staff', patients: 'nav-patients', appointments: 'nav-appointments', billing: 'nav-billing' };
    const navEl = document.getElementById(navMap[name]);
    if (navEl) navEl.closest('li').classList.add('active');

    // Update page title
    const titles = { dashboard: 'Dashboard Overview', staff: 'Medical Staff', patients: 'Patients', appointments: 'Appointments', billing: 'Billing & Finance' };
    setEl('pageTitle', titles[name] || 'Dashboard');

    State.currentSection = name;

    // Load section data
    if (name === 'staff') loadStaff();
    if (name === 'patients') loadPatients();
    if (name === 'appointments') loadAppointments();
    if (name === 'billing') loadBilling();
}

// ─── Auth & Init ──────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('accessToken');
    const role = localStorage.getItem('userRole');

    if (!token) { window.location.href = 'login.html'; return; }
    if (role && role !== 'HOSPITAL_ADMIN') { window.location.href = 'login.html'; return; }

    // Set greeting
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
    setEl('greetingTime', greeting);

    // Set date
    setEl('pageDate', new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));

    // Set user info from localStorage
    const firstName = localStorage.getItem('firstName') || '';
    const lastName = localStorage.getItem('lastName') || '';
    const email = localStorage.getItem('userEmail') || '';
    const tenantName = localStorage.getItem('tenantName') || 'Your Hospital';
    const fullName = [firstName, lastName].filter(Boolean).join(' ') || 'Admin';

    setEl('welcomeName', fullName);
    setEl('navUserName', fullName);
    setEl('dropUserName', fullName);
    setEl('dropUserEmail', email);
    setEl('sidebarHospitalName', tenantName);

    const initials = getInitials(fullName);
    const navAvatar = document.getElementById('navAvatar');
    if (navAvatar) {
        navAvatar.textContent = initials;
        navAvatar.style.background = avatarColor(fullName);
    }

    // Sidebar toggle
    document.getElementById('sidebarToggle')?.addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('active');
    });

    // Logout
    ['logoutBtn', 'navLogout'].forEach(id => {
        document.getElementById(id)?.addEventListener('click', e => {
            e.preventDefault();
            localStorage.clear();
            window.location.href = 'login.html';
        });
    });

    // Load dashboard stats
    await loadDashboardStats();

    // Wire up Add Staff
    document.getElementById('addStaffBtn')?.addEventListener('click', handleAddStaff);

    // Wire up Add Patient
    document.getElementById('addPatientBtn')?.addEventListener('click', handleAddPatient);

    // Staff filter tabs
    document.querySelectorAll('.staff-filter').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.staff-filter').forEach(b => {
                b.classList.remove('btn-primary', 'active');
                b.classList.add('btn-light');
            });
            btn.classList.add('btn-primary', 'active');
            btn.classList.remove('btn-light');
            State.staffCurrentRole = btn.dataset.role;
            loadStaff();
        });
    });

    // Appointment filter tabs
    document.querySelectorAll('.appt-filter').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.appt-filter').forEach(b => {
                b.classList.remove('btn-primary', 'active');
                b.classList.add('btn-light');
            });
            btn.classList.add('btn-primary', 'active');
            btn.classList.remove('btn-light');
            State.apptCurrentStatus = btn.dataset.status;
            loadAppointments();
        });
    });

    // Invoice filter tabs
    document.querySelectorAll('.invoice-filter').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.invoice-filter').forEach(b => {
                b.classList.remove('btn-primary', 'active');
                b.classList.add('btn-light');
            });
            btn.classList.add('btn-primary', 'active');
            btn.classList.remove('btn-light');
            State.invoiceCurrentStatus = btn.dataset.status;
            loadBilling();
        });
    });

    // Patient search
    let searchTimeout;
    document.getElementById('patientSearch')?.addEventListener('input', e => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            State.patientSearch = e.target.value;
            State.patientPage = 1;
            loadPatients();
        }, 400);
    });

    // Chart Toggle
    document.querySelectorAll('.btn-group .btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const isRevenue = btn.textContent.trim() === 'Revenue';
            renderTrendsChart(State.stats?.trends, isRevenue ? 'revenue' : 'appointments');
            btn.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });

    // Notif Button
    document.getElementById('notifBtn')?.addEventListener('click', () => {
        showToast('You have no new notifications.', 'info');
        document.getElementById('notifDot')?.classList.add('d-none');
    });

    // Hospital Info
    document.querySelector('a[href="#"] .fa-hospital')?.parentElement?.addEventListener('click', (e) => {
        e.preventDefault();
        const tenant = localStorage.getItem('tenantName') || 'MediFlow Hospital';
        showToast(`Hospital: ${tenant}\nSubscription: Premium Plan\nStatus: Active`, 'info');
    });
});

// ─── Dashboard Stats ──────────────────────────────────────────────────────────
async function loadDashboardStats() {
    try {
        const localDate = new Date().toISOString().split('T')[0];
        const data = await ApiService.getDashboardStats(`?date=${localDate}`);
        State.stats = data;

        // Stat cards
        animateNumber('statTotalPatients', data.patients.total);
        animateNumber('statTodayAppts', data.appointments.today);
        document.getElementById('statWeeklyRevenue').textContent = formatCurrency(data.revenue.weekly);
        animateNumber('statPendingInvoices', data.revenue.pending_invoices);

        // Sub-labels
        setEl('newPatientsThisMonth', data.patients.new_this_month);
        setEl('completedAppts', data.appointments.completed);
        setEl('pendingAmount', data.revenue.pending_amount.toLocaleString());

        // Banner
        setEl('bannerTodayAppt', data.appointments.today);
        setEl('bannerPendingInv', data.revenue.pending_invoices);
        setEl('bannerDoctors', data.staff.total_doctors);

        // Sidebar badges
        setEl('patientCountBadge', data.patients.total);
        setEl('apptCountBadge', data.appointments.pending);
        setEl('staffCountBadge', data.staff.total_staff);

        // Insights
        const totalAppts = data.appointments.completed + data.appointments.pending + data.appointments.today;
        const completionPct = totalAppts > 0 ? Math.round((data.appointments.completed / totalAppts) * 100) : 0;
        setEl('apptCompletionPct', completionPct + '%');
        setTimeout(() => {
            const bar = document.getElementById('apptCompletionBar');
            if (bar) bar.style.width = completionPct + '%';
        }, 300);

        const totalRevenue = data.revenue.monthly + data.revenue.pending_amount;
        const collectionPct = totalRevenue > 0 ? Math.round((data.revenue.monthly / totalRevenue) * 100) : 0;
        setEl('invoiceCollectionPct', collectionPct + '%');
        setTimeout(() => {
            const bar = document.getElementById('invoiceCollectionBar');
            if (bar) bar.style.width = collectionPct + '%';
        }, 500);

        setEl('insightMonthlyRevenue', formatCurrency(data.revenue.monthly));
        setEl('insightPendingAmount', formatCurrency(data.revenue.pending_amount));
        setEl('insightTotalStaff', data.staff.total_staff);

        // Billing section cards
        setEl('billingMonthlyRevenue', formatCurrency(data.revenue.monthly));
        setEl('billingPendingCount', data.revenue.pending_invoices);
        setEl('billingPendingAmount', formatCurrency(data.revenue.pending_amount));

        // Recent appointments table
        renderRecentAppointments(data.recent_appointments);

        // Render Trends Chart
        renderTrendsChart(data.trends);

        // Staff preview
        loadStaffPreview();

    } catch (err) {
        console.error('Dashboard stats error:', err);
        // Show empty state gracefully
        ['statTotalPatients', 'statTodayAppts', 'statWeeklyRevenue', 'statPendingInvoices'].forEach(id => {
            setEl(id, '—');
        });
    }
}

let dashboardChart = null;
function renderTrendsChart(trends, type = 'revenue') {
    const ctx = document.getElementById('dashboardChart')?.getContext('2d');
    if (!ctx || !trends) return;

    if (dashboardChart) dashboardChart.destroy();

    const labels = trends.map(t => t.date);

    let dataset;
    if (type === 'revenue') {
        dataset = {
            label: 'Daily Revenue ($)',
            data: trends.map(t => t.revenue),
            borderColor: '#4F46E5',
            backgroundColor: 'rgba(79, 70, 229, 0.1)',
            borderWidth: 3,
            tension: 0.4,
            fill: true,
            pointBackgroundColor: '#fff',
            pointBorderColor: '#4F46E5',
            pointRadius: 4,
            pointHoverRadius: 6
        };
    } else {
        dataset = {
            label: 'Daily Appointments',
            data: trends.map(t => t.appointments),
            borderColor: '#10B981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            borderWidth: 3,
            tension: 0.4,
            fill: true,
            pointBackgroundColor: '#fff',
            pointBorderColor: '#10B981',
            pointRadius: 4,
            pointHoverRadius: 6
        };
    }

    dashboardChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [dataset]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: { usePointStyle: true, font: { family: 'Outfit', size: 12, weight: '500' } }
                },
                tooltip: {
                    padding: 12,
                    backgroundColor: '#1E293B',
                    titleFont: { family: 'Outfit', size: 13, weight: '600' },
                    bodyFont: { family: 'Outfit', size: 12 },
                    cornerRadius: 8,
                    displayColors: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: '#F1F5F9' },
                    ticks: {
                        callback: value => type === 'revenue' ? '$' + value : value,
                        font: { family: 'Outfit' }
                    }
                },
                x: {
                    grid: { display: false },
                    ticks: { font: { family: 'Outfit' } }
                }
            }
        }
    });
}

function renderRecentAppointments(appointments) {
    const tbody = document.getElementById('recentAppointmentsBody');
    if (!tbody) return;

    if (!appointments || appointments.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center py-5 text-muted">
            <i class="fas fa-calendar-times fa-2x mb-2 d-block opacity-25"></i>No recent appointments
        </td></tr>`;
        return;
    }

    tbody.innerHTML = appointments.map(a => `
        <tr onclick="viewAppointment(${a.id})" style="cursor:pointer;">
            <td>
                <div class="d-flex align-items-center gap-3">
                    <div class="avatar" style="background:${avatarColor(a.patient_name)};">${getInitials(a.patient_name)}</div>
                    <span class="fw-600" style="font-weight:600;">${a.patient_name}</span>
                </div>
            </td>
            <td class="text-muted">${a.doctor_name}</td>
            <td class="text-muted">${formatDateTime(a.start_time)}</td>
            <td><span class="badge-status badge-${a.status}">${a.status.replace('_', ' ')}</span></td>
        </tr>
    `).join('');
}

window.viewAppointment = async (id) => {
    try {
        const appts = State.stats?.recent_appointments || [];
        const a = appts.find(item => item.id === id);
        if (a) {
            showToast(`Appointment Details:\nPatient: ${a.patient_name}\nDoctor: ${a.doctor_name}\nTime: ${formatDateTime(a.start_time)}\nReason: ${a.reason || 'Routine Checkup'}`, 'info');
        }
    } catch (err) { }
};

// ─── Staff ────────────────────────────────────────────────────────────────────
async function loadStaffPreview() {
    try {
        const data = await ApiService.getStaff('?limit=5');
        const tbody = document.getElementById('staffPreviewBody');
        if (!tbody) return;
        renderStaffRows(data.results || data, tbody, 5);
    } catch (err) {
        const tbody = document.getElementById('staffPreviewBody');
        if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-muted">Could not load staff data</td></tr>`;
    }
}

async function loadStaff() {
    const tbody = document.getElementById('staffTableBody');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-muted"><div class="spinner-border spinner-border-sm text-primary me-2"></div>Loading...</td></tr>`;

    try {
        const params = State.staffCurrentRole ? `?role=${State.staffCurrentRole}` : '';
        const data = await ApiService.getStaff(params);
        const staff = data.results || data;
        renderStaffRows(staff, tbody, null);
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-danger">Failed to load staff. Please try again.</td></tr>`;
    }
}

function renderStaffRows(staff, tbody, limit) {
    const items = limit ? staff.slice(0, limit) : staff;

    if (!items || items.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-muted">
            <i class="fas fa-users fa-2x mb-2 d-block opacity-25"></i>No staff members found
        </td></tr>`;
        return;
    }

    const roleLabels = { DOCTOR: 'Doctor', RECEPTIONIST: 'Receptionist', LAB_TECHNICIAN: 'Lab Technician' };
    const roleBadge = { DOCTOR: 'badge-doctor', RECEPTIONIST: 'badge-receptionist', LAB_TECHNICIAN: 'badge-lab_technician' };

    tbody.innerHTML = items.map(s => {
        const name = s.full_name || `${s.first_name} ${s.last_name}`;
        return `
        <tr>
            <td>
                <div class="d-flex align-items-center gap-3">
                    <div class="avatar" style="background:${avatarColor(name)};">${getInitials(name)}</div>
                    <div>
                        <span class="fw-600 d-block" style="font-weight:600;">${name}</span>
                        <span class="text-muted" style="font-size:.8rem;">${s.email}</span>
                    </div>
                </div>
            </td>
            <td><span class="badge-status ${roleBadge[s.role] || 'badge-scheduled'}">${roleLabels[s.role] || s.role}</span></td>
            <td class="text-muted" style="font-size:.85rem;">${s.email}</td>
            <td class="text-muted" style="font-size:.85rem;">${formatDate(s.date_joined)}</td>
            <td><span class="badge-status badge-completed">Active</span></td>
            <td class="text-end pe-4">
                <div class="d-flex justify-content-end gap-2">
                    <button class="btn btn-sm btn-light rounded-pill px-3" onclick="viewStaff(${s.id})" style="font-size:.75rem;">
                        <i class="fas fa-eye me-1 text-primary"></i>View
                    </button>
                    <button class="btn btn-sm btn-light rounded-pill px-3" onclick="deactivateStaff(${s.id}, '${name}')" style="font-size:.75rem;">
                        <i class="fas fa-ban me-1 text-danger"></i>Deactivate
                    </button>
                </div>
            </td>
        </tr>`;
    }).join('');
}

window.viewStaff = async (id) => {
    try {
        const params = id ? id + '/' : '';
        const s = await ApiService.getStaff(params);
        const name = s.full_name || `${s.first_name} ${s.last_name}`;
        showToast(`Staff: ${name}\nRole: ${s.role}\nEmail: ${s.email}\nJoined: ${formatDate(s.date_joined)}`, 'info');
    } catch (err) {
        showToast('Failed to load staff details.', 'danger');
    }
};

async function handleAddStaff() {
    const btn = document.getElementById('addStaffBtn');
    const loader = document.getElementById('addStaffBtnLoader');
    const errEl = document.getElementById('addStaffError');
    errEl.classList.add('d-none');

    const payload = {
        first_name: document.getElementById('staffFirstName').value.trim(),
        last_name: document.getElementById('staffLastName').value.trim(),
        email: document.getElementById('staffEmail').value.trim(),
        role: document.getElementById('staffRole').value,
        password: document.getElementById('staffPassword').value,
    };

    if (!payload.first_name || !payload.email || !payload.role || !payload.password) {
        errEl.textContent = 'Please fill in all required fields.';
        errEl.classList.remove('d-none');
        return;
    }

    btn.disabled = true;
    loader.classList.remove('d-none');

    try {
        await ApiService.createStaff(payload);
        bootstrap.Modal.getInstance(document.getElementById('addStaffModal')).hide();
        showToast('Staff member added successfully!', 'success');
        // Clear form
        ['staffFirstName', 'staffLastName', 'staffEmail', 'staffPassword'].forEach(id => {
            document.getElementById(id).value = '';
        });
        document.getElementById('staffRole').value = '';
        loadStaff();
        loadDashboardStats();
    } catch (err) {
        const msg = err.data ? Object.values(err.data).flat().join(' ') : err.message;
        errEl.textContent = msg || 'Failed to add staff member.';
        errEl.classList.remove('d-none');
    } finally {
        btn.disabled = false;
        loader.classList.add('d-none');
    }
}

async function deactivateStaff(id, name) {
    if (!confirm(`Deactivate ${name}? They will lose access to the system.`)) return;
    try {
        await ApiService.deactivateStaff(id);
        showToast(`${name} has been deactivated.`, 'success');
        loadStaff();
        loadDashboardStats();
    } catch (err) {
        showToast('Failed to deactivate staff member.', 'danger');
    }
}

// ─── Patients ─────────────────────────────────────────────────────────────────
async function loadPatients() {
    const tbody = document.getElementById('patientsTableBody');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-muted"><div class="spinner-border spinner-border-sm text-primary me-2"></div>Loading...</td></tr>`;

    try {
        const params = new URLSearchParams();
        if (State.patientSearch) params.set('search', State.patientSearch);
        params.set('page', State.patientPage);

        const data = await ApiService.getPatients('?' + params.toString());
        const patients = data.results || data;
        const count = data.count || patients.length;

        setEl('patientsPaginationInfo', `Showing ${patients.length} of ${count} patients`);

        if (!patients || patients.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-muted">
                <i class="fas fa-user-times fa-2x mb-2 d-block opacity-25"></i>No patients found
            </td></tr>`;
            return;
        }

        tbody.innerHTML = patients.map(p => {
            const name = `${p.first_name} ${p.last_name}`;
            return `
            <tr>
                <td>
                    <div class="d-flex align-items-center gap-3">
                        <div class="avatar" style="background:${avatarColor(name)};">${getInitials(name)}</div>
                        <span class="fw-600" style="font-weight:600;">${name}</span>
                    </div>
                </td>
                <td class="text-muted">${p.phone || '—'}</td>
                <td class="text-muted">${formatDate(p.date_of_birth)}</td>
                <td class="text-muted" style="font-size:.85rem;">${p.email || '—'}</td>
                <td class="text-muted">${formatDate(p.created_at)}</td>
                <td class="text-end pe-4">
                    <button class="btn btn-sm btn-light rounded-pill px-3" onclick="viewPatient(${p.id})" style="font-size:.75rem;">
                        <i class="fas fa-eye me-1 text-primary"></i>View
                    </button>
                </td>
            </tr>`;
        }).join('');

        renderPagination(count, 10, State.patientPage, 'changePatientPage', 'patientsPagination');

    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-danger">Failed to load patients.</td></tr>`;
    }
}

window.viewPatient = async (id) => {
    try {
        const p = await ApiService.getPatient(id);
        const name = `${p.first_name} ${p.last_name}`;
        showToast(`Patient: ${name}\nPhone: ${p.phone || 'N/A'}\nEmail: ${p.email || 'N/A'}`, 'info');
    } catch (err) {
        showToast('Failed to load patient details.', 'danger');
    }
};

async function handleAddPatient() {
    const btn = document.getElementById('addPatientBtn');
    const loader = document.getElementById('addPatientBtnLoader');
    const errEl = document.getElementById('addPatientError');
    errEl.classList.add('d-none');

    const payload = {
        first_name: document.getElementById('patientFirstName').value.trim(),
        last_name: document.getElementById('patientLastName').value.trim(),
        email: document.getElementById('patientEmail').value.trim(),
        phone: document.getElementById('patientPhone').value.trim(),
        date_of_birth: document.getElementById('patientDOB').value,
        address: document.getElementById('patientAddress').value.trim(),
    };

    if (!payload.first_name || !payload.last_name) {
        errEl.textContent = 'First name and last name are required.';
        errEl.classList.remove('d-none');
        return;
    }

    btn.disabled = true;
    loader.classList.remove('d-none');

    try {
        await ApiService.createPatient(payload);
        bootstrap.Modal.getInstance(document.getElementById('addPatientModal')).hide();
        showToast('Patient registered successfully!', 'success');
        ['patientFirstName', 'patientLastName', 'patientEmail', 'patientPhone', 'patientDOB', 'patientAddress'].forEach(id => {
            document.getElementById(id).value = '';
        });
        loadPatients();
        loadDashboardStats();
    } catch (err) {
        const msg = err.data ? Object.values(err.data).flat().join(' ') : err.message;
        errEl.textContent = msg || 'Failed to register patient.';
        errEl.classList.remove('d-none');
    } finally {
        btn.disabled = false;
        loader.classList.add('d-none');
    }
}

// ─── Appointments ─────────────────────────────────────────────────────────────
async function loadAppointments() {
    const tbody = document.getElementById('appointmentsTableBody');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-5 text-muted"><div class="spinner-border spinner-border-sm text-primary me-2"></div>Loading...</td></tr>`;

    try {
        const params = State.apptCurrentStatus ? `?status=${State.apptCurrentStatus}` : '';
        const data = await ApiService.getAppointments(params);
        const appts = data.results || data;

        if (!appts || appts.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-center py-5 text-muted">
                <i class="fas fa-calendar-times fa-2x mb-2 d-block opacity-25"></i>No appointments found
            </td></tr>`;
            return;
        }

        tbody.innerHTML = appts.map(a => {
            const patientName = a.patient_name || (a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : '—');
            const doctorName = a.doctor_name || (a.doctor ? a.doctor.full_name : '—');
            return `
            <tr>
                <td>
                    <div class="d-flex align-items-center gap-3">
                        <div class="avatar" style="background:${avatarColor(patientName)};width:36px;height:36px;font-size:.75rem;">${getInitials(patientName)}</div>
                        <span class="fw-600" style="font-weight:600;">${patientName}</span>
                    </div>
                </td>
                <td class="text-muted">${doctorName}</td>
                <td class="text-muted">${formatDateTime(a.start_time)}</td>
                <td class="text-muted" style="font-size:.85rem;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${a.reason || '—'}</td>
                <td>
                    <div class="d-flex align-items-center gap-2">
                       <span class="badge-status badge-${a.status}">${a.status.replace('_', ' ')}</span>
                       <button class="btn btn-sm btn-light rounded-circle" style="width:28px;height:28px;padding:0;" onclick="viewAppointmentDetail(${a.id})"><i class="fas fa-eye text-primary" style="font-size:0.75rem;"></i></button>
                    </div>
                </td>
            </tr>`;
        }).join('');

    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-5 text-danger">Failed to load appointments.</td></tr>`;
    }
}

window.viewAppointmentDetail = async (id) => {
    try {
        const a = await ApiService.apiRequest(`/appointments/${id}/`);
        const pName = a.patient_name || (a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : 'Patient');
        const dName = a.doctor_name || (a.doctor ? a.doctor.full_name : 'Doctor');
        showToast(`Appointment Details:\nPatient: ${pName}\nDoctor: ${dName}\nTime: ${formatDateTime(a.start_time)}\nReason: ${a.reason || 'N/A'}`, 'info');
    } catch (err) {
        showToast('Failed to load appointment details.', 'danger');
    }
};

// ─── Billing ──────────────────────────────────────────────────────────────────
async function loadBilling() {
    const tbody = document.getElementById('invoicesTableBody');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-5 text-muted"><div class="spinner-border spinner-border-sm text-primary me-2"></div>Loading...</td></tr>`;

    try {
        const params = State.invoiceCurrentStatus ? `?status=${State.invoiceCurrentStatus}` : '';
        const data = await ApiService.getInvoices(params);
        const invoices = data.results || data;

        if (!invoices || invoices.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-center py-5 text-muted">
                <i class="fas fa-file-invoice fa-2x mb-2 d-block opacity-25"></i>No invoices found
            </td></tr>`;
            return;
        }

        const statusBadge = { pending: 'badge-scheduled', paid: 'badge-completed', cancelled: 'badge-cancelled' };

        tbody.innerHTML = invoices.map(inv => {
            const patientName = inv.patient_name || (inv.patient ? `${inv.patient.first_name} ${inv.patient.last_name}` : '—');
            return `
            <tr>
                <td class="fw-600" style="font-weight:600;">#INV-${String(inv.id).padStart(4, '0')}</td>
                <td>
                    <div class="d-flex align-items-center gap-2">
                        <div class="avatar" style="background:${avatarColor(patientName)};width:32px;height:32px;font-size:.7rem;">${getInitials(patientName)}</div>
                        ${patientName}
                    </div>
                </td>
                <td class="fw-600" style="font-weight:600;">${formatCurrency(inv.amount)}</td>
                <td class="text-muted">${formatDate(inv.due_date)}</td>
                <td>
                    <div class="d-flex align-items-center gap-2">
                        <span class="badge-status ${statusBadge[inv.status] || 'badge-scheduled'}">${inv.status}</span>
                        <button class="btn btn-sm btn-light rounded-circle" style="width:28px;height:28px;padding:0;" onclick="viewInvoiceDetail(${inv.id})"><i class="fas fa-eye text-primary" style="font-size:0.75rem;"></i></button>
                    </div>
                </td>
            </tr>`;
        }).join('');

    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-5 text-danger">Failed to load invoices.</td></tr>`;
    }
}

window.viewInvoiceDetail = async (id) => {
    try {
        const inv = await ApiService.apiRequest(`/billing/invoices/${id}/`);
        const pName = inv.patient_name || (inv.patient ? `${inv.patient.first_name} ${inv.patient.last_name}` : 'Patient');
        showToast(`Invoice #${inv.id}\nPatient: ${pName}\nAmount: ${formatCurrency(inv.amount)}\nStatus: ${inv.status}\nCreated: ${formatDate(inv.created_at)}`, 'info');
    } catch (err) {
        showToast('Failed to load invoice details.', 'danger');
    }
};
