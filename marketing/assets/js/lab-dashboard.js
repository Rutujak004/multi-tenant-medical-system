/**
 * MediFlow Pro - Lab Technician Dashboard Logic
 * Handles real-time data fetching, filtering, and test lifecycle management.
 */

const LState = {
    stats: {},
    tests: [],
    completed: [],
    currentSection: 'overview',
    filters: {
        status: '',
        date: '',
        search: ''
    }
};

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Auth Guard
    const token = localStorage.getItem('accessToken');
    if (!token) { window.location.href = 'login.html'; return; }

    // 2. Setup UI
    initStaticUI();

    // 3. Load Initial Data
    await refreshDashboard();

    // 4. Global Event Listeners
    setupListeners();
});

async function refreshDashboard() {
    try {
        const data = await ApiService.getLabStats();
        LState.stats = data.stats;
        LState.tests = data.tests;
        LState.completed = data.recent_completed;

        updateStatCards();
        renderActiveTable();
        renderCompletedTable();
    } catch (err) {
        console.error("Dashboard refresh failed:", err);
    }
}

function initStaticUI() {
    const fullName = `${localStorage.getItem('firstName') || 'Lab'} ${localStorage.getItem('lastName') || 'Tech'}`;
    const nameEls = document.querySelectorAll('#labTechName, #welcomeName');
    nameEls.forEach(el => el.textContent = fullName.split(' ')[0]);
    if (document.getElementById('labTechName')) document.getElementById('labTechName').textContent = fullName;
}

function setupListeners() {
    // Section Switching
    window.showSection = (sectionId, el = null) => {
        LState.currentSection = sectionId;

        // Update Title
        const titles = {
            'overview': 'Dashboard Overview',
            'test-management': 'Lab Investigation Queue',
            'completed-reports': 'Finalized Test Reports',
            'inventory': 'Lab Inventory Management'
        };
        document.getElementById('sectionTitle').textContent = titles[sectionId] || 'Laboratory';

        // Update Nav Active State
        if (el) {
            document.querySelectorAll('.sidebar-item').forEach(item => item.classList.remove('active'));
            el.classList.add('active');
        }

        // Show/Hide Sections
        document.querySelectorAll('.dashboard-section').forEach(sec => {
            sec.style.display = sec.id === `section-${sectionId}` ? 'block' : 'none';
        });

        if (sectionId === 'inventory') {
            alert("Inventory module is coming soon in the next update!");
            window.showSection('overview', document.querySelector('[onclick*="overview"]'));
        }
    };

    // Filter Logic
    document.getElementById('statusFilter')?.addEventListener('change', (e) => {
        LState.filters.status = e.target.value;
        renderActiveTable();
    });

    document.getElementById('dateFilter')?.addEventListener('change', (e) => {
        LState.filters.date = e.target.value;
        renderActiveTable();
    });

    document.getElementById('testSearch')?.addEventListener('input', (e) => {
        LState.filters.search = e.target.value.toLowerCase();
        renderActiveTable();
    });

    // Form Submission
    document.getElementById('uploadForm')?.addEventListener('submit', handleUpload);

    // Logout
    document.getElementById('logoutBtn')?.addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.clear();
        window.location.href = 'login.html';
    });
}

function updateStatCards() {
    const s = LState.stats;
    const map = {
        'statTotalToday': s.total_assigned,
        'statPending': s.pending_tests,
        'statInProgress': s.in_progress,
        'statCompleted': s.completed_today,
        'statUrgent': s.urgent_count,
        'pendingTodayCount': s.pending_tests
    };

    for (const [id, val] of Object.entries(map)) {
        const el = document.getElementById(id);
        if (el) el.textContent = val !== undefined ? val : 0;
    }
}

