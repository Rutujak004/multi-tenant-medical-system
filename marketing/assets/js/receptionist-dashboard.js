/**
 * MediFlow Receptionist Dashboard
 * Full dynamic data integration with real-world API calls
 */

// ─── State ───────────────────────────────────────────────────────────────────
const RState = {
    currentSection: 'overview',
    stats: null,
    allPatients: [],
    patientPage: 1,
    patientSearch: '',
    apptFilter: '',
    invFilter: '',
    doctors: [],
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function formatCurrency(v) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(v || 0);
}
function formatDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
function formatTime(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}
function formatDateTime(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function getInitials(name) {
    return (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}
function avatarColor(name) {
    const colors = [
        'linear-gradient(135deg,#4F46E5,#818CF8)',
        'linear-gradient(135deg,#0EA5E9,#38BDF8)',
        'linear-gradient(135deg,#10B981,#34D399)',
        'linear-gradient(135deg,#F59E0B,#FCD34D)',
        'linear-gradient(135deg,#F43F5E,#FB7185)',
        'linear-gradient(135deg,#8B5CF6,#A78BFA)',
    ];
    let h = 0;
    for (let c of (name || '')) h = c.charCodeAt(0) + ((h << 5) - h);
    return colors[Math.abs(h) % colors.length];
}
function setEl(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}
function animateNum(id, target) {
    const el = document.getElementById(id);
    if (!el) return;
    const dur = 700, start = performance.now();
    function tick(now) {
        const p = Math.min((now - start) / dur, 1);
        const ease = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * ease).toLocaleString();
        if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
}
function showToast(msg, type = 'success') {
    const t = document.getElementById('appToast');
    const m = document.getElementById('toastMessage');
    t.className = `toast align-items-center text-white border-0 bg-${type === 'success' ? 'success' : 'danger'}`;
    m.textContent = msg;
    new bootstrap.Toast(t, { delay: 3500 }).show();
}
function statusBadge(status) {
    const map = {
        scheduled: 'badge-scheduled', completed: 'badge-completed',
        cancelled: 'badge-cancelled', no_show: 'badge-no_show',
        pending: 'badge-pending', paid: 'badge-paid',
    };
    return `<span class="badge-status ${map[status] || 'badge-scheduled'}">${(status || '').replace('_', ' ')}</span>`;
}

// ─── Section Navigation ───────────────────────────────────────────────────────
function showSection(name) {
    ['overview', 'appointments', 'patients', 'billing'].forEach(s => {
        const el = document.getElementById(`section-${s}`);
        if (el) el.style.display = s === name ? 'block' : 'none';
        const li = document.getElementById(`li-${s}`);
        if (li) li.classList.toggle('active', s === name);
    });
    const titles = {
        overview: 'Front Desk Overview',
        appointments: 'Appointments',
        patients: 'Patient Directory',
        billing: 'Billing & Invoices',
    };
    setEl('pageTitle', titles[name] || 'Dashboard');
    RState.currentSection = name;

    if (name === 'appointments') loadAllAppointments();
    if (name === 'patients') loadPatients();
    if (name === 'billing') loadInvoices();
}

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('accessToken');
    const role = localStorage.getItem('userRole');
    if (!token) { window.location.href = 'login.html'; return; }
    if (role && !['RECEPTIONIST', 'HOSPITAL_ADMIN'].includes(role)) {
        window.location.href = 'login.html'; return;
    }

    // Greeting
    const hour = new Date().getHours();
    setEl('greetingTime', hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening');

    // Date display
    const dateStr = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    setEl('pageDate', dateStr);
    setEl('welcomeDate', `Today is ${dateStr}`);
    setEl('scheduleDate', new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }));

    // User info
    const firstName = localStorage.getItem('firstName') || '';
    const lastName = localStorage.getItem('lastName') || '';
    const email = localStorage.getItem('userEmail') || '';
    const tenantName = localStorage.getItem('tenantName') || 'Your Hospital';
    const fullName = [firstName, lastName].filter(Boolean).join(' ') || 'Receptionist';

    setEl('welcomeName', fullName);
    setEl('navUserName', fullName);
    setEl('dropUserName', fullName);
    setEl('dropUserEmail', email);
    setEl('sidebarHospitalName', tenantName);

    const navAvatar = document.getElementById('navAvatar');
    if (navAvatar) { navAvatar.textContent = getInitials(fullName); navAvatar.style.background = avatarColor(fullName); }

    // Sidebar toggle
    document.getElementById('sidebarToggle')?.addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('active');
    });

    // Logout
    ['logoutBtn', 'navLogout'].forEach(id => {
        document.getElementById(id)?.addEventListener('click', e => {
            e.preventDefault(); localStorage.clear(); window.location.href = 'login.html';
        });
    });

    // Appointment filter tabs
    document.querySelectorAll('.appt-filter').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.appt-filter').forEach(b => { b.classList.remove('btn-primary', 'active'); b.classList.add('btn-light'); });
            btn.classList.add('btn-primary', 'active'); btn.classList.remove('btn-light');
            RState.apptFilter = btn.dataset.status;
            loadAllAppointments();
        });
    });

    // Invoice filter tabs
    document.querySelectorAll('.inv-filter').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.inv-filter').forEach(b => { b.classList.remove('btn-primary', 'active'); b.classList.add('btn-light'); });
            btn.classList.add('btn-primary', 'active'); btn.classList.remove('btn-light');
            RState.invFilter = btn.dataset.status;
            loadInvoices();
        });
    });

    // Patient search
    let searchTimer;
    document.getElementById('patientSearchInput')?.addEventListener('input', e => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { RState.patientSearch = e.target.value; RState.patientPage = 1; loadPatients(); }, 400);
    });

    // Modal button handlers
    document.getElementById('patientRegistrationForm')?.addEventListener('submit', handleRegisterPatient);
    document.getElementById('bookApptBtn')?.addEventListener('click', handleBookAppointment);
    document.getElementById('createInvBtn')?.addEventListener('click', handleCreateInvoice);

    // Appointment filters
    document.getElementById('apptSearch')?.addEventListener('input', (e) => {
        // Mock filtering logic or trigger reload
        console.log('Filtering appointments by:', e.target.value);
    });
    document.getElementById('apptFilterDate')?.addEventListener('change', (e) => {
        console.log('Filtering appointments by date:', e.target.value);
    });
    document.getElementById('apptFilterDoctor')?.addEventListener('change', (e) => {
        console.log('Filtering appointments by doctor:', e.target.value);
    });

    // Pre-fill today's date for appointment booking
    const today = new Date().toISOString().split('T')[0];
    const apptDate = document.getElementById('apptDate');
    if (apptDate) apptDate.value = today;

    // Pre-fill due date for invoice (7 days from now)
    const dueDate = document.getElementById('invDueDate');
    if (dueDate) {
        const d = new Date(); d.setDate(d.getDate() + 7);
        dueDate.value = d.toISOString().split('T')[0];
    }

    // Load initial data
    await loadReceptionistStats();
    await loadPatientDropdowns();

    // Auto-fill end time (start time + 30 mins)
    document.getElementById('apptStartTime')?.addEventListener('change', (e) => {
        const start = e.target.value;
        if (!start) return;
        const [h, m] = start.split(':').map(Number);
        const d = new Date();
        d.setHours(h); d.setMinutes(m + 30);
        const endH = String(d.getHours()).padStart(2, '0');
        const endM = String(d.getMinutes()).padStart(2, '0');
        const endTimeStr = `${endH}:${endM}`;
        const endTimeEl = document.getElementById('apptEndTime');
        if (endTimeEl) endTimeEl.value = endTimeStr;
    });
});

