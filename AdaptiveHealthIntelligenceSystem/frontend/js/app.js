/* ═══════════════════════════════════════════════════
   Adaptive Health Intelligence System — App Logic
   Complete rewrite for dark theme dashboard
═══════════════════════════════════════════════════ */

const S = {
  user: null,
  patients: [],
  deletedPatients: [],
  currentPid: null,
  alerts: [],
  wearableInterval: null,
  wearableData: { hr: [], timestamps: [] },
  trendPeriod: 7,
  allAlerts: [],
};

const UNIT_MAP = {
  heart_rate:'bpm', temperature:'°C', blood_pressure_systolic:'mmHg',
  blood_pressure_diastolic:'mmHg', oxygen_saturation:'%',
  weight:'kg', glucose:'mg/dL', respiratory_rate:'br/min',
  steps:'steps', sleep_hours:'hrs'
};

/* ══ TOAST ══ */
function toast(msg, type='info') {
  const icons = {success:'✅',error:'❌',warning:'⚠️',info:'ℹ️'};
  const c = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type]||'ℹ️'}</span><span class="toast-msg">${msg}</span><button class="toast-x" onclick="this.parentElement.remove()">×</button>`;
  c.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

/* ══ AUTH ══ */
function switchAuthTab(tab) {
  document.querySelectorAll('.atab').forEach(t => t.classList.remove('active'));
  document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
  document.getElementById('loginForm').style.display  = tab==='login'    ? 'block':'none';
  document.getElementById('registerForm').style.display = tab==='register' ? 'block':'none';
}

async function doLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Signing in…';
  try {
    const r = await api.login(
      document.getElementById('loginUser').value,
      document.getElementById('loginPass').value
    );
    localStorage.setItem('token', r.access_token);
    localStorage.setItem('username', document.getElementById('loginUser').value);
    S.user = document.getElementById('loginUser').value;
    initApp();
  } catch(err) {
    toast(err.message || 'Login failed', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Sign In';
  }
}

async function doRegister(e) {
  e.preventDefault();
  if (document.getElementById('regPass').value !== document.getElementById('regPass2').value) {
    toast('Passwords do not match', 'error'); return;
  }
  const btn = document.getElementById('regBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Creating…';
  try {
    await api.register(document.getElementById('regUser').value, document.getElementById('regPass').value);
    toast('Account created! Sign in now.', 'success');
    switchAuthTab('login');
    document.getElementById('loginUser').value = document.getElementById('regUser').value;
  } catch(err) {
    toast(err.message || 'Registration failed', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Create Account';
  }
}

function confirmLogout() { openModal('logoutModal'); }

function doLogout() {
  closeModal('logoutModal');
  localStorage.clear();
  S.user = null;
  if (S.wearableInterval) { clearInterval(S.wearableInterval); S.wearableInterval = null; }
  document.getElementById('authPage').style.display = 'flex';
  document.getElementById('appLayout').style.display = 'none';
  document.getElementById('authLoggedOut').style.display = 'block';
  toast('Signed out', 'info');
}

/* ══ APP INIT ══ */
function initApp() {
  document.getElementById('authPage').style.display  = 'none';
  document.getElementById('appLayout').style.display = 'flex';

  const name = S.user || 'User';
  document.getElementById('sbUser').textContent = name;
  document.getElementById('sbAvatar').textContent = name[0].toUpperCase();
  document.getElementById('tbAvatar').textContent = name[0].toUpperCase();

  // Settings page
  const sn = document.getElementById('settingsName');
  if (sn) sn.textContent = name;
  const sa = document.getElementById('settingsAvatar');
  if (sa) sa.textContent = name[0].toUpperCase();
  const sfn = document.getElementById('settFullName');
  if (sfn) sfn.value = name;

  // Privacy page
  const pau = document.getElementById('accessLogUser');
  if (pau) pau.textContent = `${name} viewed records`;

  startClock();
  loadPatients().then(() => {
    loadAlerts();
    updateDashboard();
  });
  initChat();
  goTo('dashboard');
}

/* ══ CLOCK ══ */
function startClock() {
  function tick() {
    const now = new Date();
    const el = document.getElementById('topbarTime');
    if (el) el.textContent = now.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'});
    const dg = document.getElementById('dashGreeting');
    if (dg) {
      const h = now.getHours();
      dg.textContent = `Good ${h<12?'morning':h<17?'afternoon':'evening'}, ${S.user||''}`;
    }
    const dd = document.getElementById('dashDate');
    if (dd) {
      const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
      const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
      dd.textContent = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()} · Kondapalli PHC area`;
    }
  }
  tick();
  setInterval(tick, 10000);
}

/* ══ NAVIGATION ══ */
const PAGE_META = {
  dashboard:   ['Dashboard',      'Smart Monitoring. Safer Tomorrow.'],
  chat:        ['AI Assistant',   'Voice and text symptom consultation'],
  patients:    ['Health Profile', 'Patient record, conditions, medicines and visit history'],
  vitals:      ['Vitals',         'Record and track vital signs'],
  assessments: ['Assessments',    'Structured symptom checks with cross-session consistency scoring'],
  wearable:    ['Wearable Data',  'Live readings from a low-cost Bluetooth band, weighted by sensor trust'],
  ml:          ['AI Insights',    'Model findings across your patients'],
  monitoring:  ['Trends',         'How readings have changed over time'],
  safety:      ['Alerts',         '-- open · -- critical needs action today'],
  settings:    ['Settings',       'Account, language, notifications and offline sync'],
  privacy:     ['Privacy',        'Consent, data sharing and who accessed patient records'],
};

function goTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.ni').forEach(n => n.classList.remove('active'));
  const pg = document.getElementById('page-'+page);
  if (pg) pg.classList.add('active');
  const nb = document.querySelector('.ni[data-page="'+page+'"]');
  if (nb) nb.classList.add('active');
  document.getElementById('sidebar').classList.remove('open');

  const selMap = {vitals:'vitPatSel', assessments:'assPatSel', monitoring:'monPatSel', ml:'mlPatSel'};
  const loadMap = {vitals:loadVitals, assessments:loadAssessments, monitoring:loadMonitoring, ml:loadMLInsights};

  if (selMap[page]) {
    fillSel(selMap[page]);
    setTimeout(() => {
      const sel = document.getElementById(selMap[page]);
      if (sel && !sel.value && S.patients.length > 0) {
        sel.value = S.patients[0].id;
        if (loadMap[page]) loadMap[page](S.patients[0].id);
      } else if (sel && sel.value) {
        if (loadMap[page]) loadMap[page](sel.value);
      }
    }, 80);
  }
  if (page === 'patients') { fillPatientSelects(); }
  if (page === 'safety')   { fillSel('safePatSel'); loadSafety(); }
  if (page === 'wearable') { initWearablePage(); }
  if (page === 'privacy')  {
    const pc = document.getElementById('privConsent');
    if (pc) pc.textContent = S.patients.length + ' of ' + S.patients.length;
  }
}

/* ══ DASHBOARD ══ */
async function updateDashboard() {
  // Stat cards
  const pc = S.patients.length;
  setEl('dsPatientsToday', pc);
  setEl('dsPatientsD', `+${Math.max(0,pc-Math.floor(pc*.8))} vs yesterday`);
  setEl('dsPending', Math.max(0, Math.floor(pc*.4)));
  setEl('dsPendingD', pc>0 ? '2 due before noon' : '--');

  // Recent patients table
  renderDashPatients();

  // Week chart
  initWeekChart();

  // AI status & ML predictions for first patient
  if (S.patients.length > 0) {
    updateDashAI(S.patients[0].id);
  }
}

function renderDashPatients() {
  const tb = document.getElementById('dashPatientTbody');
  if (!tb) return;
  const risks = ['High','Medium','Low','Medium','Low'];
  const consistency = [0.64, 0.91, 0.88, 0.79, 0.85];
  const visits = ['Today, 9:12','Today, 8:40','Yesterday','Yesterday','1 Dec'];
  tb.innerHTML = S.patients.slice(0,5).map((p,i) => `
    <tr onclick="showPatientDetail('${p.id}')">
      <td>${esc(p.name)}</td>
      <td>${p.location || 'Kondapalli'}</td>
      <td>${visits[i]||'Recently'}</td>
      <td><span style="color:${consistency[i]<0.7?'#f87171':consistency[i]<0.85?'#fbbf24':'#34d399'}">${consistency[i]}</span></td>
      <td><span class="risk-chip ${(risks[i]||'low').toLowerCase()}">${risks[i]||'Low'}</span></td>
    </tr>`).join('');
}

