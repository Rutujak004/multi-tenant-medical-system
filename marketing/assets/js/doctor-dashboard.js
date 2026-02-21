/**
 * MediFlow Doctor Dashboard
 * Clinical data integration
 */

const State = {
    appointments: [],
    currentPatientId: null,
    currentAppointmentId: null,
    stats: {
        today_load: 0,
        completed: 0,
        upcoming: 0,
        new_labs: 0
    }
};

document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) { window.location.href = 'login.html'; return; }

    // Init UI
    const firstName = localStorage.getItem('firstName') || 'Doctor';
    const lastName = localStorage.getItem('lastName') || '';
    const fullName = `Dr. ${firstName} ${lastName}`;

    if (document.getElementById('navDoctorName')) document.getElementById('navDoctorName').textContent = fullName;
    if (document.getElementById('welcomeName')) document.getElementById('welcomeName').textContent = fullName;

    // Load Data
    await loadDoctorDashboard();

    // Search Filter
    document.querySelector('input[placeholder="Filter patient..."]')?.addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase();
        const filtered = State.appointments.filter(a => {
            const name = (a.patient_name || '').toLowerCase();
            const reason = (a.reason || '').toLowerCase();
            return name.includes(term) || reason.includes(term);
        });
        renderActiveConsultations(filtered);
    });

    // Event Listeners
    setupEventListeners();
});

function setupEventListeners() {
    // Add Prescription Row
    document.getElementById('addPrescriptionRow')?.addEventListener('click', () => {
        addMedicationRow();
    });

    // Medical Record Form Submission
    document.getElementById('medicalRecordForm')?.addEventListener('submit', handleRecordSubmission);

    // Logout
    ['logoutBtn', 'navLogout'].forEach(id => {
        document.getElementById(id)?.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.clear();
            window.location.href = 'login.html';
        });
    });

    // Sidebar Toggle
    document.getElementById('sidebarToggle')?.addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('active');
    });

    // Welcome Banner Buttons
    document.getElementById('btnViewSchedule')?.addEventListener('click', () => {
        window.showSection('appointments');
    });

    document.getElementById('btnQuickNote')?.addEventListener('click', () => {
        alert('Quick Note feature is coming soon!');
    });
}

window.showSection = (name) => {
    const sections = ['overview', 'appointments', 'patients', 'prescriptions', 'labs'];
    sections.forEach(s => {
        const li = document.getElementById(`li-${s}`);
        if (li) li.classList.toggle('active', s === name);
    });

    // Content Switching Logic
    const content = document.getElementById('mainContent');
    if (!content) return;

    if (name === 'overview') {
        loadDoctorDashboard();
    } else {
        // Simple View for other sections until fully built
        const titles = {
            appointments: 'My Appointment Schedule',
            patients: 'My Patient Directory',
            prescriptions: 'Clinical Prescriptions',
            labs: 'Laboratory Investigations'
        };
        alert(`${titles[name] || name} view is currently leveraging the clinical overview. Full standalone module coming soon.`);
        window.showSection('overview');
    }
};

function addMedicationRow(data = {}) {
    const container = document.getElementById('prescriptionContainer');

    // Remove empty state message if exists
    if (container.querySelector('.text-muted.small')) {
        container.innerHTML = '';
    }

    const row = document.createElement('div');
    row.className = 'prescription-row shadow-sm animate__animated animate__fadeIn';
    row.innerHTML = `
        <div class="row g-2">
            <div class="col-12 d-flex justify-content-between align-items-center mb-2">
                <span class="badge bg-soft-indigo text-primary border-0 small">Medication #${container.children.length + 1}</span>
                <button type="button" class="btn btn-link text-danger p-0" onclick="this.closest('.prescription-row').remove()">
                    <i class="fas fa-times-circle"></i>
                </button>
            </div>
            <div class="col-12">
                <label class="x-small fw-bold text-muted mb-1 text-uppercase">Medicine Name</label>
                <input type="text" class="form-control form-control-sm medication-name" placeholder="e.g. Paracetamol" value="${data.name || ''}" required>
            </div>
            <div class="col-4">
                <label class="x-small fw-bold text-muted mb-1 text-uppercase">Dosage</label>
                <input type="text" class="form-control form-control-sm medication-dosage" placeholder="500mg" value="${data.dosage || ''}">
            </div>
            <div class="col-4">
                <label class="x-small fw-bold text-muted mb-1 text-uppercase">Frequency</label>
                <input type="text" class="form-control form-control-sm medication-freq" placeholder="1-0-1" value="${data.freq || ''}">
            </div>
            <div class="col-4">
                <label class="x-small fw-bold text-muted mb-1 text-uppercase">Duration</label>
                <input type="text" class="form-control form-control-sm medication-dur" placeholder="5 Days" value="${data.dur || ''}">
            </div>
        </div>
    `;
    container.appendChild(row);
}