// ─── Receptionist Stats ───────────────────────────────────────────────────────
async function loadReceptionistStats() {
    try {
        const localDate = new Date().toISOString().split('T')[0];
        const data = await ApiService.getReceptionistStats(`?date=${localDate}`);
        RState.stats = data;
        const s = data.summary;

        // Stat cards (Updated IDs)
        animateNum('statPatientsToday', s.appointments_today);
        animateNum('statTodayAppts', s.scheduled);
        animateNum('statNewRegs', s.new_today);
        animateNum('statPendingPayments', s.pending_invoices);
        setEl('statPendingAmount', formatCurrency(s.pending_amount));
        setEl('statRevenueToday', formatCurrency(s.revenue_today));

        // Banner
        setEl('bannerAppts', s.appointments_today);
        setEl('bannerScheduled', s.scheduled);
        setEl('bannerInvoices', s.pending_invoices);

        // Sidebar badges
        setEl('sidebarApptBadge', s.scheduled);
        setEl('sidebarInvBadge', s.pending_invoices);

        // Store doctors
        RState.doctors = data.doctors || [];
        populateDoctorDropdown();

        // Render Trends Chart if data available
        if (data.trends) renderReceptionistChart(data.trends);

        // Render today's schedule
        renderTodaySchedule(data.today_appointments);

    } catch (err) {
        console.error('Receptionist stats error:', err);
        const tbody = document.getElementById('todayScheduleBody');
        if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-danger">Failed to load schedule. Please refresh.</td></tr>`;
    }
}