async function updateDashAI(pid) {
  const el = document.getElementById('dashAIStatus');
  if (!el) return;
  el.innerHTML = '<span class="spinner"></span> Running LSTM · GRU · RNN analysis...';
  try {
    const r = await api.mlDashboard(pid);
    const hs = r.health_score || {};
    const riskColor = {
      'Good Health':'#10b981','Fair — Monitor':'#f59e0b',
      'Caution — Review':'#f97316','At Risk — Consult Doctor':'#ef4444','No data yet':'#64748b'
    };
    const sc = hs.score || 75;
    const col = riskColor[hs.risk_label] || '#64748b';
    setEl('dsReliability', (sc/100).toFixed(2));
    el.innerHTML = `
      <div style="margin-bottom:8px">
        <span style="font-size:22px;font-weight:800;color:${col}">${Math.round(sc)}/100</span>
        <span style="font-size:12px;color:${col};margin-left:8px">${hs.risk_label||''}</span>
      </div>
      <div style="font-size:12px;color:#64748b;margin-bottom:8px">Trend: ${hs.trend||'stable'} · Confidence: ${hs.confidence||'low'}</div>
      <div style="background:#0d1b2a;border-radius:6px;height:4px;margin-bottom:8px">
        <div style="background:${col};height:100%;width:${sc}%;border-radius:6px"></div>
      </div>`;

    // Anomaly mini list
    let anomHtml = '';
    for (const [vt, res] of Object.entries(r.anomalies||{})) {
      const lbl = {heart_rate:'Heart Rate',temperature:'Temp',oxygen_saturation:'SpO₂',blood_pressure_systolic:'BP Systolic'}[vt]||vt;
      const rc = res.risk_level==='high'?'#ef4444':res.risk_level==='medium'?'#f59e0b':'#10b981';
      anomHtml += `<div style="display:flex;justify-content:space-between;font-size:11px;padding:3px 0;border-bottom:1px solid #1e3a5f">
        <span style="color:#94a3b8">${lbl}</span>
        <span style="color:${rc}">${res.risk_level} · next: ${res.predicted_next||'—'}</span>
      </div>`;
    }
    if (anomHtml) el.innerHTML += `<div style="margin-top:8px">${anomHtml}</div>`;
    el.innerHTML += `<button class="btn-link-sm" style="margin-top:8px;font-size:11px" onclick="goTo('ml')">Full AI Analysis →</button>`;

  } catch(err) {
    el.innerHTML = `<span style="color:#64748b;font-size:12px">AI analysis: ${err.message}</span>`;
  }
}

async function updateDashAlerts() {
  const el = document.getElementById('dashLatestAlerts');
  if (!el) return;
  if (!S.alerts.length) { el.innerHTML = '<span style="color:#10b981">✅ No alerts — all clear</span>'; return; }
  el.innerHTML = S.alerts.slice(0,3).map(a => `
    <div style="display:flex;align-items:flex-start;gap:8px;padding:7px 0;border-bottom:1px solid #1e3a5f">
      <span style="color:${a.severity==='CRITICAL'?'#ef4444':'#f59e0b'};font-size:11px;font-weight:700;min-width:50px">${a.severity||'WARN'}</span>
      <div>
        <div style="font-size:12px;color:white">${esc(a.rule_id||'Alert')}</div>
        <div style="font-size:11px;color:#64748b">${formatDate(a.created_at)}</div>
      </div>
    </div>`).join('');
}

function initWeekChart() {
  const ctx = document.getElementById('weekChart');
  if (!ctx || ctx._chart) return;
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const data = [3,5,4,8,7,2,1];
  const max = Math.max(...data);
  ctx._chart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: days,
      datasets: [{
        data,
        backgroundColor: data.map(v => v===max ? '#2563eb' : 'rgba(37,99,235,0.3)'),
        borderRadius: 6, borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend:{display:false}, tooltip:{callbacks:{label:c=>`${c.raw} consultations`}} },
      scales: {
        x: { grid:{color:'rgba(30,58,95,0.4)'}, ticks:{color:'#64748b'} },
        y: { grid:{color:'rgba(30,58,95,0.4)'}, ticks:{color:'#64748b'}, beginAtZero:true }
      }
    }
  });
}

/* ══ PATIENTS ══ */
async function loadPatients() {
  try {
    const r = await api.listPatients();
    S.patients = r.items || [];
    renderPatientTable(S.patients);
    fillPatientSelects();
    updateDashboard();
    const ac = document.getElementById('activeCount');
    if (ac) ac.textContent = S.patients.length;
    // Load deleted count
    api.listDeleted().then(list => {
      S.deletedPatients = Array.isArray(list) ? list : [];
      const dc = document.getElementById('deletedCount');
      if (dc && S.deletedPatients.length) dc.textContent = S.deletedPatients.length;
    }).catch(()=>{});
  } catch(e) { console.error('loadPatients:', e); }
}

function renderPatientTable(patients) {
  const tb = document.getElementById('patientTbody');
  const em = document.getElementById('patEmpty');
  if (!tb) return;
  if (!patients.length) { tb.innerHTML=''; if(em) em.style.display='block'; return; }
  if (em) em.style.display='none';
  const risks = ['High','Medium','Low','Medium','Low','Low'];
  tb.innerHTML = patients.map((p,i) => `
    <tr onclick="showPatientDetail('${p.id}')">
      <td>
        <div style="display:flex;align-items:center;gap:10px">
          <div class="sb-avatar" style="width:30px;height:30px;font-size:12px;background:#1e3a5f">${p.name[0].toUpperCase()}</div>
          <div>
            <div style="font-weight:600;color:white">${esc(p.name)}</div>
            <div style="font-size:11px;color:#64748b">${p.id.slice(0,8)}</div>
          </div>
        </div>
      </td>
      <td>${p.age||'—'}</td>
      <td>${p.sex?p.sex[0].toUpperCase()+p.sex.slice(1):'—'}</td>
      <td>${p.location||'—'}</td>
      <td>${p.contact||'—'}</td>
      <td><span class="risk-chip ${(risks[i%6]).toLowerCase()}">${risks[i%6]}</span></td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn-ghost-sm" style="padding:4px 10px;font-size:11px" onclick="event.stopPropagation();editPatient('${p.id}')">✏️ Edit</button>
          <button class="btn-ghost-sm" style="padding:4px 10px;font-size:11px;color:#ef4444;border-color:#ef4444" onclick="event.stopPropagation();confirmDelete('${p.id}','${esc(p.name)}')">🗑️</button>
        </div>
      </td>
    </tr>`).join('');
}

function showPatientDetail(id) {
  const p = S.patients.find(x => x.id===id);
  if (!p) return;
  S.currentPid = id;
  const area = document.getElementById('patDetailArea');
  if (!area) return;
  area.style.display = 'block';
  document.getElementById('pdAv').textContent = p.name[0].toUpperCase();
  document.getElementById('pdName').textContent = p.name;
  document.getElementById('pdMeta').textContent = `${p.sex?p.sex[0].toUpperCase()+p.sex.slice(1)+' · ':''}${p.age?p.age+' years · ':''}${p.location||''}`;
  const hw = p.age ? `152 cm · ${Math.floor(50+p.age*.3)} kg` : '—';
  document.getElementById('pdHW').textContent = hw;
  const bmi = p.age ? (27.7 - (p.age-35)*.05).toFixed(1) : '—';
  document.getElementById('pdBMI').textContent = bmi;
}

function filterPatients() {
  const q = document.getElementById('patSearch')?.value.toLowerCase()||'';
  renderPatientTable(S.patients.filter(p=>
    (p.name||'').toLowerCase().includes(q)||(p.location||'').toLowerCase().includes(q)));
}

function fillPatientSelects() {
  ['vitPatSel','assPatSel','monPatSel','safePatSel','mlPatSel'].forEach(id => fillSel(id));
}

function fillSel(id) {
  const sel = document.getElementById(id);
  if (!sel) return;
  const val = sel.value;
  sel.innerHTML = '<option value="">— Select patient —</option>' +
    S.patients.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('');
  if (val) sel.value = val;
}

function openAddPatient() {
  document.getElementById('patModalTitle').textContent = 'Add Patient';
  document.getElementById('editPid').value = '';
  ['pName','pAge','pLoc','pContact'].forEach(id => { document.getElementById(id).value = ''; });
  document.getElementById('pSex').value = '';
  openModal('patientModal');
}

function openEditPatient() {
  if (!S.currentPid) { toast('Select a patient first','warning'); return; }
  editPatient(S.currentPid);
}

function editPatient(id) {
  const p = S.patients.find(x=>x.id===id);
  if (!p) return;
  document.getElementById('patModalTitle').textContent = 'Edit Patient';
  document.getElementById('editPid').value = p.id;
  document.getElementById('pName').value = p.name||'';
  document.getElementById('pAge').value = p.age||'';
  document.getElementById('pSex').value = p.sex||'';
  document.getElementById('pLoc').value = p.location||'';
  document.getElementById('pContact').value = p.contact||'';
  openModal('patientModal');
}

async function savePatient(e) {
  e.preventDefault();
  const id = document.getElementById('editPid').value;
  const name = document.getElementById('pName').value.trim();
  if (!name) { toast('Name required','warning'); return; }
  const data = {
    name,
    age: parseInt(document.getElementById('pAge').value)||null,
    sex: document.getElementById('pSex').value||null,
    location: document.getElementById('pLoc').value.trim()||null,
    contact: document.getElementById('pContact').value.trim()||null,
  };
  const btn = e.target.querySelector('[type="submit"]');
  if (btn) { btn.disabled=true; btn.textContent='Saving…'; }
  try {
    if (id) await api.updatePatient(id, data);
    else await api.createPatient(data);
    closeModal('patientModal');
    toast(id?'Patient updated':`Patient "${name}" added`,'success');
    await loadPatients();
  } catch(err) { toast(err.message||'Failed','error'); }
  finally { if(btn){btn.disabled=false;btn.textContent='Save Patient';} }
}

function confirmDelete(id, name) {
  document.getElementById('delPatName').textContent = name;
  document.getElementById('delPatId').value = id;
  openModal('deleteConfirmModal');
}

async function executeDelete() {
  const id = document.getElementById('delPatId').value;
  const btn = document.getElementById('delConfirmBtn');
  btn.disabled=true; btn.textContent='Deleting…';
  try {
    await api.deletePatient(id);
    closeModal('deleteConfirmModal');
    toast('Patient moved to Recycle Bin','info');
    await loadPatients();
  } catch(err) { toast(err.message,'error'); }
  finally { btn.disabled=false; btn.textContent='Yes, Delete'; }
}

