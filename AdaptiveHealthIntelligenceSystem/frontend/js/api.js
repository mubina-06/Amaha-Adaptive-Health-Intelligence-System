// ===== API CLIENT =====
const API_BASE = window.location.origin;

const api = {
  token: () => localStorage.getItem('token'),

  headers(json = true) {
    const h = { 'bypass-tunnel-reminder': 'true' };
    if (json) h['Content-Type'] = 'application/json';
    const t = this.token();
    if (t) h['Authorization'] = `Bearer ${t}`;
    return h;
  },

  async request(method, path, body = null, form = false) {
    const opts = { method, headers: this.headers(!form) };
    if (body) opts.body = form ? body : JSON.stringify(body);
    const res = await fetch(API_BASE + path, opts);
    if (res.status === 204) return null;

    // Auto-logout on 401 — token expired or invalid
    if (res.status === 401) {
      localStorage.clear();
      document.getElementById('authPage').style.display  = 'flex';
      document.getElementById('appLayout').style.display = 'none';
      const data = await res.json().catch(() => ({}));
      throw new Error((data.detail || 'Session expired') + ' — please sign in again.');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || `Error ${res.status}`);
    return data;
  },

  get:    (path)        => api.request('GET',    path),
  post:   (path, body)  => api.request('POST',   path, body),
  put:    (path, body)  => api.request('PUT',    path, body),
  delete: (path)        => api.request('DELETE', path),

  // Auth
  register: (u, p)  => api.post('/api/auth/register', { username: u, password: p }),
  login(u, p) {
    const form = new URLSearchParams({ username: u, password: p });
    return api.request('POST', '/api/auth/token', form, true);
  },

  // Patients
  createPatient:  (d)        => api.post('/api/patients', d),
  listPatients:   (pg=1)     => api.get(`/api/patients?page=${pg}&page_size=50`),
  listDeleted:    ()         => api.get('/api/patients/deleted'),
  getPatient:     (id)       => api.get(`/api/patients/${id}`),
  updatePatient:  (id, d)    => api.put(`/api/patients/${id}`, d),
  deletePatient:  (id)       => api.delete(`/api/patients/${id}`),
  restorePatient: (id)       => api.post(`/api/patients/${id}/restore`, {}),
  hardDelete:     (id)       => api.delete(`/api/patients/${id}/permanent`),

  // Observations
  createObservation: (d)     => api.post('/api/observations', d),
  getObservations:   (pid)   => api.get(`/api/observations/${pid}`),
  getLatest:         (pid)   => api.get(`/api/observations/${pid}/latest`),

  // Assessments
  startAssessment:   (pid)   => api.post('/api/assessments/start', { patient_id: pid }),
  answerAssessment:  (id, a) => api.post(`/api/assessments/${id}/answer`, { answers: a }),
  measureAssessment: (id, m) => api.post(`/api/assessments/${id}/measurement`, { measurements: m }),
  getAssessment:     (id)    => api.get(`/api/assessments/${id}`),
  patientAssessments:(pid)   => api.get(`/api/assessments/patient/${pid}`),

  // Safety
  safetyCheck: (pid, data)   => api.post('/api/safety/check', { patient_id: pid, data }),
  listAlerts:  ()            => api.get('/api/alerts'),
  ackAlert:    (id)          => api.post(`/api/alerts/${id}/acknowledge`, {}),

  // ML Insights
  mlDashboard:    (pid)      => api.get(`/api/ml/dashboard/${pid}`),
  mlAnomalyDB:    (pid, vt)  => api.get(`/api/ml/anomaly/${pid}/${vt}`),
  mlHealthScore:  (pid)      => api.get(`/api/ml/health-score/${pid}`),
  mlSymptoms:     (d)        => api.post('/api/ml/symptoms', d),
  trends:  (pid) => api.get(`/api/monitoring/${pid}/trends`),
  analyze: (pid) => api.post(`/api/monitoring/${pid}/analyze`, {}),
};