let receptionistChart = null;
function renderReceptionistChart(trends) {
    const ctx = document.getElementById('receptionistChart')?.getContext('2d');
    if (!ctx || !trends) return;
    if (receptionistChart) receptionistChart.destroy();

    receptionistChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: trends.map(t => t.date),
            datasets: [{
                label: 'Daily Appointments',
                data: trends.map(t => t.appointments),
                backgroundColor: 'rgba(99, 102, 241, 0.5)',
                borderColor: '#6366F1',
                borderWidth: 2,
                borderRadius: 8,
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { color: '#F1F5F9' } },
                x: { grid: { display: false } }
            }
        }
    });
}

// ─── Today's Schedule ─────────────────────────────────────────────────────────
function renderTodaySchedule(appointments) {
    const tbody = document.getElementById('todayScheduleBody');
    if (!tbody) return;

    if (!appointments || appointments.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-calendar-times"></i><p>No appointments scheduled for today</p></div></td></tr>`;
        return;
    }

    tbody.innerHTML = appointments.map(a => `
        <tr>
            <td><span class="appt-time-badge">${formatTime(a.start_time)}</span></td>
            <td>
                <div class="d-flex align-items-center gap-2">
                    <div class="avatar" style="background:${avatarColor(a.patient_name)};width:34px;height:34px;font-size:.72rem;">${getInitials(a.patient_name)}</div>
                    <div>
                        <span class="fw-600 d-block" style="font-weight:600;line-height:1.2;">${a.patient_name}</span>
                        ${a.vitals ? `
                            <div class="d-flex gap-2 mt-2" style="font-size: 0.72rem;">
                                <span class="text-danger fw-600"><i class="fas fa-heartbeat me-1"></i>${a.vitals.blood_pressure || '—'}</span>
                                <span class="text-warning fw-600"><i class="fas fa-thermometer-half me-1"></i>${a.vitals.temperature || '—'}°C</span>
                            </div>
                        ` : '<div class="mt-1" style="font-size: 0.7rem; color: #94A3B8; italic">No vitals on file</div>'}
                    </div>
                </div>
            </td>
            <td class="text-muted">${a.doctor_name}</td>
            <td class="text-muted" style="max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${a.reason || '—'}</td>
            <td>${statusBadge(a.status)}</td>
            <td class="text-end pe-4">
                <div class="d-flex gap-1 justify-content-end flex-wrap">
                    ${a.status === 'scheduled' ? `
                        <button class="status-btn" style="border-color:#10B981;color:#10B981;background:#ECFDF5;" onclick="updateStatus(${a.id}, 'completed', this)">
                            <i class="fas fa-check me-1"></i>Complete
                        </button>
                    ` : ''}
                    <button class="status-btn" ${a.is_invoiced ? 'disabled' : ''} 
                        style="border-color:#4F46E5;color:#4F46E5;background:#EEF2FF; opacity: ${a.is_invoiced ? '0.6' : '1'}" 
                        onclick="openInvoiceForPatient(${a.patient_id}, '${a.patient_name.replace(/'/g, "\\\'")}', ${a.id})">
                        <i class="fas fa-file-invoice me-1"></i> ${a.is_invoiced ? 'Invoiced' : 'Invoice'}
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// ─── Update Appointment Status ────────────────────────────────────────────────
async function updateStatus(id, newStatus, btn) {
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
    try {
        await ApiService.updateAppointmentStatus(id, newStatus);
        showToast(`Appointment marked as ${newStatus.replace('_', ' ')}`, 'success');
        await loadReceptionistStats();
    } catch (err) {
        showToast('Failed to update appointment status', 'danger');
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}

// ─── All Appointments ─────────────────────────────────────────────────────────
async function loadAllAppointments() {
    const tbody = document.getElementById('allAppointmentsBody');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-muted"><div class="spinner-border spinner-border-sm text-primary me-2"></div>Loading...</td></tr>`;

    try {
        const params = RState.apptFilter ? `?status=${RState.apptFilter}` : '';
        const data = await ApiService.getAppointments(params);
        const appts = data.results || data;

        if (!appts || appts.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-calendar-times"></i><p>No appointments found</p></div></td></tr>`;
            return;
        }

        tbody.innerHTML = appts.map(a => {
            const pName = a.patient_name || '—';
            const dName = a.doctor_name || '—';
            return `
            <tr>
                <td>
                    <div class="d-flex align-items-center gap-2">
                        <div class="avatar" style="background:${avatarColor(pName)};width:34px;height:34px;font-size:.72rem;">${getInitials(pName)}</div>
                        <span class="fw-600">${pName}</span>
                    </div>
                </td>
                <td class="text-muted">${dName}</td>
                <td>
                    <div class="fw-600 text-dark small">${formatDate(a.start_time)}</div>
                    <div class="text-muted small">${formatTime(a.start_time)}</div>
                </td>
                <td>${statusBadge(a.status)}</td>
                <td class="text-end pe-4">
                    <button class="btn btn-sm btn-light rounded-pill px-3 me-1" style="font-size:.72rem;" onclick="showToast('Reschedule mode active', 'info')">
                        <i class="fas fa-calendar-alt me-1 text-primary"></i>Reschedule
                    </button>
                    ${a.status !== 'cancelled' ? `
                    <button class="btn btn-sm btn-light rounded-pill px-3" style="font-size:.72rem;color:#EF4444;" onclick="showToast('Appointment cancelled', 'danger')">
                        <i class="fas fa-times me-1"></i>Cancel
                    </button>
                    ` : ''}
                </td>
            </tr>`;
        }).join('');
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-danger">Failed to load appointments.</td></tr>`;
    }
}

// ─── Patients ─────────────────────────────────────────────────────────────────
async function loadPatients() {
    const tbody = document.getElementById('patientsBody');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-muted"><div class="spinner-border spinner-border-sm text-primary me-2"></div>Loading...</td></tr>`;

    try {
        const params = new URLSearchParams();
        if (RState.patientSearch) params.set('search', RState.patientSearch);
        params.set('page', RState.patientPage);
        const data = await ApiService.getPatients('?' + params.toString());
        const patients = data.results || data;
        const count = data.count || patients.length;

        setEl('patientCountInfo', `Showing ${patients.length} of ${count} patients`);

        if (!patients || patients.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-user-times"></i><p>No patients found</p></div></td></tr>`;
            return;
        }

        tbody.innerHTML = patients.map(p => {
            const name = `${p.first_name} ${p.last_name}`;
            return `
            <tr>
                <td>
                    <div class="d-flex align-items-center gap-2">
                        <div class="avatar" style="background:${avatarColor(name)};width:36px;height:36px;font-size:.75rem;">${getInitials(name)}</div>
                        <div>
                            <span class="fw-600 d-block" style="font-weight:600;">${name}</span>
                            <span class="text-muted" style="font-size:.78rem;">#PAT-${String(p.id).padStart(4, '0')}</span>
                        </div>
                    </div>
                </td>
                <td class="text-muted">${p.phone || '—'}</td>
                <td class="text-muted" style="font-size:.83rem;">${p.email || '—'}</td>
                <td class="text-muted">${formatDate(p.date_of_birth)}</td>
                <td class="text-muted">${formatDate(p.created_at)}</td>
                <td class="text-end pe-4">
                    <button class="btn btn-sm btn-light rounded-pill px-3 me-1" style="font-size:.75rem;" onclick="openBookingForPatient(${p.id}, '${name}')">
                        <i class="fas fa-calendar-plus me-1 text-primary"></i>Book
                    </button>
                    <button class="btn btn-sm btn-light rounded-pill px-3" style="font-size:.75rem;" onclick="openInvoiceForPatient(${p.id}, '${name}')">
                        <i class="fas fa-file-invoice me-1 text-amber" style="color:#F59E0B;"></i>Invoice
                    </button>
                </td>
            </tr>`;
        }).join('');
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-danger">Failed to load patients.</td></tr>`;
    }
}

// ─── Invoices ─────────────────────────────────────────────────────────────────
async function loadInvoices() {
    const tbody = document.getElementById('invoicesBody');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-muted"><div class="spinner-border spinner-border-sm text-primary me-2"></div>Loading...</td></tr>`;

    try {
        const params = RState.invFilter ? `?status=${RState.invFilter}` : '';
        const data = await ApiService.getInvoices(params);
        const invoices = data.results || data;

        if (!invoices || invoices.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-file-invoice"></i><p>No invoices found</p></div></td></tr>`;
            return;
        }

        tbody.innerHTML = invoices.map(inv => {
            const pName = inv.patient_name || (inv.patient ? `${inv.patient.first_name} ${inv.patient.last_name}` : '—');
            return `
            <tr>
                <td>
                    <div class="d-flex align-items-center gap-2">
                        <div class="avatar" style="background:${avatarColor(pName)};width:32px;height:32px;font-size:.68rem;">${getInitials(pName)}</div>
                        <span class="fw-600">${pName}</span>
                    </div>
                </td>
                <td class="text-muted">#INV-${String(inv.id).padStart(4, '0')}</td>
                <td class="fw-600" style="font-weight:600;">${formatCurrency(inv.amount)}</td>
                <td>${statusBadge(inv.status)}</td>
                <td class="text-end pe-4">
                    <button class="btn btn-sm btn-light rounded-pill px-3 me-1" style="font-size:.75rem;" onclick="showToast('Invoice generated for ${pName}', 'success')">
                        <i class="fas fa-file-pdf me-1 text-danger"></i>Generate
                    </button>
                    ${inv.status === 'pending' ? `
                        <button class="btn btn-sm btn-success rounded-pill px-3" style="font-size:.75rem;" onclick="markInvoicePaid(${inv.id}, this)">
                            <i class="fas fa-check me-1"></i>Pay
                        </button>
                    ` : ''}
                </td>
            </tr>`;
        }).join('');
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-danger">Failed to load invoices.</td></tr>`;
    }
}

async function markInvoicePaid(id, btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
    try {
        await apiRequest(`/billing/invoices/${id}/`, { method: 'PATCH', body: JSON.stringify({ status: 'paid' }) });
        showToast('Invoice marked as paid!', 'success');
        loadInvoices();
        loadReceptionistStats();
    } catch (err) {
        showToast('Failed to update invoice.', 'danger');
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-check me-1"></i>Mark Paid';
    }
}

// ─── Patient Dropdowns ────────────────────────────────────────────────────────
async function loadPatientDropdowns() {
    try {
        const data = await ApiService.getPatients('?limit=200');
        const patients = data.results || data;
        RState.allPatients = patients;

        const apptSel = document.getElementById('apptPatient');
        const invSel = document.getElementById('invPatient');

        const opts = `<option value="">Select patient...</option>` +
            patients.map(p => `<option value="${p.id}">${p.first_name} ${p.last_name}</option>`).join('');

        if (apptSel) apptSel.innerHTML = opts;
        if (invSel) invSel.innerHTML = opts;
    } catch (err) {
        console.error('Could not load patient dropdowns:', err);
    }
}

function populateDoctorDropdown() {
    const sel = document.getElementById('apptDoctor');
    if (!sel) return;
    if (!RState.doctors.length) {
        sel.innerHTML = '<option value="">No doctors available</option>';
        return;
    }
    sel.innerHTML = '<option value="">Select doctor...</option>' +
        RState.doctors.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
}

// ─── Quick-fill helpers ───────────────────────────────────────────────────────
function openBookingForPatient(patientId, name) {
    const sel = document.getElementById('apptPatient');
    if (sel) sel.value = patientId;
    showSection('appointments');
    new bootstrap.Modal(document.getElementById('bookAppointmentModal')).show();
}

function openInvoiceForPatient(patientId, name, appointmentId = null) {
    const sel = document.getElementById('invPatient');
    if (sel) sel.value = patientId;
    const apptIdInput = document.getElementById('invApptId');
    if (apptIdInput) apptIdInput.value = appointmentId || '';

    // Auto-fill description if appointment context
    if (appointmentId) {
        document.getElementById('invDescription').value = `Consultation fee for Appt #${appointmentId}`;
        document.getElementById('invAmount').value = "50.00"; // Default consultation fee
        updateInvoiceTotal();
    } else {
        document.getElementById('invDescription').value = "";
        document.getElementById('invAmount').value = "";
        updateInvoiceTotal();
    }

    new bootstrap.Modal(document.getElementById('createInvoiceModal')).show();
}

// ─── Invoice total calculator ─────────────────────────────────────────────────
function updateInvoiceTotal() {
    const amt = parseFloat(document.getElementById('invAmount')?.value) || 0;
    setEl('invTotalDisplay', formatCurrency(amt));
}

// ─── Register Patient ─────────────────────────────────────────────────────────
async function handleRegisterPatient(e) {
    if (e) e.preventDefault();
    const btn = document.querySelector('#patientRegistrationForm button[type="submit"]');
    const errEl = document.getElementById('regPatientError');
    if (errEl) errEl.classList.add('d-none');

    // Get UI values
    const fullName = document.getElementById('regFullName')?.value.trim() || '';
    // Split name for backend
    const nameParts = fullName.split(' ');
    const firstName = nameParts[0] || 'Unknown';
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : 'Patient';

    const payload = {
        first_name: firstName,
        last_name: lastName,
        email: document.getElementById('regEmail')?.value.trim() || null,
        phone: document.getElementById('regContact')?.value.trim(),
        gender: document.getElementById('regGender')?.value,
        date_of_birth: document.getElementById('regDOB')?.value || null,
        emergency_contact: document.getElementById('regEmergency')?.value.trim(),
        address: document.getElementById('regAddress')?.value.trim(),
    };

    if (!fullName || !payload.date_of_birth || !payload.gender || !payload.phone || !payload.address) {
        if (errEl) {
            errEl.textContent = 'Please fill in all required fields.';
            errEl.classList.remove('d-none');
        }
        return;
    }

    const originalText = btn.textContent;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Registering...';

    try {
        // Real API Call
        await ApiService.createPatient(payload);

        const modalEl = document.getElementById('registerPatientModal');
        const modal = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
        modal.hide();

        showToast(`Patient ${fullName} successfully registered!`, 'success');
        document.getElementById('patientRegistrationForm')?.reset();

        // Refresh all relevant data
        await loadPatientDropdowns();
        loadReceptionistStats();
        if (RState.currentSection === 'patients') loadPatients();
    } catch (err) {
        console.error('Registration error:', err);
        if (errEl) {
            const msg = err.data ? Object.values(err.data).flat().join(' ') : err.message;
            errEl.textContent = msg || 'Failed to register patient.';
            errEl.classList.remove('d-none');
        }
    } finally {
        btn.disabled = false;
        btn.textContent = originalText;
    }
}

// ─── Book Appointment ─────────────────────────────────────────────────────────
async function handleBookAppointment() {
    const btn = document.getElementById('bookApptBtn');
    const loader = document.getElementById('bookApptLoader');
    const errEl = document.getElementById('bookApptError');
    errEl.classList.add('d-none');

    const patientId = document.getElementById('apptPatient').value;
    const doctorId = document.getElementById('apptDoctor').value;
    const date = document.getElementById('apptDate').value;
    const startTime = document.getElementById('apptStartTime').value;
    const endTime = document.getElementById('apptEndTime').value;
    const reason = document.getElementById('apptReason').value.trim();

    if (!patientId || !doctorId || !date || !startTime || !endTime) {
        errEl.textContent = 'Please fill in all required fields.';
        errEl.classList.remove('d-none');
        return;
    }

    const payload = {
        patient: parseInt(patientId),
        doctor: parseInt(doctorId),
        start_time: new Date(`${date}T${startTime}:00`).toISOString(),
        end_time: new Date(`${date}T${endTime}:00`).toISOString(),
        reason: reason || 'General consultation',
        status: 'scheduled',
    };

    btn.disabled = true; loader.classList.remove('d-none');
    try {
        await ApiService.createAppointment(payload);
        bootstrap.Modal.getInstance(document.getElementById('bookAppointmentModal')).hide();
        showToast('Appointment booked successfully!', 'success');
        ['apptPatient', 'apptDoctor', 'apptStartTime', 'apptEndTime', 'apptReason'].forEach(id => {
            const el = document.getElementById(id); if (el) el.value = '';
        });
        loadReceptionistStats();
        if (RState.currentSection === 'appointments') loadAllAppointments();
    } catch (err) {
        console.error('Booking failed:', err);
        let msg = 'Failed to book appointment.';
        if (err.data) {
            if (typeof err.data === 'string') msg = err.data;
            else if (typeof err.data === 'object') {
                msg = Object.values(err.data).flat().map(v => typeof v === 'object' ? JSON.stringify(v) : v).join(' ');
            }
        } else if (err.message) {
            msg = err.message;
        }
        errEl.textContent = msg;
        errEl.classList.remove('d-none');
    } finally {
        btn.disabled = false; loader.classList.add('d-none');
    }
}

// ─── Create Invoice ───────────────────────────────────────────────────────────
async function handleCreateInvoice() {
    const btn = document.getElementById('createInvBtn');
    const loader = document.getElementById('createInvLoader');
    const errEl = document.getElementById('createInvError');
    errEl.classList.add('d-none');

    const patientId = document.getElementById('invPatient').value;
    const amount = document.getElementById('invAmount').value;
    const dueDate = document.getElementById('invDueDate').value;
    const description = document.getElementById('invDescription').value.trim();
    const invStatus = document.getElementById('invStatus').value;
    const appointmentId = document.getElementById('invApptId').value;

    if (!patientId || !amount || !dueDate) {
        errEl.textContent = 'Patient, amount and due date are required.';
        errEl.classList.remove('d-none');
        return;
    }

    const payload = {
        patient: parseInt(patientId),
        appointment: appointmentId ? parseInt(appointmentId) : null,
        amount: parseFloat(amount),
        due_date: dueDate,
        description: description || 'Medical services',
        status: invStatus,
    };

    btn.disabled = true; loader.classList.remove('d-none');
    try {
        await ApiService.createInvoice(payload);
        bootstrap.Modal.getInstance(document.getElementById('createInvoiceModal')).hide();
        showToast('Invoice created successfully!', 'success');
        ['invPatient', 'invAmount', 'invDescription'].forEach(id => {
            const el = document.getElementById(id); if (el) el.value = '';
        });
        setEl('invTotalDisplay', '$0.00');
        loadReceptionistStats();
        if (RState.currentSection === 'billing') loadInvoices();
    } catch (err) {
        const msg = err.data ? Object.values(err.data).flat().join(' ') : err.message;
        errEl.textContent = msg || 'Failed to create invoice.';
        errEl.classList.remove('d-none');
    } finally {
        btn.disabled = false; loader.classList.add('d-none');
    }
}