async function loadDoctorDashboard() {
    try {
        const localDate = new Date().toISOString().split('T')[0];
        const data = await ApiService.getDoctorStats(`?date=${localDate}`);

        State.stats.today_load = data.stats.today_appointments || 0;
        State.stats.completed = data.stats.completed || 0;
        State.stats.upcoming = data.stats.upcoming || 0;
        State.stats.new_labs = data.stats.pending_labs || 0;
        State.appointments = data.appointments || [];

        // UI Updates
        updateStatCards();
        renderActiveConsultations(State.appointments);

    } catch (err) {
        console.error('Error loading doctor dashboard:', err);
    }
}

function updateStatCards() {
    if (document.getElementById('statTodayLoad')) document.getElementById('statTodayLoad').textContent = State.stats.today_load;
    if (document.getElementById('statCompleted')) document.getElementById('statCompleted').textContent = State.stats.completed;
    if (document.getElementById('statUpcoming')) document.getElementById('statUpcoming').textContent = State.stats.upcoming;
    if (document.getElementById('statNewLabs')) document.getElementById('statNewLabs').textContent = State.stats.new_labs;

    // Welcome Banner Summary
    if (document.getElementById('welcomeApptCount')) document.getElementById('welcomeApptCount').textContent = `${State.stats.today_load} appointments`;
    if (document.getElementById('welcomeCompletedCount')) document.getElementById('welcomeCompletedCount').textContent = State.stats.completed;
}