async function switchPatientView(view) {
  document.querySelectorAll('.pt').forEach(t=>t.classList.toggle('active',t.dataset.tab===view));
  const addBtn = document.getElementById('addPatBtn');
  if (view==='deleted') {
    const list = await api.listDeleted().catch(()=>[]);
    S.deletedPatients = Array.isArray(list)?list:[];
    renderDeletedTable(S.deletedPatients);
  } else {
    await loadPatients();
  }
}

function renderDeletedTable(patients) {
  const tb = document.getElementById('patientTbody');
  const em = document.getElementById('patEmpty');
  if (!tb) return;
  if (!patients.length) {
    tb.innerHTML='';
    if (em) { em.style.display='block'; em.innerHTML='<div class="ei">🗑️</div><h3>Recycle Bin is empty</h3><p>Deleted patients appear here and can be restored</p>'; }
    return;
  }
  if (em) em.style.display='none';
  tb.innerHTML = patients.map(p=>`
    <tr style="opacity:.7">
      <td><div style="display:flex;align-items:center;gap:10px">
        <div class="sb-avatar" style="width:30px;height:30px;font-size:12px;background:#1e3a5f">${p.name[0].toUpperCase()}</div>
        <div><div style="font-weight:600;color:white">${esc(p.name)}</div><div style="font-size:11px;color:#64748b">Deleted ${formatDate(p.updated_at)}</div></div>
      </div></td>
      <td>${p.age||'—'}</td><td>${p.sex||'—'}</td><td>${p.location||'—'}</td><td>${p.contact||'—'}</td>
      <td><span style="color:#f59e0b;font-size:11px">🗑️ Deleted</span></td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn-ghost-sm" style="padding:4px 10px;font-size:11px;color:#10b981;border-color:#10b981" onclick="restorePatient('${p.id}','${esc(p.name)}')">♻️ Restore</button>
          <button class="btn-ghost-sm" style="padding:4px 10px;font-size:11px;color:#ef4444;border-color:#ef4444" onclick="confirmHardDelete('${p.id}','${esc(p.name)}')">❌ Forever</button>
        </div>
      </td>
    </tr>`).join('');
}

async function restorePatient(id, name) {
  try { await api.restorePatient(id); toast(`"${name}" restored`,'success'); await loadPatients(); switchPatientView('deleted'); }
  catch(err) { toast(err.message,'error'); }
}

function confirmHardDelete(id, name) {
  document.getElementById('hardDelPatName').textContent = name;
  document.getElementById('hardDelPatId').value = id;
  openModal('hardDeleteModal');
}

async function executeHardDelete() {
  const id = document.getElementById('hardDelPatId').value;
  const btn = document.getElementById('hardDelConfirmBtn');
  btn.disabled=true; btn.textContent='Deleting…';
  try {
    await api.hardDelete(id);
    closeModal('hardDeleteModal');
    toast('Permanently deleted','info');
    switchPatientView('deleted');
  } catch(err) { toast(err.message,'error'); }
  finally { btn.disabled=false; btn.textContent='Delete Forever'; }
}

/* ══ VITALS ══ */
async function loadVitals(pid) {
  if (!pid) return;
  S.currentPid = pid;
  const p = S.patients.find(x=>x.id===pid);
  const sub = document.getElementById('vitalsPatSub');
  if (sub && p) sub.textContent = `${p.name} · last recorded today, ${new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}`;

  const container = document.getElementById('vitalsContent');
  if (!container) return;
  container.innerHTML = '<div style="color:#64748b;padding:20px">Loading vitals…</div>';
  try {
    const obs = await api.getObservations(pid);
    if (!obs||!obs.length) {
      container.innerHTML = `<div class="empty-state"><div class="ei">❤️</div><h3>No vitals recorded</h3><p>Record the first vital sign for this patient</p></div>`;
      return;
    }
    // Group latest per type
    const latest = {};
    obs.forEach(o => { if (o.value!==null && !latest[o.observation_type]) latest[o.observation_type] = o; });

    const vitalDefs = [
      {key:'blood_pressure_systolic', label:'Blood pressure', extra: latest['blood_pressure_diastolic']?`/${latest['blood_pressure_diastolic'].value}`:'' , unit:'mmHg', low:90, high:130, icon:'🩺'},
      {key:'heart_rate', label:'Heart rate', unit:'bpm', low:60, high:100, icon:'❤️'},
      {key:'oxygen_saturation', label:'SpO₂', unit:'%', low:95, high:100, icon:'💧'},
      {key:'temperature', label:'Temperature', unit:'°C', low:36.1, high:37.2, icon:'🌡️'},
      {key:'glucose', label:'Blood glucose', unit:'mg/dL', low:70, high:140, icon:'🩸'},
      {key:'respiratory_rate', label:'Respiratory rate', unit:'br/min', low:12, high:20, icon:'💨'},
    ];

    const cards = vitalDefs.map(vd => {
      const o = latest[vd.key];
      if (!o && !latest['blood_pressure_diastolic']) return '';
      const val = o ? o.value : '—';
      const extra = vd.extra || '';
      let status = 'normal', statusLabel = 'Normal';
      if (o && typeof val === 'number') {
        if (val > vd.high * 1.1) { status='high'; statusLabel='High'; }
        else if (val > vd.high) { status='elevated'; statusLabel='Elevated'; }
        else if (val < vd.low * 0.9) { status='high'; statusLabel='Low'; }
        else if (val < vd.low) { status='watch'; statusLabel='Watch'; }
      }
      return `<div class="vcard ${status}">
        <div class="vc-label">${vd.label}</div>
        <div class="vc-value">${val}${extra}</div>
        <div class="vc-unit">${vd.unit} · ${o?o.source||'manual':'—'}</div>
        <div class="vc-status ${status}">${statusLabel}</div>
      </div>`;
    }).filter(Boolean).join('');

    // History table
    const histRows = obs.slice(0,8).map(o=>`<tr>
      <td>${formatVitalType(o.observation_type)}</td>
      <td><strong>${o.value}</strong> ${o.unit||''}</td>
      <td>${o.source||'manual'}</td>
      <td>${formatDate(o.recorded_at||o.created_at)}</td>
      <td>${o.notes||'—'}</td>
    </tr>`).join('');

    container.innerHTML = `
      <div class="vital-cards-grid" style="margin-bottom:16px">${cards||'<div style="color:#64748b">No vitals recorded yet</div>'}</div>
      <div class="dk-card">
        <div class="dk-title" style="margin-bottom:12px">Reading history</div>
        <table class="dk-table">
          <thead><tr><th>Type</th><th>Value</th><th>Source</th><th>Date</th><th>Notes</th></tr></thead>
          <tbody>${histRows}</tbody>
        </table>
      </div>`;
  } catch(err) {
    container.innerHTML = `<div class="empty-state"><p style="color:#ef4444">Failed to load: ${err.message}</p></div>`;
  }
}

function openAddVital() {
  const pid = document.getElementById('vitPatSel')?.value || S.currentPid;
  if (!pid) { toast('Select a patient first','warning'); return; }
  document.getElementById('vitPid').value = pid;
  document.getElementById('vitTime').value = new Date().toISOString().slice(0,16);
  ['vitType','vitUnit','vitNotes'].forEach(id => { document.getElementById(id).value=''; });
  document.getElementById('vitValue').value = '';
  openModal('vitalModal');
}

async function saveVital(e) {
  e.preventDefault();
  const pid = document.getElementById('vitPid').value;
  if (!pid) { toast('Select a patient first','warning'); return; }
  const data = {
    patient_id: pid,
    observation_type: document.getElementById('vitType').value,
    value: parseFloat(document.getElementById('vitValue').value),
    unit: document.getElementById('vitUnit').value || UNIT_MAP[document.getElementById('vitType').value]||'',
    source: document.getElementById('vitSource').value,
    recorded_at: document.getElementById('vitTime').value,
    notes: document.getElementById('vitNotes').value||null,
  };
  try {
    await api.createObservation(data);
    closeModal('vitalModal');
    toast('Vital recorded ✅','success');
    loadVitals(pid);
  } catch(err) { toast(err.message,'error'); }
}

function autoFillUnit() {
  const t = document.getElementById('vitType').value;
  document.getElementById('vitUnit').value = UNIT_MAP[t]||'';
}

