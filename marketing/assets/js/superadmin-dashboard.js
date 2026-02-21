/**
 * MediFlow Super Admin Dashboard
 * High Performance SaaS Platform Logic
 */

const SuperAdminState = {
    stats: null,
    recentTenants: [],
    allTenants: [],
    trends: [],
    popularPlans: {},
    recentActivity: [],
    recentTransactions: [],
    users: []
};

document.addEventListener('DOMContentLoaded', async () => {
    // Initial data load
    await loadSuperAdminDashboard();

    // Sidebar toggle (Responsive)
    document.getElementById('sidebarToggle')?.addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('active');
    });

    // Default search/filter listeners (UI Only)
    setupFilters();

    // Form Submissions
    document.getElementById('createPlanForm')?.addEventListener('submit', handleCreatePlan);
});

async function handleCreatePlan(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const planData = Object.fromEntries(formData.entries());

    try {
        await ApiService.createSubscriptionPlan(planData);
        bootstrap.Modal.getInstance(document.getElementById('addPlanModal')).hide();
        e.target.reset();
        await loadSubscriptionPlans();
    } catch (err) {
        alert('Failed to create plan: ' + err.message);
    }
}

async function loadSuperAdminDashboard() {
    try {
        const data = await ApiService.getSuperAdminStats();

        // Populate State
        SuperAdminState.stats = data.stats;
        SuperAdminState.recentTenants = data.recent_tenants;
        SuperAdminState.allTenants = data.recent_tenants; // Using recent as 'all' for demo
        SuperAdminState.trends = data.trends;
        SuperAdminState.popularPlans = data.stats.popular_plans;
        SuperAdminState.recentActivity = data.recent_activity;
        SuperAdminState.recentTransactions = data.recent_transactions || [];

        // UI Updates
        updateOverviewUI();
        renderCharts();

    } catch (err) {
        console.error('Core Dashboard Load Failed:', err);
        // Fallback or Alert
    }
}

// ─── SECTION MANAGEMENT ───────────────────────────────────────────────────────
window.showSection = function (sectionId) {
    // Hide all sections
    document.querySelectorAll('[id^="section-"]').forEach(el => el.style.display = 'none');

    // Show target section
    const target = document.getElementById(`section-${sectionId}`);
    if (target) {
        target.style.display = 'block';
        window.scrollTo(0, 0);
    }

    // Update sidebar active state
    document.querySelectorAll('#sidebar ul li').forEach(li => li.classList.remove('active'));
    document.getElementById(`nav-${sectionId}`)?.classList.add('active');

    // Section Specific Loaders
    switch (sectionId) {
        case 'overview':
            loadSuperAdminDashboard();
            break;
        case 'tenants':
            renderTenantTable(SuperAdminState.allTenants);
            break;
        case 'plans':
            loadSubscriptionPlans();
            break;
        case 'users':
            loadPlatformUsers();
            break;
        case 'revenue':
            renderRevenueList();
            break;
        case 'monitoring':
            renderSystemMonitoring();
            break;
    }
};

// ─── 1. OVERVIEW LOGIC ────────────────────────────────────────────────────────
function updateOverviewUI() {
    const s = SuperAdminState.stats;
    if (!s) return;

    // Pulse Numbers
    animateNumber('statTotalTenants', s.total_tenants);
    animateNumber('statActiveSubs', s.active_subscriptions);
    animateNumber('statGlobalPatients', s.global_patients);
    animateNumber('statMonthlyRevenue', s.monthly_recurring_revenue, '$');

    // Recent Activity Table
    const tbody = document.getElementById('recentActivityTbody');
    if (tbody) {
        tbody.innerHTML = SuperAdminState.recentActivity.map(act => `
            <tr>
                <td class="ps-4">
                    <div class="fw-bold text-dark mb-0">${act.event}</div>
                </td>
                <td><span class="badge bg-light text-muted border">${act.actor}</span></td>
                <td class="small text-muted">${new Date(act.time).toLocaleString()}</td>
                <td class="text-end pe-4">
                    <button class="btn btn-sm btn-light border"><i class="fas fa-search-plus"></i></button>
                </td>
            </tr>
        `).join('');
    }

    // Plan Legend
    const legend = document.getElementById('planLegend');
    if (legend && s.popular_plans) {
        legend.innerHTML = Object.entries(s.popular_plans).map(([name, count]) => `
            <div class="d-flex align-items-center justify-content-between mb-2">
                <div class="d-flex align-items-center">
                    <span class="status-dot" style="background: ${getColorForPlan(name)}"></span>
                    <span>${name}</span>
                </div>
                <span class="fw-bold">${count}</span>
            </div>
        `).join('');
    }
}