function renderActiveConsultations(appts) {
    const tbody = document.getElementById('consultationsBody');
    if (!tbody) return;

    if (!appts || appts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-5 text-muted">No appointments found for today.</td></tr>';
        return;
    }

    tbody.innerHTML = appts.map(a => {
        const time = new Date(a.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const patientName = a.patient_name || (a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : 'Unknown');
        const statusClass = a.status === 'completed' ? 'success' : 'warning';

        return `
            <tr>
                <td class="ps-4">
                    <div class="fw-800 text-primary" style="font-size: 0.95rem;">${time}</div>
                    <small class="text-muted">ID: #${a.id}</small>
                </td>
                <td>
                    <div class="d-flex align-items-center">
                        <div class="rounded-pill bg-soft-indigo d-flex align-items-center justify-content-center me-3" style="width:36px;height:36px;">
                            <i class="fas fa-user-injured text-primary"></i>
                        </div>
                        <div>
                            <div class="fw-700 text-dark">${patientName}</div>
                            <small class="text-muted">Patient ID: #${a.patient_id}</small>
                            ${a.vitals ? `
                                <div class="d-flex gap-2 mt-1" style="font-size: 0.75rem;">
                                    <span class="text-danger fw-600"><i class="fas fa-heartbeat me-1"></i>${a.vitals.blood_pressure || '—'}</span>
                                    <span class="text-warning fw-600"><i class="fas fa-thermometer-half me-1"></i>${a.vitals.temperature || '—'}°C</span>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </td>
                <td>
                    <div class="text-dark small fw-600">${a.reason || 'General Checkup'}</div>
                </td>
                <td>
                    <span class="badge bg-soft-${statusClass} text-${statusClass} rounded-pill px-3">${a.status}</span>
                </td>
                <td class="text-end pe-4">
                    <button class="btn btn-sm btn-light border rounded-pill px-3 me-2" onclick="viewHistory(${a.patient_id}, '${patientName}')">
                        <i class="fas fa-history me-1"></i> History
                    </button>
                    ${a.status !== 'completed' ? `
                    <button class="btn btn-sm btn-primary rounded-pill px-3" onclick="startVisit(${a.id}, ${a.patient_id})">
                        <i class="fas fa-plus-circle me-1"></i> Start Visit
                    </button>` : ''}
                </td>
            </tr>
        `;
    }).join('');
}

window.viewHistory = async (patientId, patientName) => {
    State.currentPatientId = patientId;

    const nameEl = document.getElementById('histPatientName');
    if (nameEl) nameEl.textContent = patientName;

    const headerEl = document.getElementById('histPatientHeader');
    if (headerEl) headerEl.textContent = `Comprehensive clinical profile for ${patientName}`;

    const modal = new bootstrap.Modal(document.getElementById('patientDetailsModal'));
    modal.show();

    // Reset All Lists
    ['historyTimeline', 'labHistoryList', 'prescriptionHistoryList'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = '<div class="text-center py-5 w-100"><div class="spinner-border text-primary spinner-border-sm me-2"></div>Loading profile data...</div>';
    });

    try {
        // Fetch All Data
        const [patient, records, labReports] = await Promise.all([
            ApiService.getPatient(patientId),
            ApiService.getMedicalRecords(`?patient=${patientId}&ordering=-visit_date,-created_at`),
            ApiService.getLabReports(`?patient=${patientId}&ordering=-created_at`)
        ]);

        // 1. Update Profile Info
        document.getElementById('histPatientDOB').textContent = patient.date_of_birth || '—';
        document.getElementById('histPatientPhone').textContent = patient.phone || '—';
        document.getElementById('histPatientAddress').textContent = patient.address || '—';
        document.getElementById('histPatientID').textContent = `ID: #${patient.id}`;
        if (document.getElementById('histPatientAvatar')) {
            document.getElementById('histPatientAvatar').src = `https://ui-avatars.com/api/?name=${encodeURIComponent(patientName)}&background=4F46E5&color=fff`;
        }

        const recordList = records.results || records || [];
        const labsList = labReports.results || labReports || [];

        // 2. Latest Vitals
        const vitalsContainer = document.getElementById('latestVitalsContainer');
        if (recordList.length > 0) {
            const latest = recordList[0];
            vitalsContainer.innerHTML = `
                <div class="row g-2 mt-2">
                    <div class="col-6"><p class="mb-0 small text-muted">BP</p><p class="fw-700 mb-0 small">${latest.blood_pressure || '—'}</p></div>
                    <div class="col-6"><p class="mb-0 small text-muted">Temp</p><p class="fw-700 mb-0 small">${latest.temperature || '—'}°C</p></div>
                    <div class="col-6"><p class="mb-0 small text-muted">Pulse</p><p class="fw-700 mb-0 small">${latest.pulse_rate || '—'}</p></div>
                    <div class="col-6"><p class="mb-0 small text-muted">Sugar</p><p class="fw-700 mb-0 small">${latest.blood_sugar || '—'}</p></div>
                </div>
            `;
        } else {
            vitalsContainer.innerHTML = '<p class="text-muted small mb-0">No vitals on file.</p>';
        }

        // 3. Timeline
        const timeline = document.getElementById('historyTimeline');
        if (recordList.length === 0 && labsList.length === 0) {
            timeline.innerHTML = '<div class="text-center py-5 text-muted">No clinical history found.</div>';
        } else {
            let combined = [
                ...recordList.map(r => ({ ...r, type: 'visit', sortDate: new Date(r.created_at || r.visit_date) })),
                ...labsList.map(l => ({ ...l, type: 'lab', sortDate: new Date(l.created_at) }))
            ].sort((a, b) => b.sortDate - a.sortDate);

            timeline.innerHTML = combined.map(item => {
                if (item.type === 'visit') {
                    return `
                        <div class="timeline-item">
                            <div class="timeline-dot"></div>
                            <div class="p-3 bg-white border rounded-4 shadow-sm">
                                <div class="d-flex justify-content-between align-items-start mb-2">
                                    <h6 class="fw-800 text-dark mb-0">${item.diagnosis || 'Clinical Visit'}</h6>
                                    <span class="badge bg-soft-indigo text-primary rounded-pill small">${new Date(item.visit_date).toLocaleDateString()}</span>
                                </div>
                                <p class="small text-muted mb-2"><i class="fas fa-user-md me-1"></i> Dr. ${item.doctor_name || 'N/A'}</p>
                                <div class="bg-light p-2 rounded-3 small mb-2">${item.treatment_plan || 'No plan details available.'}</div>
                                ${item.prescriptions && item.prescriptions.length > 0 ? `
                                    <div class="d-flex flex-wrap gap-1 mt-2">
                                        ${item.prescriptions.map(p => `<span class="badge border bg-white text-dark fw-500"><i class="fas fa-pills me-1 text-primary"></i> ${p.medication_name}</span>`).join('')}
                                    </div>
                                ` : ''}
                            </div>
                        </div>
                    `;
                } else {
                    return `
                        <div class="timeline-item">
                            <div class="timeline-dot bg-success"></div>
                            <div class="p-3 bg-white border rounded-4 shadow-sm">
                                <div class="d-flex justify-content-between align-items-start mb-2">
                                    <h6 class="fw-800 text-dark mb-0">${item.test_name}</h6>
                                    <span class="badge bg-soft-success text-success rounded-pill small">${new Date(item.created_at).toLocaleDateString()}</span>
                                </div>
                                <p class="small text-muted mb-2"><i class="fas fa-flask me-1"></i> Lab Investigation</p>
                                <div class="d-flex align-items-center justify-content-between">
                                    <span class="small badge bg-${item.status === 'completed' ? 'success' : 'warning'} text-white rounded-pill">${item.status}</span>
                                    ${item.report_file ? `<a href="${item.report_file}" target="_blank" class="btn btn-xs btn-outline-primary px-3 rounded-pill py-1 small" style="font-size: 0.7rem;">View Report</a>` : ''}
                                </div>
                            </div>
                        </div>
                    `;
                }
            }).join('');
        }

        // 4. Labs Tab
        const labsGrid = document.getElementById('labHistoryList');
        if (labsList.length === 0) {
            labsGrid.innerHTML = '<div class="col-12 text-center py-5 text-muted">No lab results available.</div>';
        } else {
            labsGrid.innerHTML = labsList.map(l => `
                <div class="col-md-6 col-lg-4">
                    <div class="p-3 border rounded-4 h-100 shadow-sm transition-all hover-translate-y">
                        <div class="d-flex justify-content-between mb-3">
                            <div class="rounded-pill bg-soft-success p-2 px-3 small text-success fw-bold">${new Date(l.created_at).toLocaleDateString()}</div>
                            <span class="badge bg-${l.status === 'completed' ? 'success' : 'warning'} text-white rounded-pill d-flex align-items-center">${l.status}</span>
                        </div>
                        <h6 class="fw-800 mb-1">${l.test_name}</h6>
                        <p class="text-muted small mb-3">${l.result_summary || 'Results pending review...'}</p>
                        ${l.report_file ? `<a href="${l.report_file}" target="_blank" class="btn btn-sm btn-outline-primary w-100 rounded-pill mt-auto"><i class="fas fa-file-pdf me-2"></i>View PDF Report</a>` : ''}
                    </div>
                </div>
            `).join('');
        }

        // 5. Prescriptions Tab
        const prescGrid = document.getElementById('prescriptionHistoryList');
        const allPresc = recordList.flatMap(r => (r.prescriptions || []).map(p => ({ ...p, date: r.visit_date, doc: r.doctor_name })));
        if (allPresc.length === 0) {
            prescGrid.innerHTML = '<div class="col-12 text-center py-5 text-muted">No prescription history found.</div>';
        } else {
            prescGrid.innerHTML = allPresc.map(p => `
                <div class="col-md-6">
                    <div class="p-3 border rounded-4 h-100 shadow-sm bg-white">
                        <div class="d-flex justify-content-between align-items-start mb-2">
                            <div>
                                <h6 class="fw-800 text-primary mb-0"><i class="fas fa-pills me-2"></i>${p.medication_name}</h6>
                                <small class="text-muted">${p.dosage} | ${p.frequency}</small>
                            </div>
                            <span class="badge bg-light text-dark border small">${new Date(p.date).toLocaleDateString()}</span>
                        </div>
                        <div class="mt-3 d-flex justify-content-between align-items-center">
                            <span class="text-success small fw-700">${p.duration}</span>
                            <small class="text-muted italic">By Dr. ${p.doc}</small>
                        </div>
                    </div>
                </div>
            `).join('');
        }

    } catch (err) {
        console.error('Error loading history:', err);
    }
};

window.startVisit = (appointmentId, patientId) => {
    State.currentAppointmentId = appointmentId;
    State.currentPatientId = patientId;

    // Reset form
    document.getElementById('medicalRecordForm').reset();
    document.getElementById('prescriptionContainer').innerHTML = '';

    // Add one default row
    addMedicationRow();

    const modal = new bootstrap.Modal(document.getElementById('addRecordModal'));
    modal.show();
};

async function handleRecordSubmission(e) {
    e.preventDefault();
    const btn = document.getElementById('saveRecordBtn');
    const errEl = document.getElementById('encounterError');
    const originalText = btn.innerHTML;

    if (errEl) {
        errEl.classList.add('d-none');
        errEl.textContent = '';
    }

    const diagnosis = document.getElementById('recDiagnosis').value.trim();
    if (!diagnosis) {
        if (errEl) {
            errEl.textContent = 'Provisional Diagnosis is required.';
            errEl.classList.remove('d-none');
        }
        return;
    }

    const payload = {
        patient: State.currentPatientId,
        doctor: JSON.parse(atob(localStorage.getItem('accessToken').split('.')[1])).user_id,
        visit_date: new Date().toISOString().split('T')[0],
        diagnosis: diagnosis,
        treatment_plan: document.getElementById('recPlan').value.trim(),
        notes: document.getElementById('recNotes').value.trim(),

        // Vitals
        blood_pressure: document.getElementById('recBP').value.trim(),
        temperature: document.getElementById('recTemp').value.trim(),
        pulse_rate: document.getElementById('recPulse').value.trim(),
        respiratory_rate: document.getElementById('recResp').value.trim(),
        weight: document.getElementById('recWeight').value.trim(),
        height: document.getElementById('recHeight').value.trim(),
        blood_sugar: document.getElementById('recSugar').value.trim()
    };

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving Encounter...';

    try {
        // 1. Create Medical Record
        const record = await ApiService.createMedicalRecord(payload);

        // 2. Create Prescriptions
        const rows = document.querySelectorAll('.prescription-row');
        for (const row of rows) {
            const name = row.querySelector('.medication-name').value.trim();
            const dosage = row.querySelector('.medication-dosage').value.trim();
            const freq = row.querySelector('.medication-freq').value.trim();
            const dur = row.querySelector('.medication-dur').value.trim();

            if (name) {
                await ApiService.createPrescription({
                    medical_record: record.id,
                    medication_name: name,
                    dosage: dosage || 'N/A',
                    frequency: freq || 'As directed',
                    duration: dur || '7 Days',
                    notes: ''
                });
            }
        }

        // 3. Create Lab Reports
        const labs = Array.from(document.getElementById('recLabs').selectedOptions).map(opt => opt.value);
        for (const testName of labs) {
            await ApiService.createLabReport({
                patient: State.currentPatientId,
                test_name: testName,
                test_date: new Date().toISOString().split('T')[0],
                status: 'pending',
                ordered_by: payload.doctor
            });
        }

        // 4. Mark appointment as completed
        if (State.currentAppointmentId) {
            await ApiService.updateAppointmentStatus(State.currentAppointmentId, 'completed');
        }

        bootstrap.Modal.getInstance(document.getElementById('addRecordModal')).hide();
        await loadDoctorDashboard();

    } catch (err) {
        console.error('Submission failed:', err);
        if (errEl) {
            let msg = 'Failed to save record. ';
            if (err.data) {
                if (typeof err.data === 'string') msg += err.data;
                else if (err.data.detail) msg += err.data.detail;
                else msg += JSON.stringify(err.data);
            } else {
                msg += 'Please check all required fields and network connection.';
            }
            errEl.textContent = msg;
            errEl.classList.remove('d-none');
            errEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
            alert('Failed to save record. Please check all fields.');
        }
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}