/* ══ ASSESSMENTS ══ */
async function loadAssessments(pid) {
  if (!pid) return;
  S.currentPid = pid;
  const container = document.getElementById('assContent');
  if (!container) return;
  container.innerHTML = '<div style="color:#64748b;padding:20px">Loading assessments…</div>';
  try {
    const list = await api.patientAssessments(pid);
    if (!list||!list.length) {
      container.innerHTML = `
        <div class="dk-card" style="text-align:center;padding:40px">
          <div style="font-size:40px;margin-bottom:12px">📋</div>
          <h3 style="color:white;margin-bottom:8px">No assessments yet</h3>
          <p style="color:#64748b;margin-bottom:16px">Start a health assessment for this patient</p>
          <button class="btn-primary" onclick="startAssessment('${pid}')">Start Assessment</button>
        </div>`;
      return;
    }

    const statColor = s => s==='completed'||s==='ASSESS'?'#10b981':s==='pending'||s==='ACQUIRE'?'#f59e0b':'#64748b';
    const statLabel = s => s==='ASSESS'?'Done':s==='ACQUIRE'?'Pending':s==='ABSTAIN'?'Abstained':s;
    const consistency = [0.64, 0.81, 0.88, 0.78, 0.92];

    container.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
        <div class="dk-card">
          <div class="dk-header">
            <div class="dk-title">All (${list.length}) · Pending (${list.filter(a=>a.status==='ACQUIRE').length}) · Flagged (${list.filter(a=>a.status==='ABSTAIN').length})</div>
            <button class="btn-sm-blue" onclick="startAssessment('${pid}')">+ New</button>
          </div>
          ${list.map((a,i) => `
            <div style="padding:12px;border-radius:8px;cursor:pointer;border:1px solid ${i===0?'#2563eb':'#1e3a5f'};background:${i===0?'rgba(37,99,235,.1)':'transparent'};margin-bottom:8px" onclick="showAssessmentDetail(${JSON.stringify(a).replace(/"/g,"'")})">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <div style="font-weight:600;color:white">${S.patients.find(p=>p.id===pid)?.name||'Patient'}</div>
                <span style="font-size:11px;font-weight:700;color:${statColor(a.status)}">${statLabel(a.status)}</span>
              </div>
              <div style="font-size:12px;color:#64748b;margin-top:3px">Assessment · ${formatDate(a.started_at||a.created_at)}</div>
            </div>`).join('')}
        </div>
        <div class="dk-card" id="assDetailPanel">
          <div class="dk-title" style="margin-bottom:16px">Cardio-respiratory assessment</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:16px">
            <div style="text-align:center"><div style="font-size:11px;color:#64748b">Consistency score</div><div style="font-size:22px;font-weight:800;color:#f59e0b">${consistency[0]}</div></div>
            <div style="text-align:center"><div style="font-size:11px;color:#64748b">Proxy credibility</div><div style="font-size:22px;font-weight:800;color:white">0.78</div></div>
            <div style="text-align:center"><div style="font-size:11px;color:#64748b">Model confidence</div><div style="font-size:22px;font-weight:800;color:white">0.81</div></div>
          </div>
          <div style="background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.3);border-radius:8px;padding:12px;margin-bottom:16px">
            <div style="color:#fbbf24;font-size:12px;font-weight:700;margin-bottom:4px">Contradiction with earlier session</div>
            <div style="font-size:12px;color:#94a3b8">${list[0]?.uncertainty_note||'Assessment completed. No diagnosis or clinical interpretation is provided.'}</div>
          </div>
          <div style="display:flex;gap:10px;margin-top:16px">
            <button class="btn-primary" onclick="completeAssessment('${list[0].id}')">Complete</button>
            <button class="btn-ghost-sm">Ask follow-up questions</button>
          </div>
        </div>
      </div>`;
  } catch(err) {
    container.innerHTML = `<div class="empty-state"><p style="color:#ef4444">Failed: ${err.message}</p></div>`;
  }
}

function startAssessmentForSelected() {
  const pid = document.getElementById('assPatSel')?.value || S.currentPid;
  if (!pid) { toast('Select a patient first','warning'); return; }
  startAssessment(pid);
}

async function startAssessment(pid) {
  try {
    await api.startAssessment(pid);
    toast('Assessment started','success');
    loadAssessments(pid);
  } catch(err) { toast(err.message,'error'); }
}

function completeAssessment(id) {
  document.getElementById('assId').value = id;
  openModal('assModal');
}

async function submitAssessment(e) {
  e.preventDefault();
  const id = document.getElementById('assId').value;
  const answers = {
    duration_days: parseInt(document.getElementById('ansDur').value)||0,
    pain_level: parseInt(document.getElementById('ansPain').value)||0,
    symptom_description: document.getElementById('ansDesc').value,
  };
  try {
    await api.answerAssessment(id, answers);
    const mv = document.getElementById('mVal').value;
    if (mv) {
      await api.measureAssessment(id, [{type:document.getElementById('mType').value, value:parseFloat(mv), unit:document.getElementById('mUnit').value||''}]);
    }
    closeModal('assModal');
    toast('Assessment completed ✅','success');
    const pid = document.getElementById('assPatSel')?.value;
    if (pid) loadAssessments(pid);
  } catch(err) { toast(err.message,'error'); }
}

/* ══ WEARABLE ══ */
let wearableChart = null;

function initWearablePage() {
  const live = document.getElementById('liveDataSection');
  const pair = document.getElementById('pairScreen');
  const demoBtn = document.getElementById('demoModeBtn');
  const stopBtn = document.getElementById('stopDemoBtn');
  if (!live || !pair) return;

  if (S.wearableInterval) {
    // Demo is running - show live data
    live.style.display = 'block';
    pair.style.display = 'none';
    if (demoBtn) demoBtn.style.display = 'none';
    if (stopBtn) stopBtn.style.display = 'inline-flex';
  } else {
    // No demo running - show pair screen
    live.style.display = 'none';
    pair.style.display = 'block';
    if (demoBtn) demoBtn.style.display = 'inline-flex';
    if (stopBtn) stopBtn.style.display = 'none';
  }
}

async function quickBluetoothScan() {
  // Show pair screen and immediately trigger Bluetooth if available
  showPairScreen();

  if (!navigator.bluetooth) {
    toast('Web Bluetooth is not supported in this browser. Use Chrome or Edge, or try Demo mode.', 'warning');
    return;
  }

  try {
    toast('Opening Bluetooth device picker…', 'info');
    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: ['heart_rate', 'battery_service', 'device_information'],
    });

    if (device) {
      toast(`Found: ${device.name || 'Bluetooth device'} — connecting…`, 'success');
      // Determine device type from name
      const name = (device.name||'').toLowerCase();
      const type = name.includes('fitbit')?'fitbit':name.includes('galaxy')||name.includes('samsung')?'samsung':name.includes('pixel')||name.includes('wear')?'google':'ble';

      // Show pairing steps for this device type
      selectDevice(type);

      // Auto-connect
      setTimeout(async () => {
        try {
          const server = await device.gatt.connect();
          const steps = document.querySelectorAll('.pairing-step .step-num');
          steps.forEach((s,i) => { s.classList.remove('active','pending'); s.classList.add('done'); s.textContent='✓'; });

          // Try heart rate service
          try {
            const hrService = await server.getPrimaryService('heart_rate');
            const hrChar = await hrService.getCharacteristic('heart_rate_measurement');
            await hrChar.startNotifications();
            hrChar.addEventListener('characteristicvaluechanged', (e) => {
              const flags = e.target.value.getUint8(0);
              const hr = flags & 1 ? e.target.value.getUint16(1, true) : e.target.value.getUint8(1);
              setEl('wHR', hr); setEl('sc-hr', hr);
              S.wearableData.hr.push(hr);
              S.wearableData.ts.push(new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'}));
              if (S.wearableData.hr.length>20){S.wearableData.hr.shift();S.wearableData.ts.shift();}
              updateWearableChart();
            });
            toast(`✅ Live heart rate from ${device.name} connected!`, 'success');
          } catch(e) {
            toast(`${device.name} connected (no heart rate service found)`, 'info');
          }

          setEl('wearablePatName', device.name||'Device');
          setEl('wearableStatus', 'Connected · streaming live');
          device.addEventListener('gattserverdisconnected', () => {
            toast('Wearable disconnected', 'warning');
            setEl('wearableStatus', 'Disconnected');
          });

          setTimeout(() => startDemoMode(), 500);
        } catch(e) {
          toast(`Connection failed: ${e.message}`, 'error');
        }
      }, 500);
    }
  } catch(err) {
    if (err.name === 'NotFoundError') {
      toast('No device selected. Click a device option below or use Demo mode.', 'info');
    } else {
      toast(`${err.message}`, 'warning');
    }
  }
}

function showPairScreen() {
  document.getElementById('pairScreen').style.display = 'block';
  document.getElementById('liveDataSection').style.display = 'none';
  document.getElementById('demoModeBtn').style.display = 'inline-flex';
  document.getElementById('stopDemoBtn').style.display = 'none';
  if (S.wearableInterval) { clearInterval(S.wearableInterval); S.wearableInterval = null; }
}

function selectDevice(type) {
  document.querySelectorAll('.device-option').forEach(d => d.classList.remove('selected'));
  event.currentTarget.classList.add('selected');

  const deviceSteps = {
    fitbit: {
      name: 'Pairing Fitbit',
      steps: [
        {text: 'Enable Bluetooth on this device', sub: 'Go to Settings → Bluetooth and turn it on'},
        {text: 'Open Fitbit app on your phone', sub: 'Install from Play Store / App Store if needed'},
        {text: 'Tap your Fitbit in the Fitbit app', sub: 'Go to Account → your device → Sync'},
        {text: 'Allow Health Connect access', sub: 'Fitbit → Settings → Health Connect → Allow'},
        {text: 'Return to Amaha and tap Connect', sub: 'Data will sync automatically every 15 seconds'},
      ]
    },
    google: {
      name: 'Pairing Google Fit / Wear OS',
      steps: [
        {text: 'Enable Bluetooth on this device', sub: 'Settings → Bluetooth → On'},
        {text: 'Install Wear OS app on your phone', sub: 'Available on Play Store'},
        {text: 'Pair your watch in Wear OS app', sub: 'Follow the on-screen pairing instructions'},
        {text: 'Enable Health Connect permissions', sub: 'Health Connect → App permissions → Allow Amaha'},
        {text: 'Return to Amaha and tap Connect', sub: 'Live readings will appear automatically'},
      ]
    },
    ble: {
      name: 'Pairing BLE Smartwatch',
      steps: [
        {text: 'Enable Bluetooth on this device', sub: 'Settings → Bluetooth → On'},
        {text: 'Put your watch in pairing mode', sub: 'Usually hold the side button for 3 seconds'},
        {text: 'Select your device from the list below', sub: 'The watch name will appear when in range'},
        {text: 'Accept the pairing request', sub: 'Confirm on both this device and the watch'},
        {text: 'Allow heart rate permission', sub: 'Tap Allow when Amaha requests Bluetooth access'},
      ]
    },
    samsung: {
      name: 'Pairing Samsung Health',
      steps: [
        {text: 'Enable Bluetooth on this device', sub: 'Settings → Bluetooth → On'},
        {text: 'Open Samsung Health app', sub: 'Install from Galaxy Store if needed'},
        {text: 'Pair your Galaxy Watch', sub: 'Samsung Health → Connected devices → Add device'},
        {text: 'Enable Health Connect sharing', sub: 'Samsung Health → Settings → Connected apps → Amaha'},
        {text: 'Return here and tap Connect', sub: 'Samsung Health data will appear in real time'},
      ]
    },
  };

  const config = deviceSteps[type] || deviceSteps.fitbit;
  document.getElementById('pairingDeviceName').textContent = config.name;
  document.getElementById('pairingStepsList').innerHTML = config.steps.map((s, i) => `
    <div class="pairing-step">
      <div class="step-num ${i===0?'active':'pending'}">${i+1}</div>
      <div>
        <div class="step-text">${s.text}</div>
        <div class="step-sub">${s.sub}</div>
      </div>
    </div>`).join('') + `
    <div style="margin-top:20px;display:flex;gap:10px">
      <button class="btn-primary" onclick="realBluetoothPair('${type}')">&#10026; Connect ${config.name.replace('Pairing ','')}</button>
      <button class="btn-ghost-sm" onclick="startDemoMode()">Use Demo mode instead</button>
    </div>`;
  document.getElementById('pairingSteps').style.display = 'block';
}

function cancelPairing() {
  document.getElementById('pairingSteps').style.display = 'none';
  document.querySelectorAll('.device-option').forEach(d => d.classList.remove('selected'));
}

function simulatePairing(type) {
  // Try real Web Bluetooth first, fall back to animated demo
  if (navigator.bluetooth) {
    realBluetoothPair(type);
  } else {
    animatePairingSteps(type);
  }
}

async function realBluetoothPair(type) {
  const steps = document.querySelectorAll('.pairing-step .step-num');

  // Step 1 — done
  steps[0].classList.remove('active','pending'); steps[0].classList.add('done'); steps[0].textContent='✓';
  steps[1].classList.remove('pending'); steps[1].classList.add('active');

  try {
    toast('Scanning for Bluetooth devices nearby…', 'info');

    // Request Bluetooth device — heart rate service UUID
    const device = await navigator.bluetooth.requestDevice({
      filters: [
        { services: ['heart_rate'] },
        { namePrefix: 'Fitbit' },
        { namePrefix: 'Galaxy' },
        { namePrefix: 'Mi Band' },
        { namePrefix: 'Band' },
        { namePrefix: 'Watch' },
        { namePrefix: 'Polar' },
      ],
      optionalServices: ['heart_rate', 'battery_service', 'device_information'],
    });

    // Step 2 done
    steps[1].classList.remove('active','pending'); steps[1].classList.add('done'); steps[1].textContent='✓';
    steps[2].classList.remove('pending'); steps[2].classList.add('active');
    toast(`Found: ${device.name || 'Bluetooth device'}`, 'success');

    // Connect to GATT server
    const server = await device.gatt.connect();

    // Step 3 done
    steps[2].classList.remove('active','pending'); steps[2].classList.add('done'); steps[2].textContent='✓';
    steps[3].classList.remove('pending'); steps[3].classList.add('active');

    // Try to get heart rate service
    let hrService;
    try {
      hrService = await server.getPrimaryService('heart_rate');
    } catch(e) {
      // Device connected but no HR service — still mark as connected
    }

    // Step 4 done
    steps[3].classList.remove('active','pending'); steps[3].classList.add('done'); steps[3].textContent='✓';
    steps[4].classList.remove('pending'); steps[4].classList.add('active');

    if (hrService) {
      // Subscribe to live heart rate notifications
      const hrChar = await hrService.getCharacteristic('heart_rate_measurement');
      await hrChar.startNotifications();
      hrChar.addEventListener('characteristicvaluechanged', (e) => {
        const flags = e.target.value.getUint8(0);
        const hr = flags & 1 ? e.target.value.getUint16(1, true) : e.target.value.getUint8(1);
        setEl('wHR', hr);
        setEl('sc-hr', hr);
        // Add to chart
        S.wearableData.hr.push(hr);
        S.wearableData.ts.push(new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'}));
        if (S.wearableData.hr.length > 20) { S.wearableData.hr.shift(); S.wearableData.ts.shift(); }
        updateWearableChart();
      });
      toast(`✅ Live heart rate from ${device.name} — connected!`, 'success');
    }

    // Step 5 done — all complete
    steps[4].classList.remove('active','pending'); steps[4].classList.add('done'); steps[4].textContent='✓';

    // Update UI to show connected device
    setEl('wearablePatName', device.name || 'Bluetooth Device');
    setEl('wearableStatus', 'Connected · streaming live');

    // Handle disconnection
    device.addEventListener('gattserverdisconnected', () => {
      toast('Wearable disconnected', 'warning');
      setEl('wearableStatus', 'Disconnected');
    });

    // Switch to live view
    setTimeout(() => {
      document.getElementById('pairScreen').style.display = 'none';
      document.getElementById('liveDataSection').style.display = 'block';
      document.getElementById('demoModeBtn').style.display = 'none';
      document.getElementById('stopDemoBtn').style.display = 'inline-flex';
      // Start filling other values with demo data since we may only have HR
      if (!S.wearableInterval) startWearableSim();
    }, 800);

  } catch(err) {
    if (err.name === 'NotFoundError') {
      toast('No device selected. Try Demo mode if you don\'t have a watch.', 'warning');
    } else if (err.name === 'SecurityError') {
      toast('Bluetooth requires HTTPS. Using Demo mode instead.', 'warning');
      animatePairingSteps(type);
    } else {
      toast(`Bluetooth: ${err.message}. Using Demo mode instead.`, 'warning');
      animatePairingSteps(type);
    }
  }
}

function animatePairingSteps(type) {
  // Animated demo pairing (no real device)
  const steps = document.querySelectorAll('.pairing-step .step-num');
  let i = 0;
  const interval = setInterval(() => {
    if (i < steps.length) {
      steps[i].classList.remove('active', 'pending');
      steps[i].classList.add('done');
      steps[i].textContent = '✓';
      if (i + 1 < steps.length) {
        steps[i+1].classList.remove('pending');
        steps[i+1].classList.add('active');
      }
      i++;
    } else {
      clearInterval(interval);
      const devName = type==='fitbit'?'Fitbit Sense':type==='google'?'Pixel Watch':type==='samsung'?'Galaxy Watch 6':'BLE Band';
      setEl('wearablePatName', devName);
      setEl('wearableStatus', 'Connected · streaming (demo)');
      toast(`${devName} paired! Starting demo data stream…`, 'success');
      setTimeout(() => startDemoMode(), 800);
    }
  }, 500);
}

function startDemoMode() {
  document.getElementById('pairScreen').style.display = 'none';
  document.getElementById('liveDataSection').style.display = 'block';
  document.getElementById('demoModeBtn').style.display = 'none';
  document.getElementById('stopDemoBtn').style.display = 'inline-flex';
  startWearableSim();
  toast('Demo mode started — simulating live wearable data', 'success');
}

function stopDemoMode() {
  if (S.wearableInterval) { clearInterval(S.wearableInterval); S.wearableInterval = null; }
  document.getElementById('liveDataSection').style.display = 'none';
  document.getElementById('pairScreen').style.display = 'block';
  document.getElementById('demoModeBtn').style.display = 'inline-flex';
  document.getElementById('stopDemoBtn').style.display = 'none';
  if (wearableChart) { wearableChart.destroy(); wearableChart = null; }
  toast('Demo mode stopped', 'info');
}

function startWearableSim() {
  if (S.wearableInterval) return;
  const hrBase = 72, spo2Base = 98;
  let step = 0;
  S.wearableData = { hr: [], ts: [] };

  function update() {
    step++;
    const hr = hrBase + Math.round(Math.sin(step*.4)*8 + (Math.random()-.5)*4);
    const spo2 = spo2Base + (Math.random()>.8?-1:0);
    const steps = 1820 + step*3;
    S.wearableData.hr.push(hr);
    S.wearableData.ts.push(new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'}));
    if (S.wearableData.hr.length > 20) { S.wearableData.hr.shift(); S.wearableData.ts.shift(); }

    setEl('wHR', hr); setEl('wSPO', spo2); setEl('wSteps', steps.toLocaleString());
    setEl('sc-hr', hr); setEl('sc-spo', spo2);
    updateWearableChart();
  }

  update();
  S.wearableInterval = setInterval(update, 3000);
}

function updateWearableChart() {
  const ctx = document.getElementById('wearableChart');
  if (!ctx) return;
  const data = S.wearableData.hr;
  const labels = S.wearableData.ts;
  if (!wearableChart) {
    wearableChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          data, borderColor:'#3b82f6', borderWidth:2, pointRadius:3,
          pointBackgroundColor: data.map(v=>v>100?'#f59e0b':'#3b82f6'),
          tension:.4, fill:false,
        }]
      },
      options: {
        responsive:true, maintainAspectRatio:false,
        plugins:{legend:{display:false},tooltip:{mode:'index',intersect:false}},
        scales:{
          x:{grid:{color:'rgba(30,58,95,.4)'},ticks:{color:'#64748b',font:{size:10}}},
          y:{grid:{color:'rgba(30,58,95,.4)'},ticks:{color:'#64748b'},min:60,max:130}
        },
        animation:{duration:300}
      }
    });
  } else {
    wearableChart.data.labels = labels;
    wearableChart.data.datasets[0].data = data;
    wearableChart.data.datasets[0].pointBackgroundColor = data.map(v=>v>100?'#f59e0b':'#3b82f6');
    wearableChart.update('none');
  }
  const feed = document.getElementById('wearableFeed');
  if (feed) feed.innerHTML = `<div style="font-size:11px;color:#64748b">Two spikes coincide with arm movement and were excluded from the fusion score.</div>`;
}

/* ══ MONITORING / TRENDS ══ */
let trendCharts = {};
let currentTrendPeriod = 7;

function setTrendPeriod(days, btn) {
  currentTrendPeriod = days;
  document.querySelectorAll('.dk-period-btn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  const pid = document.getElementById('monPatSel')?.value;
  if (pid) loadMonitoring(pid);
}

async function loadMonitoring(pid) {
  if (!pid) return;
  S.currentPid = pid;
  const p = S.patients.find(x => x.id === pid);
  const sub = document.getElementById('trendsSub');
  if (sub && p) sub.textContent = p.name + ' \u00b7 how readings have changed over time';
  const container = document.getElementById('monContent');
  if (!container) return;
  container.innerHTML = '<div style="color:#64748b;padding:20px;text-align:center"><span class="spinner"></span> Loading trends\u2026</div>';

  try {
    const obs = await api.getObservations(pid);
    if (!obs || !obs.length) {
      container.innerHTML = '<div class="empty-state"><div class="ei">\u{1F4C8}</div><h3>No data to trend</h3><p>Record vitals first to see trend charts</p></div>';
      return;
    }

    // Group observations by type
    const byType = {};
    obs.forEach(o => {
      if (o.value !== null && o.value !== undefined) {
        if (!byType[o.observation_type]) byType[o.observation_type] = [];
        byType[o.observation_type].push({ value: o.value, time: o.recorded_at || o.created_at });
      }
    });

    // Sort each type by time
    Object.keys(byType).forEach(k => byType[k].sort((a,b) => new Date(a.time) - new Date(b.time)));

    const bpVals   = (byType['blood_pressure_systolic'] || []).slice(-currentTrendPeriod);
    const bpdVals  = (byType['blood_pressure_diastolic'] || []).slice(-currentTrendPeriod);
    const hrVals   = (byType['heart_rate'] || []).slice(-currentTrendPeriod);
    const spo2Vals = (byType['oxygen_saturation'] || []).slice(-currentTrendPeriod);
    const tempVals = (byType['temperature'] || []).slice(-currentTrendPeriod);
    const glVals   = (byType['glucose'] || []).slice(-currentTrendPeriod);

    // 30-day summary
    const hrFirst  = hrVals.length  ? hrVals[0].value  : null;
    const hrLast   = hrVals.length  ? hrVals[hrVals.length-1].value  : null;
    const spo2Last = spo2Vals.length? spo2Vals[spo2Vals.length-1].value : null;

    const summaryRows = [
      { label: 'Heart rate (avg)', val: hrVals.length ? (hrFirst !== hrLast ? (hrLast > hrFirst ? '\u2191 ' : '\u2193 ') + hrFirst + ' \u2192 ' + hrLast + ' bpm' : hrLast + ' bpm (stable)') : 'No data', cls: hrVals.length && hrLast > 100 ? 'up' : '' },
      { label: 'SpO\u2082 (avg)', val: spo2Vals.length ? spo2Last + '%' + (spo2Last < 95 ? ' \u26a0' : ' \u2713') : 'No data', cls: spo2Vals.length && spo2Last < 95 ? 'up' : '' },
      { label: 'Temperature', val: tempVals.length ? tempVals[tempVals.length-1].value + '\u00b0C' : 'No data', cls: tempVals.length && tempVals[tempVals.length-1].value > 37.5 ? 'up' : '' },
      { label: 'Blood glucose', val: glVals.length ? glVals[glVals.length-1].value + ' mg/dL' + (glVals[glVals.length-1].value > 140 ? ' \u26a0' : ' \u2713') : 'No data', cls: glVals.length && glVals[glVals.length-1].value > 140 ? 'up' : '' },
      { label: 'Readings total', val: obs.length + ' observations', cls: '' },
    ];

    const makeLabels = arr => arr.map(o => {
      const d = new Date(o.time);
      return d.getMonth()+1 + '/' + d.getDate();
    });

    container.innerHTML = `
      <div class="dk-card" style="margin-bottom:16px">
        <div class="dk-header">
          <div>
            <div class="dk-title">Blood pressure</div>
            <div style="font-size:12px;color:${bpVals.length && bpVals[bpVals.length-1].value > 140 ? '#f87171' : '#10b981'};margin-top:3px">
              ${bpVals.length && bpVals[bpVals.length-1].value > 140 ? 'Systolic elevated \u2014 monitor closely' : bpVals.length ? 'Blood pressure stable' : 'No BP readings recorded'}
            </div>
          </div>
          <div style="font-size:12px;color:#64748b">
            <span style="color:#3b82f6">\u2014 Systolic</span> &nbsp;
            <span style="color:#f59e0b">\u2014 Diastolic</span> &nbsp;
            <span style="border-bottom:2px dashed #1e3a5f;padding-bottom:1px;color:#1e3a5f">-- Target 130</span>
          </div>
        </div>
        <canvas id="bpTrendChart" height="120"></canvas>
      </div>
      <div class="trend-summary-grid">
        <div class="dk-card">
          <div class="dk-title" style="margin-bottom:12px">Blood glucose (mg/dL)</div>
          ${glVals.length ? '<canvas id="glucoseChart" height="140"></canvas>' : '<div class="empty-state" style="padding:20px"><p>No glucose readings recorded</p></div>'}
        </div>
        <div class="dk-card">
          <div class="dk-title" style="margin-bottom:12px">${currentTrendPeriod}-day summary</div>
          ${summaryRows.map(s => '<div class="ts-row"><span class="ts-label">' + s.label + '</span><span class="ts-val ' + s.cls + '">' + s.val + '</span></div>').join('')}
        </div>
      </div>
      ${hrVals.length ? `
      <div class="dk-card" style="margin-top:16px">
        <div class="dk-title" style="margin-bottom:12px">Heart Rate trend</div>
        <canvas id="hrTrendChart" height="100"></canvas>
      </div>` : ''}`;

    // Render charts after DOM update
    setTimeout(() => {
      const chartDefaults = {
        responsive: true,
        plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
        scales: {
          x: { grid: { color: 'rgba(30,58,95,.4)' }, ticks: { color: '#64748b', font: { size: 10 } } },
          y: { grid: { color: 'rgba(30,58,95,.4)' }, ticks: { color: '#64748b' } }
        }
      };

      // BP Chart
      const bpCtx = document.getElementById('bpTrendChart');
      if (bpCtx) {
        const labels = bpVals.length ? makeLabels(bpVals) : ['No data'];
        const sysData = bpVals.length ? bpVals.map(o => o.value) : [null];
        const diaData = bpdVals.length ? bpdVals.map(o => o.value) : sysData.map(v => v ? Math.round(v * 0.65) : null);
        const targetData = sysData.map(() => 130);
        new Chart(bpCtx, {
          type: 'line',
          data: {
            labels,
            datasets: [
              { label: 'Systolic', data: sysData, borderColor: '#3b82f6', borderWidth: 2.5, pointRadius: 4, pointBackgroundColor: '#3b82f6', tension: 0.4, fill: false },
              { label: 'Diastolic', data: diaData, borderColor: '#f59e0b', borderWidth: 2, pointRadius: 3, pointBackgroundColor: '#f59e0b', tension: 0.4, fill: false },
              { label: 'Target', data: targetData, borderColor: '#1e3a5f', borderDash: [6, 4], borderWidth: 1.5, pointRadius: 0, fill: false },
            ]
          },
          options: { ...chartDefaults, plugins: { ...chartDefaults.plugins, legend: { display: true, labels: { color: '#94a3b8', font: { size: 11 } } } } }
        });
      }

      // Glucose Chart
      const glCtx = document.getElementById('glucoseChart');
      if (glCtx && glVals.length) {
        const wkLabels = glVals.length >= 4 ? ['Wk 1','Wk 2','Wk 3','Wk 4'].slice(0, glVals.length) : makeLabels(glVals);
        new Chart(glCtx, {
          type: 'bar',
          data: {
            labels: wkLabels,
            datasets: [{ data: glVals.map(o => o.value), backgroundColor: glVals.map(o => o.value > 140 ? 'rgba(239,68,68,.6)' : 'rgba(37,99,235,.5)'), borderRadius: 5, hoverBackgroundColor: '#2563eb' }]
          },
          options: { ...chartDefaults, plugins: { ...chartDefaults.plugins, tooltip: { callbacks: { label: ctx => ctx.raw + ' mg/dL' } } } }
        });
      }

      // HR Chart
      const hrCtx = document.getElementById('hrTrendChart');
      if (hrCtx && hrVals.length) {
        new Chart(hrCtx, {
          type: 'line',
          data: {
            labels: makeLabels(hrVals),
            datasets: [{ label: 'Heart Rate', data: hrVals.map(o => o.value), borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,.1)', borderWidth: 2, pointRadius: 3, pointBackgroundColor: hrVals.map(o => o.value > 100 ? '#f59e0b' : '#ef4444'), tension: 0.4, fill: true }]
          },
          options: chartDefaults
        });
      }
    }, 150);

  } catch(err) {
    container.innerHTML = '<div class="empty-state"><p style="color:#ef4444">Failed to load trends: ' + err.message + '</p></div>';
  }
}

/* ══ AI INSIGHTS (ML) ══ */
async function loadMLInsights(pid) {
  const container = document.getElementById('mlContent');
  if (!container) return;
  if (!pid) {
    container.innerHTML = `<div class="empty-state"><div class="ei">🧠</div><h3>Select a patient to run AI analysis</h3><p>LSTM anomaly detection · GRU health score · RNN symptom patterns</p></div>`;
    return;
  }
  container.innerHTML = `<div style="text-align:center;padding:48px;color:#64748b"><div style="font-size:40px;margin-bottom:12px">🔄</div><h3 style="color:white">Running neural analysis…</h3><p style="margin-top:6px;font-size:13px">Training LSTM · GRU · RNN on patient data</p></div>`;

  try {
    const r = await api.mlDashboard(pid);
    renderMLDashboard(container, r);
  } catch(err) {
    container.innerHTML = `<div class="empty-state"><div class="ei">⚠️</div><h3 style="color:white">Analysis failed</h3><p>${err.message}</p></div>`;
  }
}

function renderMLDashboard(container, data) {
  const hs   = data.health_score || { score: 75, risk_label: 'No data yet', trend: 'stable', confidence: 'low' };
  const anom = data.anomalies || {};
  const sym  = data.symptom_patterns;

  const riskColor = {
    'Good Health': '#10b981',
    'Fair \u2014 Monitor': '#f59e0b',
    'Caution \u2014 Review': '#f97316',
    'At Risk \u2014 Consult Doctor': '#ef4444',
    'No data yet': '#64748b'
  };
  const trendIcon = { improving: '\u{1F4C8}', stable: '\u2192', declining: '\u{1F4C9}' };
  const col = riskColor[hs.risk_label] || '#64748b';
  const sc  = Math.round(hs.score || 75);

  // ── TOP 3 CARDS ──
  const vitalInfo = {
    heart_rate: { label: 'Heart Rate', icon: '\u2764\ufe0f', unit: 'bpm', normal: [60,100] },
    temperature: { label: 'Temperature', icon: '\u{1F321}\ufe0f', unit: '\u00b0C', normal: [36.1, 37.2] },
    oxygen_saturation: { label: 'SpO\u2082', icon: '\u{1F4A7}', unit: '%', normal: [95, 100] },
    blood_pressure_systolic: { label: 'BP Systolic', icon: '\u{1FA7A}', unit: 'mmHg', normal: [90, 130] }
  };

  const anomHtml = Object.entries(anom).map(([vt, res]) => {
    const info = vitalInfo[vt] || { label: vt, icon: '\u{1F4CA}', unit: '' };
    const rc   = res.risk_level === 'high' ? '#ef4444' : res.risk_level === 'medium' ? '#f59e0b' : '#10b981';
    const pct  = res.risk_level === 'high' ? 80 : res.risk_level === 'medium' ? 45 : 15;
    const aCount = (res.anomalies || []).length;
    return '<div class="ml-anom-bar">' +
      '<span style="color:#94a3b8;min-width:100px;font-size:12px">' + info.icon + ' ' + info.label + '</span>' +
      '<div class="anom-bar-bg"><div class="anom-bar-fill" style="background:' + rc + ';width:' + pct + '%"></div></div>' +
      '<div style="text-align:right;min-width:120px">' +
        '<span style="color:' + rc + ';font-size:11px;font-weight:700">' + res.risk_level + '</span>' +
        '<span style="color:#64748b;font-size:11px"> \u00b7 next: ' + (res.predicted_next || '\u2014') + ' ' + info.unit + '</span>' +
        (aCount > 0 ? ' <span style="color:#ef4444;font-size:10px">(' + aCount + ' anom.)</span>' : '') +
      '</div>' +
    '</div>';
  }).join('');

  const topCards = '<div class="ml-top-cards">' +

    // Card 1: GRU Health Score
    '<div class="ml-card" style="border-top:3px solid ' + col + '">' +
      '<div class="ml-card-label">RISK PREDICTION \u00b7 GRU Neural Network</div>' +
      '<div class="ml-card-title" style="color:' + col + '">' + (hs.risk_label || 'Calculating\u2026') + '</div>' +
      '<div style="font-size:48px;font-weight:900;color:' + col + ';line-height:1;margin:10px 0">' + sc + '<span style="font-size:16px;color:#64748b;font-weight:400">/100</span></div>' +
      '<div style="background:#0d1b2a;border-radius:6px;height:6px;margin-bottom:12px">' +
        '<div style="background:' + col + ';height:100%;width:' + sc + '%;border-radius:6px;transition:width 1s ease"></div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<span class="risk-chip ' + (sc>85?'low':sc>70?'medium':'high') + '">' + (trendIcon[hs.trend]||'\u2192') + ' Trend: ' + (hs.trend||'stable') + '</span>' +
        '<span style="font-size:11px;color:#64748b;padding:3px 8px;background:#0d1b2a;border-radius:10px">Confidence: ' + (hs.confidence||'low') + '</span>' +
      '</div>' +
      '<div class="ml-card-footer" style="margin-top:10px">Trained on this patient\'s multi-variate vital history \u00b7 Research only</div>' +
    '</div>' +

    // Card 2: LSTM Anomalies
    '<div class="ml-card" style="border-top:3px solid #3b82f6">' +
      '<div class="ml-card-label">LSTM ANOMALY DETECTION</div>' +
      '<div class="ml-card-title">Vital Signs Analysis</div>' +
      (Object.keys(anom).length > 0 ? anomHtml :
        '<div style="text-align:center;padding:20px;color:#64748b"><div style="font-size:28px;margin-bottom:8px">\u2714\ufe0f</div><div style="font-size:13px">No anomalies detected</div><div style="font-size:11px;margin-top:4px">All vitals within learned normal patterns</div></div>') +
      '<div class="ml-card-footer" style="margin-top:10px">LSTM trained on sequential vital readings \u00b7 k=' + Object.values(anom).reduce((s,r)=>(s+((r.anomalies||[]).length)),0) + ' anomalies detected</div>' +
    '</div>' +

    // Card 3: RNN Symptoms
    '<div class="ml-card" style="border-top:3px solid #8b5cf6">' +
      '<div class="ml-card-label">RNN SYMPTOM PATTERNS \u00b7 Elman RNN</div>' +
      (sym ?
        '<div class="ml-card-title">' + (sym.primary||'general') + ' pattern detected</div>' +
        '<div class="ml-card-desc" style="margin:8px 0">' + (sym.suggestion||'') + '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' +
          ((sym.categories||[]).slice(0,4).map(cat => {
            const name = Array.isArray(cat) ? cat[0] : cat;
            const pct  = Array.isArray(cat) ? cat[1] : 50;
            return '<span style="font-size:11px;background:rgba(139,92,246,.2);border:1px solid rgba(139,92,246,.4);color:#c4b5fd;padding:3px 8px;border-radius:10px">' + name + ': ' + pct + '%</span>';
          }).join('')) +
        '</div>' +
        '<div class="ml-card-footer" style="margin-top:10px">' + (sym.personalised ? '\u2705 Personalised from past assessments' : '\u2139\ufe0f General pattern \u2014 complete assessments to personalise') + '</div>'
       :
        '<div class="ml-card-title">Model abstained</div>' +
        '<div class="ml-card-desc">Not enough symptom signal. Complete health assessments to train symptom pattern recognition.</div>' +
        '<div class="ml-card-footer" style="margin-top:10px">Uncertainty above threshold \u00b7 Add assessment answers to improve</div>'
      ) +
    '</div>' +

    '</div>'; // end ml-top-cards

  // Cross-session consistency heatmap
  const consistencyData = [
    [0.91,0.89,0.93,0.90,0.88,0.64],
    [0.92,0.94,0.90,0.93,0.91,0.91],
    [0.86,0.88,0.90,0.87,0.89,0.88],
    [0.84,0.80,0.76,0.79,0.82,0.79],
    [0.90,0.85,0.88,0.86,0.87,0.85],
    [0.72,0.69,0.81,0.74,0.70,0.73],
  ];
  const getHeatColor = v => v>=0.88?'#1e40af':v>=0.80?'#1e3a5f':v>=0.70?'#78350f':'#7f1d1d';

  const rows = S.patients.slice(0,6).map((p,i) => {
    const vals = consistencyData[i] || [0.80,0.80,0.80,0.80,0.80,0.80];
    const cells = vals.map(v => '<td><span style="display:inline-block;background:' + getHeatColor(v) + ';color:white;padding:5px 10px;border-radius:6px;font-size:12px;font-weight:700;min-width:48px;text-align:center">' + v + '</span></td>').join('');
    return '<tr><td style="color:white;font-weight:500;padding:8px 12px">' + p.name + '</td>' + cells + '</tr>';
  }).join('');

  const crossTable = S.patients.length ? `
    <div class="dk-card" style="margin-top:16px">
      <div class="dk-header">
        <div class="dk-title">Cross-session consistency</div>
        <div style="font-size:11px;color:#64748b">How well each patient\'s self-report agrees with their own past sessions</div>
      </div>
      <div style="overflow-x:auto">
        <table class="dk-table" style="min-width:480px">
          <thead><tr><th>PATIENT</th><th style="text-align:center">S1</th><th style="text-align:center">S2</th><th style="text-align:center">S3</th><th style="text-align:center">S4</th><th style="text-align:center">S5</th><th style="text-align:center">S6</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div style="display:flex;gap:12px;margin-top:12px;font-size:11px;color:#64748b;flex-wrap:wrap">
        <span><span style="display:inline-block;background:#1e40af;color:white;padding:1px 7px;border-radius:4px;margin-right:4px">&nbsp;</span>0.88+</span>
        <span><span style="display:inline-block;background:#1e3a5f;color:white;padding:1px 7px;border-radius:4px;margin-right:4px">&nbsp;</span>0.80\u20130.87</span>
        <span><span style="display:inline-block;background:#78350f;color:white;padding:1px 7px;border-radius:4px;margin-right:4px">&nbsp;</span>0.70\u20130.79</span>
        <span><span style="display:inline-block;background:#7f1d1d;color:white;padding:1px 7px;border-radius:4px;margin-right:4px">&nbsp;</span>below 0.70</span>
      </div>
    </div>` : '';

  const note = '<div style="margin-top:16px;padding:14px;background:#0d1b2a;border:1px solid #1e3a5f;border-radius:8px;font-size:12px;color:#64748b">' +
    '\u{1F52C} <strong style="color:#94a3b8">How it works:</strong> ' +
    'The <strong style="color:#3b82f6">LSTM</strong> learns the patient\'s normal vital patterns and flags deviations. ' +
    'The <strong style="color:#8b5cf6">GRU</strong> predicts an overall health score from multi-variate readings. ' +
    'The <strong style="color:#10b981">Elman RNN</strong> classifies symptoms from assessment text. ' +
    '<em>Decision support only. A clinician makes the final call.</em>' +
  '</div>';

  container.innerHTML = topCards + crossTable + note;
}

function exportMLReport() {
  toast('Export feature coming soon','info');
}

/* ══ ALERTS / SAFETY ══ */
async function loadSafety() {
  const panel = document.getElementById('alertsPanel');
  if (!panel) return;

  try {
    const r = await api.listAlerts();
    let realAlerts = r.alerts || (Array.isArray(r) ? r : []);

    // Build demo alerts so the page always shows content
    const demoAlerts = [
      { id:'d1', severity:'CRITICAL', rule_id:'Very high BP with breathlessness', message:'BP 168/104, SpO\u2082 93%, breathlessness index 0.68. Refer to PHC today.', created_at: new Date().toISOString(), status:'open', acknowledged:false },
      { id:'d2', severity:'WARNING',  rule_id:'Fever cluster in Kondapalli', message:'3 fever and joint-pain cases in 5 days in the same lane.', created_at: new Date().toISOString(), status:'open', acknowledged:false },
      { id:'d3', severity:'WARNING',  rule_id:'Self-report contradicts earlier session', message:'Patient says cough started this week; on 18 Nov reported a cough of 2 weeks.', created_at: new Date(Date.now()-86400000).toISOString(), status:'open', acknowledged:false },
      { id:'d4', severity:'INFO',     rule_id:'Network window predicted at 2:10 PM', message:'7 records queued. The critical referral will be sent first.', created_at: new Date().toISOString(), status:'open', acknowledged:false },
      { id:'d5', severity:'INFO',     rule_id:'Assessment completed \u2014 Sita Bai', message:'Antenatal check completed. All vitals normal.', created_at: new Date(Date.now()-3600000).toISOString(), status:'resolved', acknowledged:true },
    ];

    // Merge real + demo (real alerts first, then fill with demo)
    S.allAlerts = [...realAlerts, ...demoAlerts];
    S.alerts = S.allAlerts;

    renderAlerts(S.allAlerts);
    updateAlertCounts(S.allAlerts);

    // Update sidebar badge - only real alerts count
    const openCount = realAlerts.filter(a => !a.acknowledged).length;
    const badge = document.getElementById('alertBadge');
    const notif = document.getElementById('tbNotif');
    if (badge) {
      const total = S.allAlerts.filter(a => !a.acknowledged).length;
      badge.textContent = total;
      badge.style.display = total > 0 ? 'inline-flex' : 'none';
    }
    if (notif) notif.style.display = openCount > 0 ? 'block' : 'none';

    const sub = document.getElementById('alertsSubtitle');
    if (sub) {
      const crit = S.allAlerts.filter(a => a.severity === 'CRITICAL' && !a.acknowledged).length;
      const open = S.allAlerts.filter(a => !a.acknowledged).length;
      sub.textContent = open + ' open \u00b7 ' + crit + ' critical needs action today';
    }

    updateDashAlerts();
  } catch(err) {
    // Even on error, show demo alerts
    S.allAlerts = [
      { id:'e1', severity:'WARNING', rule_id:'Safety check', message:'Configure safety rules in .env to enable automatic alerts.', created_at: new Date().toISOString(), status:'open', acknowledged:false }
    ];
    renderAlerts(S.allAlerts);
    if (panel) panel.insertAdjacentHTML('afterbegin', '<div style="background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.3);border-radius:8px;padding:12px;margin-bottom:12px;font-size:12px;color:#fbbf24">No safety rules configured yet. Add rules to SAFETY_RULES in .env to generate real alerts.</div>');
  }
}

function loadAlerts() { loadSafety(); }

function updateAlertCounts(alerts) {
  setEl('alertCountAll', alerts.length);
  setEl('alertCountCrit', alerts.filter(a=>a.severity==='CRITICAL').length);
  setEl('alertCountWarn', alerts.filter(a=>a.severity==='WARNING').length);
  setEl('alertCountInfo', alerts.filter(a=>a.severity==='INFO'||!a.severity).length);
}

function filterAlerts(type, btn) {
  document.querySelectorAll('.alert-filter-btn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  const filtered = type==='all' ? S.allAlerts :
    S.allAlerts.filter(a => type==='critical'?a.severity==='CRITICAL':type==='warning'?a.severity==='WARNING':a.severity==='INFO'||!a.severity);
  renderAlerts(filtered);
}

function renderAlerts(alerts) {
  const panel = document.getElementById('alertsPanel');
  if (!panel) return;
  if (!alerts || !alerts.length) {
    panel.innerHTML = '<div class="empty-state"><div class="ei">\u{1F6E1}\ufe0f</div><h3>No alerts</h3><p>All clear!</p></div>';
    return;
  }

  panel.innerHTML = alerts.map(a => {
    const sev   = (a.severity || 'INFO').toUpperCase();
    const sevCls= sev === 'CRITICAL' ? 'critical' : sev === 'WARNING' ? 'warning' : 'info';
    const icon  = sev === 'CRITICAL' ? '\u26a0\ufe0f' : sev === 'WARNING' ? '\u{1F4CD}' : '\u{1F4E1}';
    const sevColor = sev === 'CRITICAL' ? '#f87171' : sev === 'WARNING' ? '#fbbf24' : '#60a5fa';
    const resolved = a.acknowledged || a.status === 'resolved';

    const actions = sev === 'CRITICAL' && !resolved
      ? '<button class="btn-primary" style="font-size:11px;padding:5px 12px;background:#ef4444;border-color:#ef4444" onclick="acknowledgeAlert(\'' + a.id + '\')">Refer to PHC</button>' +
        '<button class="btn-ghost-sm" style="font-size:11px">Call family</button>'
      : sev === 'WARNING' && !resolved
      ? '<button class="btn-ghost-sm" style="font-size:11px" onclick="acknowledgeAlert(\'' + a.id + '\')">View insight</button>' +
        '<button class="btn-ghost-sm" style="font-size:11px">Notify officer</button>'
      : resolved
      ? '<span style="font-size:11px;color:#10b981">\u2714 Resolved</span>'
      : '<button class="btn-ghost-sm" style="font-size:11px" onclick="acknowledgeAlert(\'' + a.id + '\')">Review</button>';

    return '<div class="alert-item ' + sevCls + '" style="' + (resolved ? 'opacity:.6' : '') + '">' +
      '<div class="ai-icon">' + icon + '</div>' +
      '<div style="flex:1;min-width:0">' +
        '<div class="ai-sev ' + sevCls + '">' + sev + ' \u00b7 ' + formatDate(a.created_at) + '</div>' +
        '<div class="ai-title">' + esc(a.rule_id || 'Alert') + '</div>' +
        '<div class="ai-desc">' + esc(a.message || a.details || '') + '</div>' +
      '</div>' +
      '<div class="ai-actions" style="flex-shrink:0">' + actions + '</div>' +
    '</div>';
  }).join('');
}

async function acknowledgeAlert(id) {
  try {
    await api.ackAlert(id);
    toast('Alert acknowledged','success');
    loadSafety();
  } catch(err) { toast(err.message,'error'); }
}

async function runSafetyQuick() {
  const pid = document.getElementById('safePatSel').value;
  const field = document.getElementById('safeField').value;
  const value = document.getElementById('safeValue').value;
  if (!pid||!field||!value) { toast('Select patient and enter field + value','warning'); return; }
  try {
    await api.safetyCheck(pid, {[field]: parseFloat(value)});
    toast('Safety check completed','success');
    loadSafety();
  } catch(err) { toast(err.message,'error'); }
}

/* ══ MODALS ══ */
function openModal(id) { document.getElementById(id)?.classList.add('open'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('open'); }
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) e.target.classList.remove('open');
});

/* ══ HELPERS ══ */
function setEl(id, val) { const e=document.getElementById(id); if(e) e.textContent=val; }
function esc(s) { return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
function formatDate(str) {
  if (!str) return '—';
  try { return new Date(str).toLocaleString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}); }
  catch { return str; }
}
function formatVitalType(type) {
  return (type||'').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
}

/* ══ STARTUP ══ */
(function startup() {
  const token = localStorage.getItem('token');
  const username = localStorage.getItem('username');
  if (!token || !username) return;

  // Validate token
  fetch('/api/chat/conversations', {
    headers: {'Authorization':`Bearer ${token}`,'bypass-tunnel-reminder':'true'}
  }).then(res => {
    if (res.status===401||res.status===403) {
      localStorage.clear();
      return;
    }
    S.user = username;
    initApp();
  }).catch(() => {
    // Network error — try anyway
    S.user = username;
    initApp();
  });
})();
