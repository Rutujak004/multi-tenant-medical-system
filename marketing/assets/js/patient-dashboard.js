/**
 * MediFlow Patient Portal
 * Patient data integration
 */

document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) { window.location.href = 'login.html'; return; }

    const userRole = localStorage.getItem('userRole');
    if (userRole !== 'PATIENT') {
        // If not patient, might be admin viewing patient portal. 
        // We'll allow for now if token exists but usually redirect.
    }

    // Load Data
    await loadPatientPortal();
});

async function loadPatientPortal() {
    try {
        const [appts, prescs, reports] = await Promise.all([
            ApiService.getPatientAppointments(),
            ApiService.getPatientPrescriptions(),
            ApiService.getPatientReports()
        ]);

        renderAppointments(appts.results || appts);
        renderPrescriptions(prescs.results || prescs);
        renderReports(reports.results || reports);

        // Update profile name
        const firstName = localStorage.getItem('firstName') || 'Patient';
        document.querySelector('h2.fw-bold').textContent = `Welcome back, ${firstName}!`;
        document.querySelector('.dropdown-toggle span').textContent = `Welcome, ${firstName} ${localStorage.getItem('lastName') || ''}`;

    } catch (err) {
        console.error('Error loading patient portal:', err);
    }
}

function renderAppointments(appts) {
    const tbody = document.querySelector('#appointments-section tbody');
    if (!tbody) return;

    if (appts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4 text-muted">No appointments found</td></tr>';
        return;
    }

    tbody.innerHTML = appts.map(a => `
        <tr>
            <td class="ps-4">
                <span class="fw-bold d-block text-dark">${new Date(a.start_time).toLocaleDateString()}</span>
                <small class="text-muted">${new Date(a.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
            </td>
            <td>
                <div class="d-flex align-items-center">
                    <img src="https://ui-avatars.com/api/?name=${a.doctor_name || 'Doc'}&background=random" class="rounded-circle me-3" width="35">
                    <div>
                        <span class="fw-bold d-block small">${a.doctor_name || 'Dr. Medical'}</span>
                        <small class="text-muted">Physician</small>
                    </div>
                </div>
            </td>
            <td class="small">${a.reason || 'General Checkup'}</td>
            <td class="text-end pe-4">
                <span class="badge bg-soft-${a.status === 'completed' ? 'secondary' : 'success'} text-${a.status === 'completed' ? 'secondary' : 'success'} fw-normal px-3 rounded-pill">
                    ${a.status}
                </span>
            </td>
        </tr>
    `).join('');
}

function renderPrescriptions(prescs) {
    const container = document.querySelector('#prescriptions-section .list-group');
    if (!container) return;

    if (prescs.length === 0) {
        container.innerHTML = '<div class="text-center py-4 text-muted">No active prescriptions</div>';
        return;
    }

    container.innerHTML = prescs.map(p => `
        <div class="list-group-item px-0 py-3 border-light">
            <div class="d-flex justify-content-between align-items-start">
                <div>
                    <h6 class="fw-bold mb-1 text-primary">${p.medication_name || 'Medication'}</h6>
                    <p class="small text-muted mb-0">Dosage: ${p.dosage || 'As directed'}</p>
                    <small class="text-muted">${new Date(p.created_at).toLocaleDateString()} • Dr. ${p.doctor_name || 'Specialist'}</small>
                </div>
                <button class="btn btn-sm btn-outline-primary rounded-pill px-3" onclick="downloadPrescription(${p.id})">
                    <i class="fas fa-download me-1"></i> PDF
                </button>
            </div>
        </div>
    `).join('');
}

function renderReports(reports) {
    const container = document.querySelector('#reports-section .list-group');
    if (!container) return;

    if (reports.length === 0) {
        container.innerHTML = '<div class="text-center py-4 text-muted">No lab reports found</div>';
        return;
    }

    container.innerHTML = reports.map(r => `
        <div class="list-group-item px-0 py-3 border-light">
            <div class="d-flex justify-content-between align-items-center">
                <div class="d-flex align-items-center">
                    <div class="bg-soft-info text-info p-3 rounded-circle me-3">
                        <i class="fas fa-flask"></i>
                    </div>
                    <div>
                        <h6 class="fw-bold mb-0">${r.test_name}</h6>
                        <small class="text-muted">Finalized: ${new Date(r.created_at).toLocaleDateString()}</small>
                    </div>
                </div>
                <button class="btn btn-sm btn-primary rounded-pill px-4" onclick="downloadReport(${r.id})">Download</button>
            </div>
        </div>
    `).join('');
}

window.downloadPrescription = (id) => alert('Generating PDF for prescription #' + id);
window.downloadReport = (id) => alert('Downloading report #' + id);