function getColorForPlan(name) {
    const colors = {
        'Basic': '#4F46E5',
        'Professional': '#10B981',
        'Enterprise': '#F59E0B',
        'Trial': '#64748B'
    };
    return colors[name] || '#CBD5E1';
}

// ─── 2. TENANT MANAGEMENT ─────────────────────────────────────────────────────
function renderTenantTable(tenants) {
    const tbody = document.getElementById('tenantTableBody');
    if (!tbody) return;

    if (tenants.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-muted">No hospitals found matching your criteria.</td></tr>`;
        return;
    }

    tbody.innerHTML = tenants.map(t => {
        const docCount = t.doctor_count || 0;
        const maxDocs = t.max_doctors || 10;
        const docPct = Math.min((docCount / maxDocs) * 100, 100);

        return `
            <tr>
                <td class="ps-4">
                    <div class="d-flex align-items-center">
                        <div class="bg-soft-indigo p-2 rounded-3 me-3 fw-bold text-indigo" style="width: 40px; height: 40px; display: flex; align-items: center; justify-content: center;">
                            ${t.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                            <div class="fw-bold text-dark mb-0">${t.name}</div>
                            <small class="text-muted">ID: #MS-${t.id}</small>
                        </div>
                    </div>
                </td>
                <td>
                    <div class="fw-medium small text-dark">${t.admin_email}</div>
                    <div class="text-muted" style="font-size: 0.7rem;">Hospital Administrator</div>
                </td>
                <td>
                    <div class="mb-1 d-flex justify-content-between x-small">
                        <span>Staff Capacity</span>
                        <span>${docCount}/${maxDocs} Docs</span>
                    </div>
                    <div class="progress" style="height: 4px;">
                        <div class="progress-bar bg-primary" style="width: ${docPct}%"></div>
                    </div>
                </td>
                <td>
                    <span class="badge ${t.plan_name === 'Enterprise' ? 'bg-primary' : 'bg-soft-info text-info'} mb-1">${t.plan_name || 'Basic'}</span>
                    <div class="text-muted" style="font-size:0.7rem">Monthly Billing</div>
                </td>
                <td>
                    <span class="badge ${t.is_active ? 'bg-soft-success text-success' : 'bg-soft-danger text-danger'} rounded-pill px-3">
                        ${t.is_active ? 'Active' : 'Deactivated'}
                    </span>
                </td>
                <td class="text-end pe-4">
                    <div class="btn-group btn-group-sm">
                        <button class="btn btn-white border" title="Login as Admin" onclick="impersonateTenant(${t.id})"><i class="fas fa-user-secret"></i></button>
                        <button class="btn btn-white border" title="${t.is_active ? 'Deactivate' : 'Activate'}" onclick="toggleTenant(${t.id}, ${t.is_active})">
                            <i class="fas ${t.is_active ? 'fa-ban text-danger' : 'fa-check text-success'}"></i>
                        </button>
                        <button class="btn btn-white border" title="Security Audit"><i class="fas fa-shield"></i></button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

async function toggleTenant(id, currentlyActive) {
    const action = currentlyActive ? 'deactivate' : 'activate';
    if (!confirm(`Are you sure you want to ${action} this hospital?`)) return;

    try {
        await ApiService.toggleTenantStatus(id, action);
        await loadSuperAdminDashboard();
        showSection('tenants');
    } catch { alert('Operation failed.'); }
}

// ─── 3. SUBSCRIPTION PLANS ────────────────────────────────────────────────────
async function loadSubscriptionPlans() {
    try {
        const plans = await ApiService.getSubscriptionPlans();
        const grid = document.getElementById('plansGrid');
        if (!grid) return;

        grid.innerHTML = (plans.results || plans).map(p => `
            <div class="col-md-4">
                <div class="card dash-card plan-card h-100 p-4 border-0 shadow-sm">
                    <div class="d-flex justify-content-between align-items-start mb-4">
                        <div>
                            <h5 class="fw-bold mb-1">${p.name}</h5>
                            <span class="badge bg-soft-primary text-primary">ID: ${p.slug}</span>
                        </div>
                        <div class="dropdown">
                            <button class="btn btn-link btn-sm text-muted" data-bs-toggle="dropdown"><i class="fas fa-ellipsis-v"></i></button>
                            <ul class="dropdown-menu border-0 shadow-sm">
                                <li><a class="dropdown-item" href="#"><i class="fas fa-edit me-2"></i> Edit Tier</a></li>
                                <li><a class="dropdown-item text-danger" href="#"><i class="fas fa-trash me-2"></i> Archive</a></li>
                            </ul>
                        </div>
                    </div>
                    
                    <div class="mb-4">
                        <span class="h1 fw-bold">$${p.price_monthly}</span>
                        <span class="text-muted">/ month</span>
                    </div>

                    <ul class="list-unstyled mb-4 flex-grow-1">
                        <li class="mb-2 small"><i class="fas fa-check text-success me-2"></i> Up to <strong>${p.max_users}</strong> Staff Members</li>
                        <li class="mb-2 small"><i class="fas fa-check text-success me-2"></i> <strong>${p.max_patients.toLocaleString()}</strong> Patient Records</li>
                        <li class="mb-2 small"><i class="fas fa-check text-success me-2"></i> Cloud Storage & Backups</li>
                        <li class="small text-muted mt-3"><i class="fas fa-info-circle me-2"></i> ${p.description || 'General purpose medical tier'}</li>
                    </ul>

                    <div class="d-grid mt-3">
                        <button class="btn btn-outline-primary rounded-pill">Manage Limits</button>
                    </div>
                </div>
            </div>
        `).join('');
    } catch (err) { console.error('Plans fail:', err); }
}

// ─── 4. GLOBAL USER MANAGEMENT ───────────────────────────────────────────────
function loadPlatformUsers() {
    const tbody = document.getElementById('userTableBody');
    if (!tbody) return;

    // Real platform user data would come from another endpoint, mocking for now as it's a global list
    const mockUsers = [
        { id: 1, name: 'Dr. Sarah Wilson', email: 'sarah.w@apollo.io', hospital: 'Apollo Healthcare', role: 'Doctor', status: 'Active', lastSeen: '2 mins ago' },
        { id: 2, name: 'James Carter', email: 'j.carter@citymed.io', hospital: 'City Medical', role: 'Admin', status: 'Active', lastSeen: '1 hour ago' },
        { id: 3, name: 'Emily Blunt', email: 'emily@rural.clinic', hospital: 'Rural Clinic', role: 'Nurse', status: 'Blocked', lastSeen: 'Yesterday' },
    ];

    tbody.innerHTML = mockUsers.map(u => `
        <tr>
            <td class="ps-4">
                <div class="d-flex align-items-center">
                    <img src="https://ui-avatars.com/api/?name=${u.name}&background=random" class="rounded-circle me-3" width="32">
                    <div>
                        <div class="fw-bold text-dark mb-0">${u.name}</div>
                        <small class="text-muted">${u.email}</small>
                    </div>
                </div>
            </td>
            <td><span class="small fw-medium">${u.hospital}</span></td>
            <td><span class="badge bg-light text-dark border">${u.role}</span></td>
            <td>
                <span class="badge ${u.status === 'Active' ? 'bg-soft-success text-success' : 'bg-soft-danger text-danger'} px-3">
                    ${u.status}
                </span>
            </td>
            <td><small class="text-muted">${u.lastSeen}</small></td>
            <td class="text-end pe-4">
                <button class="btn btn-sm btn-white border me-1"><i class="fas fa-history text-muted"></i></button>
                <button class="btn btn-sm btn-white border me-1"><i class="fas fa-ban text-danger"></i></button>
            </td>
        </tr>
    `).join('');
}

// ─── 5. REVENUE SECTION ───────────────────────────────────────────────────────
function renderRevenueList() {
    const tbody = document.getElementById('revenueTableBody');
    if (!tbody) return;

    const txns = SuperAdminState.recentTransactions;
    if (txns.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-5 text-muted">No transactions recorded yet.</td></tr>`;
        return;
    }

    tbody.innerHTML = txns.map(tx => `
        <tr>
            <td class="ps-4 fw-bold text-indigo">#${tx.id}</td>
            <td>${tx.tenant}</td>
            <td class="small text-muted">${new Date(tx.date).toLocaleDateString()}</td>
            <td class="fw-bold text-dark">$${tx.amount.toFixed(2)}</td>
            <td><i class="fas fa-credit-card me-1 text-muted"></i> ${tx.method || 'Card'}</td>
            <td><span class="badge ${tx.status === 'paid' ? 'bg-soft-success text-success' : 'bg-soft-danger text-danger'} rounded-pill px-3">${tx.status.toUpperCase()}</span></td>
            <td class="text-end pe-4">
                <button class="btn btn-sm btn-white border"><i class="fas fa-download text-muted"></i></button>
            </td>
        </tr>
    `).join('');
}

// ─── 6. SYSTEM MONITORING ─────────────────────────────────────────────────────
function renderSystemMonitoring() {
    const log = document.getElementById('systemMonitorLog');
    if (!log) return;

    if (SuperAdminState.recentActivity.length === 0) {
        log.innerHTML = `<p class="text-center py-5 text-muted">No system events logged today.</p>`;
        return;
    }

    log.innerHTML = SuperAdminState.recentActivity.map(act => `
        <div class="d-flex mb-4">
            <div class="bg-soft-primary p-2 rounded-3 text-primary me-3" style="width: 40px; height: 40px; display: flex; align-items: center; justify-content: center;">
                <i class="fas fa-bolt"></i>
            </div>
            <div>
                <div class="fw-bold text-dark small mb-0">${act.event}</div>
                <div class="d-flex gap-2">
                    <small class="text-muted"><i class="fas fa-user me-1"></i>${act.actor}</small>
                    <small class="text-muted"><i class="fas fa-clock me-1"></i>${new Date(act.time).toLocaleTimeString()}</small>
                </div>
            </div>
        </div>
    `).join('');
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function animateNumber(id, target, prefix = '', suffix = '') {
    const el = document.getElementById(id);
    if (!el) return;
    const duration = 1200;
    const start = performance.now();
    const startVal = 0;
    function update(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = startVal + (target - startVal) * eased;
        el.textContent = prefix + (target > 1000 ? current.toLocaleString(undefined, { maximumFractionDigits: 0 }) : current.toFixed(2)) + suffix;
        if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
}

function setupFilters() {
    document.getElementById('tenantSearch')?.addEventListener('input', (e) => {
        const q = e.target.value.toLowerCase();
        const filtered = SuperAdminState.allTenants.filter(t => t.name.toLowerCase().includes(q) || t.admin_email.toLowerCase().includes(q));
        renderTenantTable(filtered);
    });
}

// Charts (Optimized)
let revChart = null;
let mixChart = null;

function renderCharts() {
    const rCtx = document.getElementById('revenueChart');
    if (rCtx && SuperAdminState.trends.length > 0) {
        if (revChart) revChart.destroy();
        revChart = new Chart(rCtx, {
            type: 'line',
            data: {
                labels: SuperAdminState.trends.map(t => t.month),
                datasets: [{
                    label: 'Platform Revenue',
                    data: SuperAdminState.trends.map(t => t.revenue),
                    borderColor: '#4F46E5',
                    backgroundColor: 'rgba(79, 70, 229, 0.05)',
                    pointBackgroundColor: '#fff',
                    pointBorderColor: '#4F46E5',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, grid: { display: false } },
                    x: { grid: { display: false } }
                }
            }
        });
    }

    const mCtx = document.getElementById('planChart');
    if (mCtx && SuperAdminState.stats.popular_plans) {
        const labels = Object.keys(SuperAdminState.stats.popular_plans);
        const data = Object.values(SuperAdminState.stats.popular_plans);
        if (mixChart) mixChart.destroy();
        mixChart = new Chart(mCtx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: labels.map(l => getColorForPlan(l)),
                    borderWidth: 0,
                    hoverOffset: 15
                }]
            },
            options: {
                cutout: '75%',
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { backgroundColor: '#1E293B', padding: 12, borderRadius: 8 }
                }
            }
        });
    }
}

async function impersonateTenant(id) {
    if (!confirm('You are about to securely login as this hospital administrator. Proceed?')) return;
    try {
        const data = await ApiService.impersonateTenant(id);
        if (data.access) {
            localStorage.setItem('accessToken', data.access);
            localStorage.setItem('refreshToken', data.refresh);
            localStorage.setItem('userRole', data.user.role);
            localStorage.setItem('userEmail', data.user.email);
            localStorage.setItem('firstName', data.user.firstName || '');
            localStorage.setItem('lastName', data.user.lastName || '');
            localStorage.setItem('tenantId', data.user.tenant_id);

            window.location.href = 'admin.html';
        }
    } catch { alert('Remote login failed.'); }
}