function renderActiveTable(data = null) {
    const tbody = document.getElementById('testTableBody');
    if (!tbody) return;

    let filtered = data || LState.tests;

    // Apply Local Filters
    if (LState.filters.status) {
        filtered = filtered.filter(t => t.status === LState.filters.status);
    }
    if (LState.filters.search) {
        filtered = filtered.filter(t =>
            t.patient_name.toLowerCase().includes(LState.filters.search) ||
            t.test_name.toLowerCase().includes(LState.filters.search)
        );
    }

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-5 text-muted">
            <div class="py-4">
                <i class="fas fa-folder-open fa-3x mb-3 opacity-20"></i>
                <p class="mb-0 fw-500">No matching lab tests found in queue</p>
                <small>Try adjusting your filters or search terms</small>
            </div>
        </td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(t => {
        const isUrgent = t.test_name.toLowerCase().includes('urgent') || t.test_name.toLowerCase().includes('stat');

        const statusMap = {
            'pending': { class: 'pending', label: 'Pending', icon: 'clock' },
            'in_progress': { class: 'progress', label: 'In Progress', icon: 'spinner fa-spin' },
            'completed': { class: 'completed', label: 'Completed', icon: 'check-circle' },
            'urgent': { class: 'urgent', label: 'Urgent', icon: 'exclamation-triangle' }
        };

        let s = statusMap[t.status] || statusMap.pending;
        if (isUrgent && t.status === 'pending') s = statusMap.urgent;

        return `
            <tr class="animate__animated animate__fadeIn">
                <td>
                    <div class="d-flex align-items-center gap-3">
                        <div class="avatar-sm bg-soft-primary text-primary rounded-circle d-flex align-items-center justify-content-center fw-700" style="width:38px;height:38px;background:#EEF2FF;">
                            ${t.patient_name.charAt(0)}
                        </div>
                        <div>
                            <div class="fw-700 text-dark">${t.patient_name}</div>
                            <small class="text-muted">ID: #${t.patient_id}</small>
                        </div>
                    </div>
                </td>
                <td>
                    <div class="fw-600 text-dark">${t.test_name}</div>
                    <div class="text-muted small">Category: Pathological</div>
                </td>
                <td>
                    <div class="d-flex align-items-center gap-2">
                        <i class="fas fa-user-md text-primary small"></i>
                        <div class="small fw-500">${t.ordered_by}</div>
                    </div>
                </td>
                <td>
                    <div class="small fw-500 text-dark">${new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                    <div class="text-muted" style="font-size:0.7rem;">Ordered at ${new Date(t.created_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                </td>
                <td>
                    ${isUrgent ?
                '<span class="badge bg-soft-danger text-danger border border-danger-subtle rounded-pill px-2 py-1" style="font-size:0.65rem;"><i class="fas fa-bolt me-1"></i>HIGH PRIORITY</span>' :
                '<span class="text-muted small fw-500">Normal</span>'}
                </td>
                <td>
                    <span class="badge-status badge-${s.class} d-inline-flex align-items-center gap-1">
                        <i class="fas fa-${s.icon}" style="font-size: 0.6rem;"></i> ${s.label}
                    </span>
                </td>
                <td class="text-end">
                    <div class="d-flex justify-content-end gap-2">
                        ${t.status === 'pending' ? `
                            <button class="btn btn-sm btn-primary rounded-pill px-3 shadow-sm" onclick="updateStatus(${t.id}, 'in_progress')">
                                <i class="fas fa-play me-1"></i> Start Test
                            </button>
                        ` : ''}
                        ${t.status === 'in_progress' ? `
                            <button class="btn btn-sm btn-success rounded-pill px-3 shadow-sm" onclick="openUploadModal(${t.id}, '${t.patient_name.replace(/'/g, "\\'")}', '${t.test_name.replace(/'/g, "\\'")}')">
                                <i class="fas fa-clipboard-check me-1"></i> Add Results
                            </button>
                        ` : ''}
                        ${t.status === 'completed' ? `
                            <button class="btn btn-sm btn-light border rounded-pill px-3" onclick="showNotification('Opening viewer...', 'info')">
                                <i class="fas fa-eye me-1"></i> Details
                            </button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderCompletedTable() {
    const tbody = document.getElementById('completedTableBody');
    if (!tbody) return;

    if (LState.completed.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-muted">No completed reports available.</td></tr>`;
        return;
    }

    tbody.innerHTML = LState.completed.map(l => `
        <tr class="animate__animated animate__fadeIn">
            <td><div class="fw-700 text-dark">${l.patient_name}</div></td>
            <td><span class="fw-600">${l.test_name}</span></td>
            <td><div class="small fw-500 text-muted"><i class="fas fa-user-md me-1"></i>${l.ordered_by}</div></td>
            <td><div class="small text-muted">${new Date(l.completed_at).toLocaleDateString()}</div></td>
            <td><div class="badge bg-light text-dark fw-500 text-truncate" style="max-width: 200px; padding: 6px 12px; border-radius: 8px;">${l.summary || 'Summary provided'}</div></td>
            <td class="text-end">
                <a href="${l.report_file}" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill px-3 ${l.report_file ? '' : 'disabled'}">
                    <i class="fas fa-file-pdf me-1"></i> PDF Report
                </a>
            </td>
        </tr>
    `).join('');
}

window.updateStatus = async (id, status) => {
    try {
        const payload = { status };

        // If starting the test, assign the current user as technician
        if (status === 'in_progress') {
            const token = localStorage.getItem('accessToken');
            if (token) {
                const base64Url = token.split('.')[1];
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                const jsonPayload = decodeURIComponent(atob(base64).split('').map(c => {
                    return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
                }).join(''));

                const user = JSON.parse(jsonPayload);
                payload.technician = user.user_id;
            }
        }

        await ApiService.updateLabReport(id, payload);
        await refreshDashboard();

        const msg = status === 'in_progress' ? "Test analysis started" : "Status updated";
        showNotification(msg, "info");
    } catch (err) {
        console.error("Update failed:", err);
        showNotification("Failed to update test status", "danger");
    }
};

window.openUploadModal = (id, patient, test) => {
    const modal = new bootstrap.Modal(document.getElementById('uploadModal'));
    document.getElementById('modalPatient').textContent = patient;
    document.getElementById('modalTest').textContent = test;
    document.getElementById('uploadForm').dataset.testId = id;
    modal.show();
};

async function handleUpload(e) {
    e.preventDefault();
    const form = e.target;
    const testId = form.dataset.testId;
    const btn = form.querySelector('button[type="submit"]');

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Finalizing...';

    try {
        const formData = new FormData();
        formData.append('result_summary', document.getElementById('resultNotes').value);
        formData.append('remarks', document.getElementById('remarks').value);
        formData.append('status', document.getElementById('markCompleted').checked ? 'completed' : 'in_progress');

        const file = document.getElementById('fileInput').files[0];
        if (file) formData.append('report_file', file);

        await ApiService.updateLabReport(testId, formData);

        bootstrap.Modal.getInstance(document.getElementById('uploadModal')).hide();
        await refreshDashboard();
        showNotification("Lab report uploaded successfully", "success");
        form.reset();
    } catch (err) {
        showNotification("Upload failed. Please try again.", "danger");
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-check-circle me-2"></i>Finalize & Upload Report';
    }
}

function showNotification(msg, type = 'success') {
    const notify = document.createElement('div');
    notify.className = `animate__animated animate__fadeInUp position-fixed bottom-0 end-0 m-4 px-4 py-3 rounded-4 shadow-lg bg-${type} text-white`;
    notify.style.zIndex = '9999';
    notify.innerHTML = `<div class="d-flex align-items-center gap-2"><i class="fas fa-${type === 'success' ? 'check-circle' : 'info-circle'}"></i> ${msg}</div>`;
    document.body.appendChild(notify);
    setTimeout(() => {
        notify.classList.replace('animate__fadeInUp', 'animate__fadeOutDown');
        setTimeout(() => notify.remove(), 500);
    }, 3000);
}

document.getElementById('fileInput')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    const info = document.getElementById('fileInfo');
    if (file && info) {
        info.textContent = `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
        info.style.display = 'block';
    }
});
