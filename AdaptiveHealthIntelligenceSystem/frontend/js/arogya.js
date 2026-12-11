/* ══════════════════════════════════════════════
   Amaha — Novel Health Intelligence System
   Main Application Logic
══════════════════════════════════════════════ */

// ── STATE ──
const S = {
  user: null, patients: [], currentPid: null, alerts: [],
  chatHistory: [], activeChatId: null, chats: {},
  wearableInterval: null, wearableReadings: [],
  selectedSymptoms: [],
};

// ── UNIT MAP ──
const UNIT_MAP = {
  heart_rate:'bpm', temperature:'°C', blood_pressure_systolic:'mmHg',
  blood_pressure_diastolic:'mmHg', oxygen_saturation:'%',
  weight:'kg', glucose:'mg/dL', respiratory_rate:'br/min',
  steps:'steps', sleep_hours:'hrs'
};

const VITAL_ICONS = {
  heart_rate:'❤️', temperature:'🌡️', blood_pressure_systolic:'🩸',
  blood_pressure_diastolic:'🩸', oxygen_saturation:'💨',
  weight:'⚖️', glucose:'🍬', respiratory_rate:'🫁',
  steps:'👟', sleep_hours:'😴', default:'📊'
};

// ══════════════ TOAST ══════════════
function toast(msg, type='info') {
  const icons = {success:'✅', error:'❌', warning:'⚠️', info:'ℹ️'};
  const c = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span class="toast-icon">${icons[type]}</span><span class="toast-msg">${msg}</span><button class="toast-x" onclick="this.parentElement.remove()">×</button>`;
  c.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

// ══════════════ AUTH ══════════════
function switchTab(tab) {
  document.querySelectorAll('.atab').forEach(t => t.classList.remove('active'));
  document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
  document.getElementById('loginForm').style.display   = tab==='login'    ? 'block':'none';
  document.getElementById('registerForm').style.display = tab==='register' ? 'block':'none';
}

async function doLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Signing in…';
  try {
    const r = await api.login(document.getElementById('loginUser').value, document.getElementById('loginPass').value);
    localStorage.setItem('token', r.access_token);
    localStorage.setItem('username', document.getElementById('loginUser').value);
    S.user = document.getElementById('loginUser').value;
    initApp();
  } catch(err) { toast(err.message, 'error'); }
  finally { btn.disabled=false; btn.innerHTML='Sign In →'; }
}

async function doRegister(e) {
  e.preventDefault();
  const p = document.getElementById('regPass').value;
  if (p !== document.getElementById('regPass2').value) { toast('Passwords do not match','error'); return; }
  const btn = document.getElementById('regBtn');
  btn.disabled=true; btn.innerHTML='<span class="spinner"></span> Creating…';
  try {
    await api.register(document.getElementById('regUser').value, p);
    toast('Account created! Sign in now.','success');
    switchTab('login');
    document.getElementById('loginUser').value = document.getElementById('regUser').value;
  } catch(err) { toast(err.message,'error'); }
  finally { btn.disabled=false; btn.innerHTML='Create Account →'; }
}

function logout() {
  localStorage.clear();
  document.getElementById('authPage').style.display='flex';
  document.getElementById('appLayout').style.display='none';
  toast('Signed out','info');
}

// ══════════════ INIT ══════════════
function initApp() {
  document.getElementById('authPage').style.display='none';
  document.getElementById('appLayout').style.display='flex';
  document.getElementById('sbUser').textContent   = S.user || 'User';
  document.getElementById('sbAvatar').textContent = (S.user||'U')[0].toUpperCase();
  goTo('dashboard');
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ══════════════ NAVIGATION ══════════════
const PAGE_META = {
  dashboard:   ['Dashboard','Your health overview'],
  chat:        ['AI Assistant','Ask Amaha anything about your health'],
  patients:    ['Patients','Manage patient records'],
  vitals:      ['Vitals','Record and track health measurements'],
  symptoms:    ['Symptom Checker','Describe symptoms for AI analysis'],
  assessments: ['Assessments','Health assessments and questionnaires'],
  monitoring:  ['Monitoring','Trends, baselines and insights'],
  timeline:    ['Health Timeline','Complete chronological health history'],
  wearable:    ['Wearable Devices','Connect and sync smartwatch data'],
  safety:      ['Safety & Alerts','Safety screening and notifications'],
};

function goTo(page) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.ni').forEach(n=>n.classList.remove('active'));
  const pg = document.getElementById(`page-${page}`);
  if (pg) pg.classList.add('active');
  const nav = document.querySelector(`[data-page="${page}"]`);
  if (nav) nav.classList.add('active');
  const [title, sub] = PAGE_META[page]||[page,''];
  document.getElementById('pageTitle').textContent    = title;
  document.getElementById('pageSubtitle').textContent = sub;
  if (page==='dashboard')   loadDashboard();
  if (page==='patients')    loadPatients();
  if (page==='vitals')      initVitals();
  if (page==='symptoms')    initSymptoms();
  if (page==='assessments') initAssessments();
  if (page==='monitoring')  initMonitoring();
  if (page==='timeline')    initTimeline();
  if (page==='safety')      loadSafety();
  if (page==='wearable')    renderWearablePage();
  document.getElementById('sidebar').classList.remove('open');
}

// ══════════════ DASHBOARD ══════════════
async function loadDashboard() {
  try {
    const [pats, alerts] = await Promise.all([api.listPatients(), api.listAlerts()]);
    S.patients = pats.items; S.alerts = alerts;
    document.getElementById('s-patients').textContent = pats.total;
    document.getElementById('s-active').textContent   = pats.items.filter(p=>p.is_active).length;
    document.getElementById('s-alerts').textContent   = alerts.filter(a=>!a.acknowledged).length;

    const unack = alerts.filter(a=>!a.acknowledged).length;
    const ab = document.getElementById('alertBadge');
    if (unack>0) { ab.textContent=unack; ab.style.display='inline'; document.getElementById('tbNotif').style.display='inline'; }
    else { ab.style.display='none'; document.getElementById('tbNotif').style.display='none'; }

    // Count total observations
    let totalObs = 0;
    for (const p of pats.items.slice(0,3)) {
      try { const obs = await api.getObservations(p.id); totalObs += obs.length; } catch{}
    }
    document.getElementById('s-obs').textContent = totalObs+'+';;

    renderDashPatients(pats.items.slice(0,4));
    renderDashAlerts(alerts.slice(0,3));
    renderDashVitals(pats.items[0]);
    renderDashWearable();
  } catch(err) { toast('Dashboard load failed: '+err.message,'error'); }
}

function renderDashPatients(patients) {
  const el = document.getElementById('dash-patients');
  if (!patients.length) { el.innerHTML = '<div class="empty-state"><div class="ei">👥</div><h3>No patients yet</h3></div>'; return; }
  el.innerHTML = `<div class="table-wrap"><table>
    <thead><tr><th>Name</th><th>Age</th><th>Status</th><th></th></tr></thead>
    <tbody>${patients.map(p=>`<tr>
      <td><div style="display:flex;align-items:center;gap:8px">
        <div style="width:30px;height:30px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#06b6d4);display:flex;align-items:center;justify-content:center;color:white;font-weight:700;font-size:12px">${p.name[0].toUpperCase()}</div>
        <span style="font-weight:600">${p.name}</span></div></td>
      <td>${p.age||'—'}</td>
      <td><span class="badge ${p.is_active?'badge-green':'badge-gray'}">${p.is_active?'● Active':'○ Off'}</span></td>
      <td><button class="btn-outline btn-sm" onclick="viewPatientVitals('${p.id}','${p.name}')">View</button></td>
    </tr>`).join('')}
    </tbody></table></div>`;
}

function renderDashAlerts(alerts) {
  const el = document.getElementById('dash-alerts');
  if (!alerts.length) { el.innerHTML='<div class="empty-state"><div class="ei">🛡️</div><h3>All clear</h3><p>No safety alerts</p></div>'; return; }
  el.innerHTML = alerts.map(a=>`
    <div class="alert-card ${a.severity==='CRITICAL'?'alert-card-crit':a.severity==='WARNING'?'alert-card-warn':'alert-card-info'}" style="margin-bottom:8px">
      <div class="ac-row">
        <span class="ac-icon">${a.severity==='CRITICAL'?'🚨':'⚠️'}</span>
        <div style="flex:1"><div class="ac-msg">${a.message}</div><div class="ac-time">${new Date(a.created_at).toLocaleString()}</div></div>
        <span class="badge ${a.acknowledged?'badge-gray':'badge-orange'}">${a.acknowledged?'Done':'Open'}</span>
      </div>
    </div>`).join('');
}

async function renderDashVitals(patient) {
  const el = document.getElementById('dash-vitals');
  if (!patient) { el.innerHTML='<div class="empty-state"><div class="ei">❤️</div><h3>No patient selected</h3></div>'; return; }
  try {
    const obs = await api.getObservations(patient.id);
    if (!obs.length) { el.innerHTML='<div class="empty-state"><div class="ei">❤️</div><h3>No vitals recorded</h3></div>'; return; }
    const latest = {};
    obs.forEach(o=>{ if(o.value!==null && !latest[o.observation_type]) latest[o.observation_type]=o; });
    el.innerHTML = `<p style="font-size:12px;color:var(--text3);padding:8px 12px 0">Latest for <strong style="color:var(--text)">${patient.name}</strong></p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:8px;padding:12px">
        ${Object.values(latest).slice(0,6).map(o=>`
          <div style="text-align:center;padding:10px;background:var(--bg);border-radius:8px">
            <div style="font-size:20px">${VITAL_ICONS[o.observation_type]||'📊'}</div>
            <div style="font-size:16px;font-weight:800;margin-top:4px">${o.value}</div>
            <div style="font-size:10px;color:var(--text3)">${o.unit||''}</div>
          </div>`).join('')}
      </div>`;
  } catch {}
}

function renderDashWearable() {
  const el = document.getElementById('dash-wearable');
  el.innerHTML = `
    <div class="card-body" style="padding:16px">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
        <span style="font-size:28px;filter:drop-shadow(0 0 8px rgba(6,182,212,0.5))">⌚</span>
        <div><div style="font-weight:600">No device connected</div><div style="font-size:12px;color:var(--text3)">Integration files ready in <code>wearable/</code></div></div>
      </div>
      <button class="btn-outline btn-sm" onclick="goTo('wearable')">Configure Device →</button>
    </div>`;
}

function viewPatientVitals(id, name) {
  S.currentPid = id;
  const p = S.patients.find(x=>x.id===id);
  if (p) showSidebarPatient(p);
  goTo('vitals');
  document.getElementById('vitPatSel').value = id;
  loadVitals(id);
}

function showSidebarPatient(p) {
  document.getElementById('sbPatientCard').style.display='flex';
  document.getElementById('sbpAvatar').textContent = p.name[0].toUpperCase();
  document.getElementById('sbpName').textContent   = p.name;
  document.getElementById('sbpInfo').textContent   = [p.age, p.sex].filter(Boolean).join(' · ');
}

// ══════════════ AI CHAT ══════════════
let chatConversationId = Date.now();

function newChat() {
  chatConversationId = Date.now();
  const msgs = document.getElementById('chatMessages');
  msgs.innerHTML = `
    <div class="msg-row msg-ai">
      <div class="msg-avatar">🤖</div>
      <div class="msg-bubble msg-bubble-ai">
        <p>👋 New conversation started! Ask me anything about health and wellness.</p>
        <div class="chat-chips">
          <button onclick="sendQuick('What are symptoms of high blood pressure?')">🩸 Blood Pressure</button>
          <button onclick="sendQuick('How can I improve my sleep quality?')">😴 Sleep Tips</button>
          <button onclick="sendQuick('What foods are good for heart health?')">🥗 Nutrition</button>
          <button onclick="sendQuick('I have a headache and fever, what should I do?')">🤒 Symptoms</button>
        </div>
        <div class="msg-time">Just now</div>
      </div>
    </div>`;
  updateChatHistory('New conversation', chatConversationId);
}

function updateChatHistory(preview, id) {
  const ch = document.getElementById('chatHistory');
  const existing = ch.querySelector(`[data-cid="${id}"]`);
  if (existing) { existing.textContent = preview.substring(0,40)+'…'; return; }
  const el = document.createElement('div');
  el.className = 'chat-hist-item active';
  el.dataset.cid = id;
  el.textContent = preview.substring(0,40)+'…';
  el.onclick = () => {};
  ch.querySelectorAll('.chat-hist-item').forEach(x=>x.classList.remove('active'));
  ch.prepend(el);
}

function sendQuick(text) { document.getElementById('chatInput').value=text; sendMessage(); }

function chatKeyDown(e) {
  if (e.key==='Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
}

function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

async function sendMessage() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = ''; input.style.height='auto';

  appendMessage('user', text);
  updateChatHistory(text, chatConversationId);
  document.getElementById('chatSendBtn').disabled = true;

  // Typing indicator
  const typingId = 'typing-'+Date.now();
  appendTyping(typingId);

  try {
    // Build context from patient data if available
    let context = '';
    if (S.currentPid) {
      const p = S.patients.find(x=>x.id===S.currentPid);
      if (p) context = `Current patient context: ${p.name}, age ${p.age||'unknown'}, ${p.sex||'unknown sex'}, location: ${p.location||'unknown'}. `;
    }
    const response = await generateAIResponseML(text, context);
    removeTyping(typingId);
    appendAIMessage(response);
  } catch(err) {
    removeTyping(typingId);
    appendAIMessage({ text: 'I encountered an issue. Please try again.', confidence: 0, sources: [], uncertainty: 'Connection error' });
  } finally {
    document.getElementById('chatSendBtn').disabled = false;
  }
}

function appendMessage(role, text) {
  const msgs = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = `msg-row msg-${role}`;
  div.innerHTML = `
    <div class="msg-avatar">${role==='user' ? (S.user||'U')[0].toUpperCase() : '🤖'}</div>
    <div class="msg-bubble msg-bubble-${role}">
      <p>${text}</p>
      <div class="msg-time">${new Date().toLocaleTimeString()}</div>
    </div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function setChatLang(lang) {
  CURRENT_LANG = lang;
  const L = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const chatStatus = document.getElementById('chatStatus');
  if (chatStatus) chatStatus.textContent = '● Online — Responding in ' + L.langName;
  toast('Language: ' + L.langName, 'success');
}

function appendAIMessage(resp) {
  const msgs = document.getElementById('chatMessages');
  const confClass = resp.confidence >= 70 ? 'conf-high' : resp.confidence >= 40 ? 'conf-med' : 'conf-low';
  const confLabel = resp.confidence >= 70 ? 'High confidence' : resp.confidence >= 40 ? 'Moderate confidence' : 'Low confidence — consult a professional';

  // Risk output — multilingual if available
  const riskHTML = resp.riskText ? `<div style="margin-top:10px;padding:10px 12px;border-radius:8px;background:var(--card2);border:1px solid var(--border);font-size:12px">${resp.riskText}</div>` : '';

  const sourcesHTML = resp.sources && resp.sources.length ? `
    <div class="sources">
      <div class="sources-title">📚 Sources / Related topics</div>
      ${resp.sources.map(s=>`<span class="source-chip">${s}</span>`).join('')}
    </div>` : '';
  const uncertaintyHTML = resp.uncertainty ? `
    <div class="uncertainty-block">
      <div class="ub-title">⚠️ Uncertainty Note</div>
      <div class="ub-text">${resp.uncertainty}</div>
    </div>` : '';

  const div = document.createElement('div');
  div.className = 'msg-row msg-ai';
  div.innerHTML = `
    <div class="msg-avatar">🤖</div>
    <div class="msg-bubble msg-bubble-ai">
      <p>${resp.text}</p>
      ${riskHTML}
      <div class="confidence-bar">
        <div class="conf-label"><span>AI Confidence</span><span>${resp.confidence}%</span></div>
        <div class="conf-track"><div class="conf-fill ${confClass}" style="width:${resp.confidence}%"></div></div>
        <div class="conf-note">${confLabel}</div>
      </div>
      ${sourcesHTML}${uncertaintyHTML}
      <div class="msg-time">${new Date().toLocaleTimeString()}</div>
    </div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function appendTyping(id) {
  const msgs = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = 'msg-row msg-ai'; div.id = id;
  div.innerHTML = `<div class="msg-avatar">🤖</div><div class="msg-bubble msg-bubble-ai"><div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div></div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function removeTyping(id) { document.getElementById(id)?.remove(); }

function clearChat() { newChat(); toast('Chat cleared','info'); }

// ── Novel: AI Response Engine with Confidence + Sources ──
async function generateAIResponse(query, context) {
  const q = query.toLowerCase();

  // Knowledge base — structured responses with metadata
  const kb = [
    {
      triggers: ['blood pressure','bp','hypertension','systolic','diastolic'],
      text: `Blood pressure is measured as systolic (top) over diastolic (bottom) in mmHg.<br><br>
        <strong>Ranges:</strong><br>
        • Normal: &lt;120/80 mmHg ✅<br>
        • Elevated: 120-129/&lt;80 mmHg ⚠️<br>
        • High Stage 1: 130-139/80-89 mmHg 🔴<br>
        • High Stage 2: ≥140/90 mmHg 🚨<br><br>
        To manage: reduce sodium, exercise regularly, limit alcohol, manage stress, and take prescribed medication. ${context ? '<br><br><em>'+context+'Vitals recorded in this system are for research tracking only.</em>' : ''}`,
      confidence: 88, sources: ['WHO Hypertension Guidelines','AHA 2023','Mayo Clinic'],
      uncertainty: 'Ranges are population-based. Your normal may differ. Blood pressure varies throughout the day.'
    },
    {
      triggers: ['sleep','insomnia','rest','tired','fatigue'],
      text: `Improving sleep quality involves several evidence-based strategies:<br><br>
        • <strong>Consistent schedule:</strong> Sleep and wake at the same time daily<br>
        • <strong>Dark, cool room:</strong> 65-68°F (18-20°C) is optimal<br>
        • <strong>Screen-free 1 hour before bed:</strong> Blue light suppresses melatonin<br>
        • <strong>Avoid caffeine</strong> after 2pm<br>
        • <strong>Exercise regularly</strong> but not close to bedtime<br>
        • <strong>Relaxation techniques:</strong> Deep breathing, progressive muscle relaxation<br><br>
        Adults need 7-9 hours. Consistent poor sleep is linked to cardiovascular risk.`,
      confidence: 82, sources: ['Sleep Foundation','NIH Sleep Research','Cochrane Review 2022'],
      uncertainty: 'Sleep needs vary by individual. Persistent insomnia should be evaluated by a clinician.'
    },
    {
      triggers: ['heart','cardiac','chest pain','palpitation','heart rate'],
      text: `Heart health tips that are well-supported by evidence:<br><br>
        • <strong>Diet:</strong> Mediterranean or DASH diet reduces cardiovascular risk<br>
        • <strong>Exercise:</strong> 150 min/week moderate or 75 min/week vigorous aerobic activity<br>
        • <strong>Normal resting HR:</strong> 60-100 bpm (athletes may be 40-60)<br>
        • <strong>Avoid smoking</strong> — largest modifiable cardiac risk factor<br><br>
        ⚠️ <strong>Seek emergency care immediately</strong> for: chest pain, left arm pain, sudden shortness of breath, or irregular heartbeat.`,
      confidence: 85, sources: ['ACC/AHA Guidelines','Lancet Cardiology 2023','WHO CVD Prevention'],
      uncertainty: 'This is general wellness information. Any chest symptoms require immediate professional evaluation.'
    },
    {
      triggers: ['nutrition','food','diet','eat','vitamin','mineral','nutrient'],
      text: `Key principles of a balanced diet for general wellness:<br><br>
        • <strong>Fruits & vegetables:</strong> 5+ portions daily<br>
        • <strong>Whole grains</strong> over refined carbs<br>
        • <strong>Lean protein:</strong> Fish, legumes, poultry<br>
        • <strong>Healthy fats:</strong> Olive oil, nuts, avocado<br>
        • <strong>Limit:</strong> Ultra-processed foods, added sugars, trans fats, excess sodium<br>
        • <strong>Hydration:</strong> ~2-3 litres water daily depending on activity and climate<br><br>
        In rural communities, locally grown diverse foods often provide excellent micronutrient profiles.`,
      confidence: 79, sources: ['WHO Nutrition Guidelines','Harvard TH Chan School of Public Health','EFSA'],
      uncertainty: 'Nutritional needs vary by age, activity, medical conditions and local food availability.'
    },
    {
      triggers: ['fever','temperature','hot','chills'],
      text: `Fever information:<br><br>
        • <strong>Normal body temp:</strong> 36.1–37.2°C (97–99°F)<br>
        • <strong>Low-grade fever:</strong> 37.3–38.0°C<br>
        • <strong>Fever:</strong> ≥38.0°C (100.4°F)<br>
        • <strong>High fever:</strong> ≥39.4°C — requires monitoring<br><br>
        <strong>When to seek care urgently:</strong><br>
        • Fever ≥40°C (104°F)<br>
        • Fever with stiff neck, rash, confusion<br>
        • Lasts more than 3 days in adults<br>
        • Any fever in infants &lt;3 months<br><br>
        Stay hydrated. Paracetamol/ibuprofen can help manage discomfort.`,
      confidence: 86, sources: ['WHO Clinical Guidelines','NHS UK','Pediatric Fever Guidelines'],
      uncertainty: 'Fever is a symptom, not a diagnosis. The underlying cause requires clinical evaluation.'
    },
    {
      triggers: ['headache','migraine','head pain'],
      text: `Headache types and general management:<br><br>
        • <strong>Tension headache</strong> (most common): pressure around forehead, respond to hydration, rest, OTC analgesics<br>
        • <strong>Migraine:</strong> Throbbing, often one-sided, with nausea/light sensitivity<br>
        • <strong>Cluster headaches:</strong> Severe, around one eye, in clusters<br><br>
        <strong>Seek immediate care for:</strong><br>
        • "Thunderclap" headache (sudden worst of life)<br>
        • Headache with fever, stiff neck, rash (possible meningitis)<br>
        • Headache with vision changes, weakness, or speech difficulty (possible stroke)`,
      confidence: 80, sources: ['International Headache Society','NICE Guidelines','WHO Neurology'],
      uncertainty: 'Persistent or unusual headaches require clinical evaluation to rule out serious causes.'
    },
    {
      triggers: ['diabetes','glucose','sugar','insulin'],
      text: `Blood glucose reference ranges:<br><br>
        • <strong>Fasting normal:</strong> 70–99 mg/dL (3.9–5.5 mmol/L)<br>
        • <strong>Prediabetes:</strong> 100–125 mg/dL<br>
        • <strong>Diabetes:</strong> ≥126 mg/dL on two tests<br>
        • <strong>Post-meal (&lt;2h):</strong> &lt;140 mg/dL normal<br><br>
        Management includes: diet control (low glycaemic index foods), regular exercise, weight management, medication as prescribed, and regular monitoring.`,
      confidence: 84, sources: ['ADA Standards of Care 2024','WHO Diabetes Guidelines','IDF Atlas'],
      uncertainty: 'Only a clinician can diagnose diabetes. These are reference ranges for education only.'
    },
    {
      triggers: ['bmi','weight','obesity','overweight'],
      text: `BMI (Body Mass Index) reference ranges:<br><br>
        • <strong>Underweight:</strong> &lt;18.5<br>
        • <strong>Normal weight:</strong> 18.5–24.9 ✅<br>
        • <strong>Overweight:</strong> 25.0–29.9 ⚠️<br>
        • <strong>Obese Class I:</strong> 30.0–34.9<br>
        • <strong>Obese Class II:</strong> 35.0–39.9<br>
        • <strong>Obese Class III:</strong> ≥40<br><br>
        BMI = weight(kg) ÷ height(m)². Note: BMI doesn't distinguish muscle from fat and varies by ethnicity.`,
      confidence: 78, sources: ['WHO BMI Classification','CDC','NICE Weight Management'],
      uncertainty: 'BMI is a population screening tool. It doesn\'t assess individual body composition or health.'
    },
    {
      triggers: ['water','hydration','drink','dehydration'],
      text: `Hydration guidance:<br><br>
        • <strong>General recommendation:</strong> ~2.0–2.5L water/day for adults<br>
        • Increases with: hot climate, physical activity, illness (fever/diarrhoea), breastfeeding<br>
        • <strong>Signs of dehydration:</strong> Dark yellow urine, dry mouth, dizziness, reduced urination<br>
        • <strong>Signs of good hydration:</strong> Pale yellow or clear urine<br><br>
        In rural/hot climates, needs can be significantly higher. Oral rehydration salts (ORS) are critical for dehydration from illness.`,
      confidence: 83, sources: ['EFSA Dietary Reference Values','WHO ORS Guidelines','NHS'],
      uncertainty: 'Individual fluid needs vary widely. Kidney and heart conditions may require specific guidance.'
    },
    {
      triggers: ['spo2','oxygen','saturation','breathing','respiratory'],
      text: `Oxygen saturation (SpO₂) normal ranges:<br><br>
        • <strong>Normal:</strong> 95–100% ✅<br>
        • <strong>Mild concern:</strong> 91–94% — monitor closely<br>
        • <strong>Low:</strong> ≤90% — seek medical attention<br>
        • <strong>Critical:</strong> &lt;88% — emergency care<br><br>
        Low SpO₂ can indicate respiratory infection, pneumonia, COPD, or altitude sickness. Pulse oximeters can be inaccurate with cold hands, nail polish, or dark skin tones.`,
      confidence: 87, sources: ['WHO Pulse Oximetry Training','BMJ 2020','NHS SpO₂ Guidelines'],
      uncertainty: 'Pulse oximeter readings can be affected by device quality, skin tone, and peripheral circulation.'
    },
  ];

  // Find best match
  let best = null, bestScore = 0;
  for (const item of kb) {
    const score = item.triggers.reduce((acc, t) => acc + (q.includes(t) ? 1 : 0), 0);
    if (score > bestScore) { bestScore = score; best = item; }
  }

  if (best && bestScore > 0) {
    return { text: best.text, confidence: best.confidence, sources: best.sources, uncertainty: best.uncertainty };
  }

  // General fallback with low confidence
  const fallbackText = translateResponse('fallback', query);
  return {
    text: fallbackText,
    confidence: 35,
    sources: ['WHO General Health Guidelines'],
    uncertainty: getUncertainty()
  };
}

// ══════════════ MULTILINGUAL SYSTEM ══════════════
// Current language — changed by dropdown
let CURRENT_LANG = 'en';

// All translations stored as plain strings — no nested template literals
const TRANSLATIONS = {
  en: {
    fallback: 'I understand you\'re asking about this health topic. Here are general wellness principles:<br><br>• Regular health check-ups catch problems early<br>• Maintain a balanced diet with whole foods<br>• Exercise at least 150 minutes per week<br>• Get 7–9 hours of sleep per night<br>• Manage stress through relaxation techniques<br><br>For specific concerns, please consult a qualified healthcare professional.',
    uncertainty: 'This is general wellness information only. Not a diagnosis. Always consult a qualified healthcare professional.',
    riskMonitor: '🟢 <strong>Monitor — Normal</strong><br>Continue routine monitoring. No immediate action required.',
    riskRecheck: '🟡 <strong>Recheck — Warning</strong><br>Recheck after 24-48 hours. If symptoms worsen, visit your nearest health facility.',
    riskRefer:   '🔴 <strong>Refer — Seek Professional Care</strong><br>This requires professional evaluation. Visit your nearest health worker or clinic.',
    welcome: 'Hello! I\'m <strong>Amaha</strong>, your adaptive health intelligence assistant.<br><br>I respond in your selected language. Choose from the dropdown above.',
    langName: 'English'
  },
  hi: {
    fallback: 'मैं समझता हूं कि आप इस स्वास्थ्य विषय के बारे में पूछ रहे हैं। यहां सामान्य स्वास्थ्य सिद्धांत हैं:<br><br>• नियमित स्वास्थ्य जांच से समस्याएं जल्दी पकड़ी जाती हैं<br>• संतुलित आहार बनाए रखें<br>• प्रति सप्ताह कम से कम 150 मिनट व्यायाम करें<br>• रात में 7-9 घंटे की नींद लें<br>• विश्राम तकनीकों के माध्यम से तनाव प्रबंधित करें<br><br>विशिष्ट चिकित्सा चिंताओं के लिए, कृपया एक योग्य स्वास्थ्य पेशेवर से परामर्श करें।',
    uncertainty: 'यह केवल सामान्य स्वास्थ्य जानकारी है। यह निदान नहीं है। हमेशा एक योग्य स्वास्थ्य पेशेवर से परामर्श करें।',
    riskMonitor: '🟢 <strong>निगरानी — सामान्य</strong><br>नियमित निगरानी जारी रखें। कोई तत्काल कार्रवाई की आवश्यकता नहीं।',
    riskRecheck: '🟡 <strong>पुनः जांच — चेतावनी</strong><br>24-48 घंटे बाद फिर से जांचें। यदि लक्षण बिगड़ें, तो अपने नजदीकी स्वास्थ्य सुविधा में जाएं।',
    riskRefer:   '🔴 <strong>रेफर — पेशेवर देखभाल लें</strong><br>इसके लिए पेशेवर मूल्यांकन आवश्यक है। कृपया अपने नजदीकी स्वास्थ्य कार्यकर्ता के पास जाएं।',
    welcome: 'नमस्ते! मैं <strong>अमाहा</strong> हूं, आपका अनुकूली स्वास्थ्य बुद्धिमत्ता सहायक।<br><br>मैं आपकी चुनी गई भाषा में जवाब देता हूं। ऊपर dropdown से भाषा चुनें।',
    langName: 'हिंदी',
    bp: 'रक्तचाप सामान्य श्रेणियां:<br><br>• सामान्य: 120/80 mmHg से कम ✅<br>• उच्च चरण 1: 130-139/80-89 🔴<br>• उच्च चरण 2: 140/90 या अधिक 🚨<br><br><strong>प्रबंधन:</strong> नमक कम करें, हफ्ते में 150 मिनट व्यायाम करें, तनाव कम करें, दवा लें।',
    fever: 'बुखार की जानकारी:<br><br>• सामान्य शरीर तापमान: 36.1-37.2°C<br>• बुखार: 38°C या अधिक<br><br><strong>तुरंत देखभाल लें:</strong><br>• 40°C से अधिक बुखार<br>• बुखार के साथ गर्दन में अकड़न<br>• 3 दिन से अधिक बुखार<br><br>हाइड्रेटेड रहें। बुखार के लिए पेरासिटामोल लें।',
    heart: 'हृदय स्वास्थ्य सुझाव:<br><br>• सामान्य हृदय गति: 60-100 bpm<br>• भूमध्यसागरीय आहार हृदय रोग जोखिम कम करता है<br>• धूम्रपान न करें<br><br>🚨 <strong>तुरंत अस्पताल जाएं अगर:</strong> सीने में दर्द + बाएं हाथ में दर्द + सांस लेने में तकलीफ',
    diabetes: 'रक्त शर्करा संदर्भ श्रेणियां:<br><br>• खाली पेट सामान्य: 70-99 mg/dL ✅<br>• प्रीडायबिटीज: 100-125 mg/dL ⚠️<br>• मधुमेह: 126 mg/dL या अधिक 🔴<br><br><strong>प्रबंधन:</strong> कम ग्लाइसेमिक इंडेक्स वाला आहार, नियमित व्यायाम।',
    sleep: 'नींद सुधारने के उपाय:<br><br>• रोज एक ही समय पर सोएं और उठें<br>• अंधेरे और ठंडे कमरे में सोएं<br>• सोने से 1 घंटे पहले स्क्रीन बंद करें<br>• दोपहर 2 बजे के बाद कैफीन न लें<br><br>वयस्कों को 7-9 घंटे नींद चाहिए।',
    dizzy: 'चक्कर के सामान्य कारण:<br><br>• निर्जलीकरण (सबसे आम) — अभी पानी पिएं<br>• कम रक्तचाप — खड़े होने पर<br>• कम रक्त शर्करा — कुछ खाएं<br>• एनीमिया<br><br>बैठ/लेट जाएं, पानी पिएं। बार-बार हो तो स्वास्थ्य कार्यकर्ता से मिलें।',
    nutrition: 'संतुलित आहार के सिद्धांत:<br><br>• फल और सब्जियां: रोज 5+ भाग<br>• साबुत अनाज चुनें<br>• प्रोटीन: मछली, दाल, अंडे<br>• पानी: रोज 2-3 लीटर<br><br>ग्रामीण क्षेत्र के स्थानीय खाद्य पदार्थ उत्कृष्ट पोषण प्रदान करते हैं।'
  },
  ur: {
    fallback: 'میں سمجھتا ہوں کہ آپ اس صحت کے موضوع کے بارے میں پوچھ رہے ہیں۔ عام صحت کے اصول:<br><br>• باقاعدہ صحت کی جانچ سے مسائل جلدی پکڑے جاتے ہیں<br>• متوازن غذا برقرار رکھیں<br>• ہفتے میں کم از کم 150 منٹ ورزش کریں<br>• رات کو 7-9 گھنٹے سوئیں<br>• تناؤ کو آرام کی تکنیکوں سے کنٹرول کریں<br><br>خاص طبی خدشات کے لیے ایک قابل صحت پیشہ ور سے مشورہ کریں۔',
    uncertainty: 'یہ صرف عام صحت کی معلومات ہے۔ یہ تشخیص نہیں ہے۔ ہمیشہ ایک قابل صحت پیشہ ور سے مشورہ کریں۔',
    riskMonitor: '🟢 <strong>نگرانی — نارمل</strong><br>معمول کی نگرانی جاری رکھیں۔ کوئی فوری اقدام ضروری نہیں۔',
    riskRecheck: '🟡 <strong>دوبارہ جانچ — انتباہ</strong><br>24-48 گھنٹے بعد دوبارہ جانچیں۔ علامات بگڑنے پر قریبی صحت مرکز جائیں۔',
    riskRefer:   '🔴 <strong>ریفر — پیشہ ورانہ نگہداشت لیں</strong><br>اس کے لیے پیشہ ورانہ جائزہ ضروری ہے۔ قریبی صحت کارکن یا کلینک جائیں۔',
    welcome: 'السلام علیکم! میں <strong>امہا</strong> ہوں، آپ کا انکولی صحت ذہانت معاون۔<br><br>میں آپ کی منتخب زبان میں جواب دیتا ہوں۔ اوپر dropdown سے زبان منتخب کریں۔',
    langName: 'اردو',
    bp: 'بلڈ پریشر کی نارمل سطح:<br><br>• نارمل: 120/80 mmHg سے کم ✅<br>• ہائی اسٹیج 1: 130-139/80-89 🔴<br>• ہائی اسٹیج 2: 140/90 یا زیادہ 🚨<br><br><strong>علاج:</strong> نمک کم کریں، ہفتے میں 150 منٹ ورزش کریں، تناؤ کم کریں۔',
    fever: 'بخار کی معلومات:<br><br>• نارمل درجہ حرارت: 36.1-37.2°C<br>• بخار: 38°C یا اس سے زیادہ<br><br><strong>فوری نگہداشت:</strong><br>• 40°C سے زیادہ بخار<br>• بخار کے ساتھ گردن میں اکڑاؤ<br>• 3 دن سے زیادہ بخار<br><br>پانی پیتے رہیں۔ بخار کے لیے پیراسیٹامول لیں۔',
    heart: 'دل کی صحت کے نکات:<br><br>• نارمل دل کی دھڑکن: 60-100 bpm<br>• بحیرہ روم کی غذا دل کا خطرہ کم کرتی ہے<br>• سگریٹ نوشی ترک کریں<br><br>🚨 <strong>فوری اسپتال جائیں اگر:</strong> سینے میں درد + بائیں بازو میں درد + سانس لینے میں مشکل',
    diabetes: 'خون کی شکر کی نارمل سطح:<br><br>• خالی پیٹ نارمل: 70-99 mg/dL ✅<br>• پری ڈائبیٹس: 100-125 mg/dL ⚠️<br>• ذیابیطس: 126 mg/dL یا زیادہ 🔴<br><br><strong>علاج:</strong> کم گلائسیمک انڈیکس خوراک، باقاعدہ ورزش۔',
    sleep: 'نیند بہتر بنانے کے طریقے:<br><br>• روزانہ ایک ہی وقت پر سوئیں اور اٹھیں<br>• اندھیرے اور ٹھنڈے کمرے میں سوئیں<br>• سونے سے 1 گھنٹہ پہلے اسکرین بند کریں<br>• دوپہر 2 بجے کے بعد کیفین نہ لیں<br><br>بالغوں کو 7-9 گھنٹے نیند ضروری ہے۔',
    dizzy: 'چکر کی عام وجوہات:<br><br>• پانی کی کمی (سب سے عام) — ابھی پانی پیئیں<br>• کم بلڈ پریشر<br>• کم بلڈ شوگر — کچھ کھائیں<br>• خون کی کمی<br><br>بیٹھ/لیٹ جائیں، پانی پیئیں۔',
    nutrition: 'متوازن غذا کے اصول:<br><br>• پھل اور سبزیاں: روزانہ 5+ حصے<br>• سالم اناج<br>• پروٹین: مچھلی، دالیں، انڈے<br>• پانی: روزانہ 2-3 لیٹر'
  },
  ar: {
    fallback: 'أفهم أنك تسأل عن هذا الموضوع الصحي. مبادئ الصحة العامة:<br><br>• الفحوصات الصحية المنتظمة تكتشف المشاكل مبكراً<br>• الحفاظ على نظام غذائي متوازن<br>• ممارسة الرياضة 150 دقيقة أسبوعياً<br>• النوم 7-9 ساعات يومياً<br>• إدارة التوتر بتقنيات الاسترخاء<br><br>للمخاوف الطبية المحددة، استشر متخصصاً مؤهلاً.',
    uncertainty: 'هذه معلومات صحة عامة فقط. ليست تشخيصاً. استشر دائماً متخصصاً مؤهلاً.',
    riskMonitor: '🟢 <strong>مراقبة — طبيعي</strong><br>استمر في المراقبة الروتينية. لا حاجة لإجراء فوري.',
    riskRecheck: '🟡 <strong>إعادة الفحص — تحذير</strong><br>أعد الفحص بعد 24-48 ساعة. إذا ساءت الأعراض، اطلب التقييم المهني.',
    riskRefer:   '🔴 <strong>إحالة — اطلب رعاية متخصصة</strong><br>هذا يتطلب تقييماً متخصصاً. زر أقرب عامل صحة أو عيادة.',
    welcome: 'مرحباً! أنا <strong>أماها</strong>، مساعدك الذكي للصحة التكيفية.<br><br>أرد باللغة التي تختارها. اختر من القائمة أعلاه.',
    langName: 'العربية',
    bp: 'مستويات ضغط الدم الطبيعية:<br><br>• طبيعي: أقل من 120/80 mmHg ✅<br>• مرتفع المرحلة 1: 130-139/80-89 🔴<br>• مرتفع المرحلة 2: 140/90 أو أكثر 🚨<br><br><strong>الإدارة:</strong> قلل الصوديوم، 150 دقيقة رياضة أسبوعياً، قلل التوتر، تناول الدواء الموصوف.',
    fever: 'معلومات الحمى:<br><br>• درجة الحرارة الطبيعية: 36.1-37.2°م<br>• حمى: 38°م أو أكثر<br><br><strong>اطلب الرعاية فوراً:</strong><br>• حمى أعلى من 40°م<br>• حمى مع تصلب الرقبة<br>• تستمر أكثر من 3 أيام<br><br>حافظ على الترطيب. تناول الباراسيتامول للحمى.',
    heart: 'نصائح صحة القلب:<br><br>• معدل القلب الطبيعي: 60-100 نبضة/دقيقة<br>• النظام الغذائي المتوسطي يقلل خطر القلب<br>• لا للتدخين<br><br>🚨 <strong>اذهب للطوارئ فوراً إذا:</strong> ألم صدر + ألم ذراع يسرى + تعرق + ضيق تنفس',
    diabetes: 'مستويات سكر الدم:<br><br>• صيام طبيعي: 70-99 mg/dL ✅<br>• ما قبل السكري: 100-125 mg/dL ⚠️<br>• سكري: 126 mg/dL أو أكثر 🔴<br><br><strong>الإدارة:</strong> أطعمة ذات مؤشر جلايسيمي منخفض، رياضة منتظمة.',
    sleep: 'نصائح لتحسين النوم:<br><br>• جدول نوم منتظم يومياً<br>• غرفة مظلمة وباردة (18-20°م)<br>• لا شاشات قبل النوم بساعة<br>• تجنب الكافيين بعد الساعة 2 ظهراً<br><br>البالغون يحتاجون 7-9 ساعات نوم.',
    dizzy: 'أسباب الدوخة الشائعة:<br><br>• الجفاف (الأكثر شيوعاً) — اشرب الماء الآن<br>• انخفاض ضغط الدم<br>• انخفاض السكر — تناول شيئاً<br>• فقر الدم<br><br>اجلس/استلقِ، اشرب ماءً.',
    nutrition: 'مبادئ الغذاء المتوازن:<br><br>• الفواكه والخضروات: 5+ حصص يومياً<br>• الحبوب الكاملة<br>• البروتين: السمك، البقوليات، البيض<br>• الماء: 2-3 لترات يومياً'
  },
  fr: {
    fallback: 'Je comprends que vous posez une question sur ce sujet de santé. Principes généraux de santé:<br><br>• Les bilans de santé réguliers détectent les problèmes tôt<br>• Maintenir une alimentation équilibrée<br>• Faire au moins 150 minutes d\'exercice par semaine<br>• Dormir 7-9 heures par nuit<br>• Gérer le stress par des techniques de relaxation<br><br>Pour des préoccupations médicales spécifiques, consultez un professionnel de santé qualifié.',
    uncertainty: 'Ceci est uniquement une information générale de santé. Ce n\'est pas un diagnostic. Consultez toujours un professionnel de santé qualifié.',
    riskMonitor: '🟢 <strong>Surveiller — Normal</strong><br>Continuez la surveillance de routine. Aucune action immédiate requise.',
    riskRecheck: '🟡 <strong>Revérifier — Avertissement</strong><br>Revérifier dans 24-48h. Si les symptômes empirent, consultez votre établissement de santé.',
    riskRefer:   '🔴 <strong>Référer — Consulter un professionnel</strong><br>Cela nécessite une évaluation professionnelle. Rendez-vous chez le professionnel de santé le plus proche.',
    welcome: 'Bonjour! Je suis <strong>Amaha</strong>, votre assistant intelligent de santé adaptative.<br><br>Je réponds dans la langue sélectionnée. Choisissez dans la liste déroulante ci-dessus.',
    langName: 'Français',
    bp: 'Références de pression artérielle:<br><br>• Normale: &lt;120/80 mmHg ✅<br>• Haute Stade 1: 130-139/80-89 🔴<br>• Haute Stade 2: ≥140/90 🚨<br><br><strong>Gestion:</strong> Réduire le sodium, 150 min/semaine exercice, gérer le stress, prendre les médicaments.',
    fever: 'Informations sur la fièvre:<br><br>• Température normale: 36.1-37.2°C<br>• Fièvre: ≥38°C<br><br><strong>Cherchez des soins urgents si:</strong><br>• Fièvre ≥40°C<br>• Fièvre avec raideur de la nuque<br>• Dure plus de 3 jours<br><br>Restez hydraté. Paracétamol pour la fièvre.',
    heart: 'Conseils pour la santé cardiaque:<br><br>• FC normale: 60-100 bpm<br>• Régime méditerranéen réduit le risque cardiaque<br>• Ne pas fumer<br><br>🚨 <strong>Urgence si:</strong> Douleur thoracique + bras gauche + sueurs + essoufflement',
    diabetes: 'Glycémie de référence:<br><br>• Jeûne normale: 70-99 mg/dL ✅<br>• Prédiabète: 100-125 mg/dL ⚠️<br>• Diabète: ≥126 mg/dL 🔴<br><br><strong>Gestion:</strong> Aliments à faible index glycémique, exercice régulier.',
    sleep: 'Conseils pour améliorer le sommeil:<br><br>• Horaire régulier chaque jour<br>• Chambre sombre et fraîche (18-20°C)<br>• Pas d\'écrans 1h avant le coucher<br>• Éviter la caféine après 14h<br><br>Les adultes ont besoin de 7-9 heures.',
    dizzy: 'Causes fréquentes des vertiges:<br><br>• Déshydratation (plus fréquent) — boire de l\'eau maintenant<br>• Hypotension<br>• Hypoglycémie — manger quelque chose<br>• Anémie<br><br>S\'asseoir/s\'allonger, boire de l\'eau.',
    nutrition: 'Principes d\'une alimentation équilibrée:<br><br>• Fruits et légumes: 5+ portions/jour<br>• Céréales complètes<br>• Protéines: poisson, légumineuses, œufs<br>• Eau: 2-3 litres/jour'
  },
  sw: {
    fallback: 'Ninaelewa unauliza kuhusu mada hii ya afya. Kanuni za afya bora:<br><br>• Ukaguzi wa afya wa mara kwa mara hupata matatizo mapema<br>• Kudumisha lishe bora<br>• Mazoezi ya dakika 150 kwa wiki<br>• Kulala masaa 7-9 kila usiku<br>• Kudhibiti msongo wa mawazo kwa mbinu za kupumzika<br><br>Kwa maswala maalum ya kimatibabu, wasiliana na mtaalamu wa afya aliyehitimu.',
    uncertainty: 'Hii ni habari ya ustawi wa jumla tu. Si utambuzi. Daima wasiliana na mtaalamu wa afya aliyehitimu.',
    riskMonitor: '🟢 <strong>Fuatilia — Kawaida</strong><br>Endelea kufuatilia. Hakuna hatua za haraka zinazohitajika.',
    riskRecheck: '🟡 <strong>Angalia Tena — Onyo</strong><br>Angalia tena baada ya masaa 24-48. Dalili zikizidi, tafuta tathmini ya kitaalamu.',
    riskRefer:   '🔴 <strong>Peleka — Tafuta Huduma ya Kitaalamu</strong><br>Hii inahitaji tathmini ya kitaalamu. Tembelea mhudumu wa afya au kliniki iliyo karibu.',
    welcome: 'Habari! Mimi ni <strong>Amaha</strong>, msaidizi wako wa akili ya afya ya kubadilika.<br><br>Ninajibu kwa lugha uliyochagua. Chagua kutoka kwenye orodha ya kushuka hapo juu.',
    langName: 'Kiswahili',
    bp: 'Viwango vya shinikizo la damu:<br><br>• Kawaida: chini ya 120/80 mmHg ✅<br>• Juu Hatua 1: 130-139/80-89 🔴<br>• Juu Hatua 2: 140/90 au zaidi 🚨<br><br><strong>Usimamizi:</strong> Punguza chumvi, mazoezi dakika 150/wiki, punguza msongo.',
    fever: 'Habari za homa:<br><br>• Joto la kawaida: 36.1-37.2°C<br>• Homa: 38°C au zaidi<br><br><strong>Tafuta huduma haraka:</strong><br>• Homa zaidi ya 40°C<br>• Homa na shingo ngumu<br>• Inadumu zaidi ya siku 3<br><br>Kunywa maji. Paracetamol kwa homa.',
    heart: 'Vidokezo vya afya ya moyo:<br><br>• HR ya kawaida: 60-100 bpm<br>• Lishe ya Mediterranean inapunguza hatari ya moyo<br>• Usivute sigara<br><br>🚨 <strong>Nenda hospitali haraka kama:</strong> Maumivu ya kifua + mkono wa kushoto + jasho + upungufu wa pumzi',
    diabetes: 'Viwango vya sukari ya damu:<br><br>• Kawaida (njaa): 70-99 mg/dL ✅<br>• Prediabetes: 100-125 mg/dL ⚠️<br>• Kisukari: 126 mg/dL au zaidi 🔴<br><br><strong>Usimamizi:</strong> Vyakula vya index ya chini ya glycemic, mazoezi.',
    sleep: 'Vidokezo vya kuboresha usingizi:<br><br>• Ratiba ya kulala/kuamka kila siku<br>• Chumba chenye giza na baridi<br>• Hakuna skrini saa moja kabla ya kulala<br>• Epuka kafeini baada ya saa 8 mchana<br><br>Watu wazima wanahitaji masaa 7-9.',
    dizzy: 'Sababu za kizunguzungu:<br><br>• Upungufu wa maji (kawaida zaidi) — kunywa maji sasa<br>• Shinikizo la chini la damu<br>• Sukari ya chini — kula kitu<br>• Upungufu wa damu<br><br>Kaa/lala, kunywa maji.',
    nutrition: 'Kanuni za lishe bora:<br><br>• Matunda na mboga: sehemu 5+ kila siku<br>• Nafaka nzima<br>• Protini: samaki, mikunde, mayai<br>• Maji: lita 2-3 kwa siku'
  }
};

function getLang() { return CURRENT_LANG || 'en'; }

function translateResponse(key, query) {
  const L = TRANSLATIONS[getLang()] || TRANSLATIONS.en;
  if (key === 'fallback') {
    return L.fallback || TRANSLATIONS.en.fallback;
  }
  return L[key] || TRANSLATIONS.en[key] || '';
}

function getUncertainty() {
  const L = TRANSLATIONS[getLang()] || TRANSLATIONS.en;
  return L.uncertainty || TRANSLATIONS.en.uncertainty;
}

function getRiskOutput(level) {
  const L = TRANSLATIONS[getLang()] || TRANSLATIONS.en;
  if (level === 'recheck') return L.riskRecheck || TRANSLATIONS.en.riskRecheck;
  if (level === 'refer')   return L.riskRefer   || TRANSLATIONS.en.riskRefer;
  return L.riskMonitor || TRANSLATIONS.en.riskMonitor;
}

// Detect language of query and pick best topic key
function detectTopicKey(q) {
  const topicMap = [
    { key: 'bp',        words: ['blood pressure','bp','hypertension','systolic','diastolic','رक्तचाप','ब्लड प्रेशर','بلڈ پریشر','بی پی','ضغط الدم','tension','pression','shinikizo la damu'] },
    { key: 'fever',     words: ['fever','cough','cold','flu','sick','infection','बुखार','खांसी','بخار','کھانسی','حمى','سعال','fièvre','toux','homa','kikohozi'] },
    { key: 'heart',     words: ['heart','cardiac','chest','palpitation','दिल','हृदय','سینہ','دل','قلب','صدر','cœur','poitrine','moyo','kifua'] },
    { key: 'diabetes',  words: ['diabetes','glucose','sugar','insulin','मधुमेह','शुगर','ذیابیطس','شوگر','سكري','جلوكوز','diabète','sucre','kisukari','sukari'] },
    { key: 'sleep',     words: ['sleep','insomnia','tired','fatigue','rest','नींद','थकान','نیند','تھکاوٹ','نوم','تعب','sommeil','fatigue','usingizi','uchovu'] },
    { key: 'dizzy',     words: ['dizzy','dizziness','vertigo','faint','चक्कर','سر گھومنا','چکر','دوخة','دوار','vertiges','kizunguzungu'] },
    { key: 'nutrition', words: ['nutrition','food','diet','eat','vitamin','water','hydration','पोषण','खाना','خوراک','غذا','تغذية','طعام','alimentation','lishe','chakula'] },
  ];
  for (const topic of topicMap) {
    for (const word of topic.words) {
      if (q.includes(word.toLowerCase())) return topic.key;
    }
  }
  return null;
}

// Enhanced generateAIResponse — tries multilingual topic first
async function generateAIResponseML(query, context) {
  const q = query.toLowerCase();
  const topicKey = detectTopicKey(q);
  const L = TRANSLATIONS[getLang()] || TRANSLATIONS.en;

  if (topicKey && L[topicKey]) {
    const riskMap = { bp:'recheck', fever:'recheck', heart:'refer', diabetes:'monitor', sleep:'monitor', dizzy:'recheck', nutrition:'monitor' };
    const confMap = { bp:88, fever:72, heart:85, diabetes:84, sleep:83, dizzy:68, nutrition:81 };
    return {
      text: L[topicKey],
      confidence: confMap[topicKey] || 70,
      sources: ['WHO Guidelines 2023', 'BMJ Best Practice'],
      uncertainty: getUncertainty(),
      riskLevel: riskMap[topicKey] || 'monitor',
      riskText: getRiskOutput(riskMap[topicKey] || 'monitor')
    };
  }

  // Fall back to original English KB
  return generateAIResponse(query, context);
}

// ══════════════ PATIENTS ══════════════
async function loadPatients() {
  try {
    const r = await api.listPatients();
    S.patients = r.items;
    renderPatientTable(r.items);
    populatePatientSelects();
  } catch(err) { toast('Failed to load patients: '+err.message,'error'); }
}

function renderPatientTable(patients) {
  const tbody = document.getElementById('patientTbody');
  const empty = document.getElementById('patEmpty');
  if (!patients.length) { tbody.innerHTML=''; empty.style.display='block'; return; }
  empty.style.display='none';
  tbody.innerHTML = patients.map(p=>`<tr>
    <td><div style="display:flex;align-items:center;gap:10px">
      <div style="width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#06b6d4);display:flex;align-items:center;justify-content:center;color:white;font-weight:700">${p.name[0].toUpperCase()}</div>
      <div><div style="font-weight:600">${p.name}</div><div style="font-size:11px;color:var(--text3)">${p.id.substring(0,8)}…</div></div>
    </div></td>
    <td>${p.age||'—'}</td><td>${p.sex||'—'}</td><td>${p.location||'—'}</td><td>${p.contact||'—'}</td>
    <td><span class="badge ${p.is_active?'badge-green':'badge-gray'}">${p.is_active?'● Active':'○ Off'}</span></td>
    <td><div style="display:flex;gap:6px">
      <button class="btn-outline btn-sm" onclick="viewPatientVitals('${p.id}','${p.name}')">❤️</button>
      <button class="btn-outline btn-sm" onclick="editPatient('${p.id}')">✏️</button>
      <button class="btn-ghost-sm" style="color:var(--danger)" onclick="deactivatePatient('${p.id}','${p.name}')">🗑</button>
    </div></td>
  </tr>`).join('');
}

function filterPatients() {
  const q = document.getElementById('patSearch').value.toLowerCase();
  renderPatientTable(S.patients.filter(p => p.name.toLowerCase().includes(q)||(p.location||'').toLowerCase().includes(q)));
}

function populatePatientSelects() {
  ['vitPatSel','assPatSel','monPatSel','tlPatSel','symPatSel','safePatSel'].forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    const cur = el.value;
    el.innerHTML = '<option value="">— Select patient —</option>' + S.patients.map(p=>`<option value="${p.id}">${p.name}</option>`).join('');
    if (cur) el.value = cur;
  });
}

function openAddPatient() { document.getElementById('patModalTitle').textContent='Add Patient'; document.getElementById('editPid').value=''; document.getElementById('pName').value=''; document.getElementById('pAge').value=''; document.getElementById('pSex').value=''; document.getElementById('pLoc').value=''; document.getElementById('pContact').value=''; openM('patientModal'); }
function editPatient(id) {
  const p = S.patients.find(x=>x.id===id); if(!p) return;
  document.getElementById('patModalTitle').textContent='Edit Patient';
  document.getElementById('editPid').value=p.id; document.getElementById('pName').value=p.name||''; document.getElementById('pAge').value=p.age||''; document.getElementById('pSex').value=p.sex||''; document.getElementById('pLoc').value=p.location||''; document.getElementById('pContact').value=p.contact||'';
  openM('patientModal');
}
async function savePatient(e) {
  e.preventDefault();
  const id = document.getElementById('editPid').value;
  const data = { name:document.getElementById('pName').value, age:parseInt(document.getElementById('pAge').value)||null, sex:document.getElementById('pSex').value||null, location:document.getElementById('pLoc').value||null, contact:document.getElementById('pContact').value||null };
  try {
    id ? await api.updatePatient(id,data) : await api.createPatient(data);
    toast(id?'Patient updated':'Patient added','success');
    closeModal('patientModal'); loadPatients();
  } catch(err) { toast(err.message,'error'); }
}
async function deactivatePatient(id,name) {
  if(!confirm(`Deactivate "${name}"?`)) return;
  try { await api.deletePatient(id); toast(name+' deactivated','warning'); loadPatients(); } catch(err) { toast(err.message,'error'); }
}

// ══════════════ VITALS ══════════════
function initVitals() {
  populatePatientSelects();
  if (S.currentPid) { document.getElementById('vitPatSel').value=S.currentPid; loadVitals(S.currentPid); }
  else document.getElementById('vitalsContent').innerHTML='<div class="empty-state"><div class="ei">❤️</div><h3>Select a patient</h3></div>';
}

async function loadVitals(pid) {
  if (!pid) return;
  S.currentPid = pid;
  const p = S.patients.find(x=>x.id===pid); if(p) showSidebarPatient(p);
  document.getElementById('vitalsContent').innerHTML='<div style="text-align:center;padding:40px"><span class="spinner"></span></div>';
  try {
    const obs = await api.getObservations(pid);
    renderVitalsPage(obs, pid);
  } catch(err) { toast(err.message,'error'); }
}

function renderVitalsPage(obs, pid) {
  const el = document.getElementById('vitalsContent');
  if (!obs.length) { el.innerHTML='<div class="empty-state"><div class="ei">🩺</div><h3>No vitals recorded</h3><p>Add observations using the button above</p></div>'; return; }

  // Latest per type
  const latest = {};
  obs.forEach(o=>{ if(o.value!==null && !latest[o.observation_type]) latest[o.observation_type]=o; });

  // ── Novel: Wellness Score ──
  const ws = computeWellnessScore(latest);
  // ── Novel: Conflict Detection ──
  const conflicts = detectConflicts(latest);
  // ── Novel: Baseline Drift ──
  const drifts = detectBaselineDrift(obs);

  el.innerHTML = `
    ${renderWellnessBanner(ws)}
    ${conflicts.length ? renderConflicts(conflicts) : ''}
    ${drifts.length ? renderDrifts(drifts) : ''}
    <div class="vitals-grid mb-2">${Object.values(latest).map(o=>renderVitalCard(o)).join('')}</div>
    <div class="card">
      <div class="card-hdr"><h3>All Records</h3><span style="font-size:12px;color:var(--text3)">${obs.length} total</span></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Type</th><th>Value</th><th>Unit</th><th>Source</th><th>Quality</th><th>Recorded</th></tr></thead>
        <tbody>${obs.map(o=>`<tr>
          <td>${VITAL_ICONS[o.observation_type]||'📊'} ${o.observation_type.replace(/_/g,' ')}</td>
          <td style="font-weight:700">${o.value!==null?o.value:o.value_text||'—'}</td>
          <td>${o.unit||'—'}</td>
          <td>${o.source||'—'}</td>
          <td><div class="prog" style="width:50px"><div class="prog-bar" style="width:${(o.quality_score||0)*100}%"></div></div></td>
          <td style="font-size:12px;color:var(--text3)">${new Date(o.recorded_at).toLocaleString()}</td>
        </tr>`).join('')}</tbody>
      </table></div>
    </div>`;
}

function renderVitalCard(o) {
  const q = o.quality_score||0;
  const qClass = q>=0.7?'vq-high':q>=0.4?'vq-med':'vq-low';
  const qLabel = q>=0.7?'High quality':q>=0.4?'Medium':'Low quality';
  return `<div class="vital-card">
    <span class="vq ${qClass}">${qLabel}</span>
    <div class="vi">${VITAL_ICONS[o.observation_type]||'📊'}</div>
    <div class="vv">${o.value}</div>
    <div class="vu">${o.unit||''}</div>
    <div class="vl">${o.observation_type.replace(/_/g,' ')}</div>
  </div>`;
}

// ── Novel: Wellness Score (0–100 adaptive) ──
function computeWellnessScore(latest) {
  const checks = {
    heart_rate:              { v: latest.heart_rate?.value,              min:60,  max:100, weight:20 },
    oxygen_saturation:       { v: latest.oxygen_saturation?.value,       min:95,  max:100, weight:25 },
    temperature:             { v: latest.temperature?.value,             min:36.1,max:37.2,weight:20 },
    blood_pressure_systolic: { v: latest.blood_pressure_systolic?.value, min:90,  max:120, weight:20 },
    glucose:                 { v: latest.glucose?.value,                 min:70,  max:100, weight:15 },
  };
  let total=0, weight=0, breakdown=[];
  for (const [key,c] of Object.entries(checks)) {
    if (c.v===undefined||c.v===null) continue;
    weight += c.weight;
    const inRange = c.v>=c.min && c.v<=c.max;
    const score = inRange ? c.weight : c.weight * Math.max(0, 1 - Math.abs(c.v - (c.min+c.max)/2)/((c.max-c.min)));
    total += score;
    breakdown.push({ key, score: Math.round((score/c.weight)*100), inRange });
  }
  if (!weight) return { score:0, label:'No data', breakdown:[], color:'#64748b' };
  const pct = Math.round((total/weight)*100);
  return {
    score: pct,
    label: pct>=80?'Good Health':pct>=60?'Fair Health':pct>=40?'Needs Attention':'Seek Care',
    color: pct>=80?'#10b981':pct>=60?'#f59e0b':pct>=40?'#f97316':'#ef4444',
    breakdown
  };
}

function renderWellnessBanner(ws) {
  if (!ws.score) return '';
  const r=32, circ=2*Math.PI*r, dash=circ*(ws.score/100), gap=circ-dash;
  const brkHTML = ws.breakdown.map(b=>`<div class="ws-pill"><div class="ws-pill-dot" style="background:${b.inRange?'#10b981':'#f59e0b'}"></div>${b.key.replace(/_/g,' ')}: ${b.score}%</div>`).join('');
  return `<div class="wellness-banner mb-2">
    <div class="ws-ring">
      <svg width="80" height="80" viewBox="0 0 80 80">
        <circle class="ws-bg" cx="40" cy="40" r="${r}"/>
        <circle class="ws-fill" cx="40" cy="40" r="${r}" stroke="${ws.color}" stroke-dasharray="${dash} ${gap}"/>
      </svg>
      <div class="ws-num" style="color:${ws.color}">${ws.score}</div>
    </div>
    <div class="ws-info">
      <div class="ws-title" style="color:${ws.color}">${ws.label}</div>
      <div class="ws-label">Adaptive Wellness Score — based on your current vitals</div>
      <div class="ws-breakdown">${brkHTML}</div>
    </div>
  </div>`;
}

// ── Novel: Multi-Signal Conflict Detector ──
function detectConflicts(latest) {
  const conflicts = [];
  const hr  = latest.heart_rate?.value;
  const temp= latest.temperature?.value;
  const spo2= latest.oxygen_saturation?.value;
  const bps = latest.blood_pressure_systolic?.value;
  if (hr>100 && temp>38 && spo2 && spo2<95) conflicts.push('⚡ Elevated heart rate + fever + reduced SpO₂ — possible systemic infection or respiratory compromise. Seek clinical evaluation.');
  if (hr>100 && bps && bps<90) conflicts.push('⚡ Tachycardia with low blood pressure — possible shock or dehydration. Urgent evaluation recommended.');
  if (temp>38.5 && spo2 && spo2<93) conflicts.push('⚡ High fever with significantly reduced oxygen saturation — possible pneumonia. Urgent care needed.');
  if (hr<50 && bps && bps>160) conflicts.push('⚡ Bradycardia with hypertension — unusual combination. May warrant investigation.');
  return conflicts;
}

function renderConflicts(conflicts) {
  return `<div class="conflict-card mb-2">
    <div class="conflict-title">🔴 Multi-Signal Conflicts Detected</div>
    ${conflicts.map(c=>`<div class="conflict-item">${c}</div>`).join('')}
    <div style="font-size:11px;color:var(--text3);margin-top:8px">These patterns were detected automatically. This is not a diagnosis. Consult a healthcare professional.</div>
  </div>`;
}

// ── Novel: Baseline Drift Detector ──
function detectBaselineDrift(obs) {
  const drifts = [];
  const grouped = {};
  obs.forEach(o=>{ if(o.value!==null) { grouped[o.observation_type]=grouped[o.observation_type]||[]; grouped[o.observation_type].push(o.value); } });
  for (const [type, values] of Object.entries(grouped)) {
    if (values.length < 4) continue;
    const half = Math.floor(values.length/2);
    const earlyMean = values.slice(0,half).reduce((a,b)=>a+b,0)/half;
    const lateMean  = values.slice(half).reduce((a,b)=>a+b,0)/(values.length-half);
    const pct = Math.abs((lateMean-earlyMean)/earlyMean)*100;
    if (pct > 10) {
      const dir = lateMean > earlyMean ? '📈 Upward' : '📉 Downward';
      drifts.push({ type, earlyMean: earlyMean.toFixed(1), lateMean: lateMean.toFixed(1), pct: pct.toFixed(1), dir });
    }
  }
  return drifts;
}

function renderDrifts(drifts) {
  return `<div class="drift-card mb-2">
    <div class="drift-title">📊 Baseline Drift Detected</div>
    <div class="drift-items">
      ${drifts.map(d=>`<div class="drift-item">
        <div class="drift-trend">${d.dir.split(' ')[0]}</div>
        <div class="drift-metric">${d.type.replace(/_/g,' ')}</div>
        <div class="drift-change">Early avg: ${d.earlyMean} → Recent avg: ${d.lateMean} (${d.pct}% shift)</div>
      </div>`).join('')}
    </div>
    <div style="font-size:11px;color:var(--text3);margin-top:8px">Your personal baseline is shifting over time. This is not a population comparison — it tracks YOUR normal.</div>
  </div>`;
}

function openAddVital() {
  const pid = document.getElementById('vitPatSel')?.value || S.currentPid;
  if (!pid) { toast('Select a patient first','warning'); return; }
  document.getElementById('vitPid').value = pid;
  document.getElementById('vitalForm').reset();
  document.getElementById('vitPid').value = pid;
  document.getElementById('vitTime').value = new Date().toISOString().slice(0,16);
  openM('vitalModal');
}

function autoFillUnit() {
  const type = document.getElementById('vitType').value;
  document.getElementById('vitUnit').value = UNIT_MAP[type]||'';
}

async function saveVital(e) {
  e.preventDefault();
  const data = {
    patient_id: document.getElementById('vitPid').value,
    observation_type: document.getElementById('vitType').value,
    value: parseFloat(document.getElementById('vitValue').value)||null,
    unit: document.getElementById('vitUnit').value||null,
    source: document.getElementById('vitSource').value||'manual',
    notes: document.getElementById('vitNotes').value||null,
    recorded_at: new Date(document.getElementById('vitTime').value).toISOString(),
  };
  try {
    await api.createObservation(data);
    toast('Vital recorded ✅','success');
    closeModal('vitalModal');
    loadVitals(data.patient_id);
  } catch(err) { toast(err.message,'error'); }
}

// ══════════════ SYMPTOM CHECKER ══════════════
const SYMPTOMS_LIST = ['Headache','Fever','Cough','Fatigue','Nausea','Vomiting','Diarrhoea','Chest Pain','Shortness of Breath','Dizziness','Back Pain','Joint Pain','Rash','Sore Throat','Runny Nose','Loss of Appetite','Abdominal Pain','Palpitations'];

function initSymptoms() {
  populatePatientSelects();
  const chips = document.getElementById('symChips');
  chips.innerHTML = SYMPTOMS_LIST.map(s=>`<button onclick="toggleSymptom(this,'${s}')">${s}</button>`).join('');
}

function toggleSymptom(btn, symptom) {
  btn.classList.toggle('active');
  if (btn.classList.contains('active')) S.selectedSymptoms.push(symptom);
  else S.selectedSymptoms = S.selectedSymptoms.filter(x=>x!==symptom);
  const desc = document.getElementById('symDesc');
  if (S.selectedSymptoms.length) desc.placeholder = 'Selected: '+S.selectedSymptoms.join(', ');
}

async function checkSymptoms() {
  const desc     = document.getElementById('symDesc').value;
  const pain     = document.getElementById('painSlider').value;
  const duration = document.getElementById('symDuration').value;
  const pid      = document.getElementById('symPatSel').value;
  const allSymptoms = [...S.selectedSymptoms, ...(desc ? [desc] : [])];
  if (!allSymptoms.length) { toast('Please describe or select symptoms','warning'); return; }

  const el = document.getElementById('symResult');
  el.innerHTML = '<div style="text-align:center;padding:40px"><span class="spinner"></span><p style="color:var(--text3);margin-top:12px">Analysing symptoms…</p></div>';

  await new Promise(r=>setTimeout(r,1200));

  const analysis = analyseSymptoms(allSymptoms, parseInt(pain), duration);

  // If patient selected, start an assessment
  if (pid) {
    try {
      const ass = await api.startAssessment(pid);
      await api.answerAssessment(ass.id, { symptom_duration: duration, pain_level: pain, symptom_description: allSymptoms.join(', ') });
    } catch {}
  }

  el.innerHTML = `
    <div class="sym-result-card">
      <div class="sr-title">🩺 Symptom Analysis</div>
      <div class="sr-body">${analysis.summary}</div>
      <div class="sr-tags">${analysis.tags.map(t=>`<span class="sr-tag ${t.cls}">${t.label}</span>`).join('')}</div>
    </div>
    <div class="sym-result-card">
      <div class="sr-title">💡 Recommendations</div>
      <div class="sr-body">${analysis.recommendations}</div>
    </div>
    <div class="sym-result-card">
      <div class="sr-title">🚨 When to Seek Urgent Care</div>
      <div class="sr-body">${analysis.urgency}</div>
    </div>
    <div class="uncertainty-block">
      <div class="ub-title">🔬 Uncertainty & Limitations</div>
      <div class="ub-text">${analysis.uncertainty}</div>
    </div>
    <div class="confidence-bar" style="margin-top:14px;background:var(--card2);padding:12px;border-radius:8px">
      <div class="conf-label"><span>Analysis Confidence</span><span>${analysis.confidence}%</span></div>
      <div class="conf-track"><div class="conf-fill ${analysis.confidence>=70?'conf-high':analysis.confidence>=40?'conf-med':'conf-low'}" style="width:${analysis.confidence}%"></div></div>
      <div class="conf-note">${analysis.confidence<50?'Low confidence — please consult a healthcare professional':'Moderate confidence — still consult a professional for confirmation'}</div>
    </div>
    <p style="font-size:11px;color:var(--text3);margin-top:10px;text-align:center">⚠️ This is not a diagnosis. Amaha provides wellness guidance only.</p>`;
}

function analyseSymptoms(symptoms, pain, duration) {
  const s = symptoms.map(x=>x.toLowerCase()).join(' ');
  let summary='', recs='', urgency='', tags=[], confidence=55;

  // Pattern matching
  if (s.includes('fever') && s.includes('cough') && s.includes('shortness')) {
    summary = 'Your combination of fever, cough, and breathing difficulty could indicate a respiratory infection such as influenza or pneumonia. This pattern warrants prompt medical evaluation, especially with low oxygen saturation.';
    tags = [{label:'Possible Respiratory Infection',cls:'sr-tag-warn'},{label:'Requires Assessment',cls:'sr-tag-warn'}];
    recs = '1. Rest and stay hydrated (minimum 2–3 litres of water/day)<br>2. Monitor temperature and oxygen saturation<br>3. Take paracetamol for fever management<br>4. Seek care if breathing becomes laboured';
    urgency = '• SpO₂ below 94%<br>• Breathing difficulty at rest<br>• High fever (≥39.5°C) lasting >3 days<br>• Confusion or extreme fatigue';
    confidence = 62;
  } else if (s.includes('headache') && s.includes('fever')) {
    summary = 'Headache combined with fever most commonly indicates a viral illness (flu, cold). However, in combination with neck stiffness or rash, this could indicate a more serious condition requiring urgent evaluation.';
    tags = [{label:'Possibly Viral Illness',cls:'sr-tag-info'},{label:'Monitor Closely',cls:'sr-tag-warn'}];
    recs = '1. Rest in a quiet, dark room for headaches<br>2. Stay hydrated — drink water every 30 minutes<br>3. Paracetamol or ibuprofen for pain and fever<br>4. Avoid bright screens';
    urgency = '• Sudden severe "thunderclap" headache<br>• Stiff neck with fever and headache (possible meningitis)<br>• Altered consciousness or confusion<br>• Rash appearing with fever';
    confidence = 58;
  } else if (pain >= 7) {
    summary = `You have reported severe pain (${pain}/10). This level of pain is significant and suggests the underlying cause needs professional evaluation to rule out serious conditions.`;
    tags = [{label:`Pain Level: ${pain}/10`,cls:'sr-tag-warn'},{label:'Needs Evaluation',cls:'sr-tag-warn'}];
    recs = '1. Do not delay seeking care for severe pain<br>2. Note the exact location, character (sharp/dull/burning), and onset<br>3. Avoid masking pain with medications before evaluation<br>4. If chest or abdominal pain — seek emergency care';
    urgency = '• Any severe chest pain — call emergency services<br>• Severe abdominal pain with rigidity<br>• Pain with loss of consciousness<br>• Sudden severe pain of any kind';
    confidence = 45;
  } else {
    summary = `Symptoms reported: <strong>${symptoms.join(', ')}</strong>. Duration: ${duration}. Pain level: ${pain}/10.<br><br>Your symptoms suggest a mild to moderate illness that can likely be managed with rest, hydration, and monitoring.`;
    tags = [{label:'Mild Symptoms',cls:'sr-tag-ok'},{label:'Monitor at Home',cls:'sr-tag-info'}];
    recs = '1. Rest adequately — 8+ hours sleep<br>2. Stay well hydrated<br>3. Eat light, nutritious meals<br>4. Monitor symptoms for worsening<br>5. Keep a symptom diary';
    urgency = '• Symptoms worsen significantly after 2–3 days<br>• New severe symptoms appear<br>• Difficulty breathing<br>• Unable to keep fluids down';
    confidence = 48;
  }

  return {
    summary, recommendations: recs, urgency, tags, confidence,
    uncertainty: 'Symptom analysis is based on pattern matching and general medical knowledge. It cannot replace a physical examination, medical history review, or diagnostic tests. This system has no access to your complete medical history and cannot diagnose any condition.'
  };
}

// ══════════════ ASSESSMENTS ══════════════
function initAssessments() {
  populatePatientSelects();
  document.getElementById('assContent').innerHTML='<div class="empty-state"><div class="ei">📋</div><h3>Select a patient</h3></div>';
}

async function loadAssessments(pid) {
  if (!pid) return;
  try {
    const list = await api.patientAssessments(pid);
    renderAssessments(list, pid);
  } catch(err) { toast(err.message,'error'); }
}

function renderAssessments(list, pid) {
  const el = document.getElementById('assContent');
  const btn = `<button class="btn-primary" onclick="startAss('${pid}')">➕ Start Assessment</button>`;
  if (!list.length) { el.innerHTML=`<div class="empty-state"><div class="ei">📋</div><h3>No assessments yet</h3><p>Start the first assessment</p><br>${btn}</div>`; return; }
  el.innerHTML = `<div style="margin-bottom:14px">${btn}</div>` +
    list.map(a=>`<div class="card mb-2">
      <div class="card-hdr">
        <div><h3>Assessment</h3><p style="font-size:12px;color:var(--text3)">${new Date(a.started_at).toLocaleString()}</p></div>
        <div style="display:flex;gap:8px;align-items:center">
          <span class="badge ${a.status==='ACQUIRE'?'badge-orange':a.status==='ASSESS'?'badge-blue':'badge-green'}">${a.status}</span>
          ${a.status==='ACQUIRE'?`<button class="btn-primary btn-sm" onclick="openAssModal('${a.id}')">Answer</button>`:''}
        </div>
      </div>
      <div class="card-body">
        ${a.summary?`<p style="font-size:13px;color:var(--text2)">${a.summary}</p>`:''}
        ${a.uncertainty_note?`<div class="uncertainty-block mt-1"><div class="ub-title">ℹ️ Note</div><div class="ub-text">${a.uncertainty_note}</div></div>`:''}
      </div>
    </div>`).join('');
}

async function startAss(pid) {
  try { await api.startAssessment(pid); toast('Assessment started','success'); loadAssessments(pid); } catch(err) { toast(err.message,'error'); }
}

function openAssModal(id) { document.getElementById('assId').value=id; openM('assModal'); }

async function submitAssessment(e) {
  e.preventDefault();
  const id = document.getElementById('assId').value;
  const answers = { symptom_duration:document.getElementById('ansDur').value, pain_level:document.getElementById('ansPain').value, symptom_description:document.getElementById('ansDesc').value };
  const meas = [{ type:document.getElementById('mType').value, value:parseFloat(document.getElementById('mVal').value)||null, unit:document.getElementById('mUnit').value }];
  try {
    await api.answerAssessment(id, answers);
    if (meas[0].value) await api.measureAssessment(id, meas);
    toast('Assessment completed','success');
    closeModal('assModal');
    const pid = document.getElementById('assPatSel').value;
    loadAssessments(pid);
  } catch(err) { toast(err.message,'error'); }
}

// ══════════════ MONITORING ══════════════
function initMonitoring() {
  populatePatientSelects();
  document.getElementById('monContent').innerHTML='<div class="empty-state"><div class="ei">📈</div><h3>Select a patient</h3></div>';
}

async function loadMonitoring(pid) {
  if (!pid) return;
  document.getElementById('monContent').innerHTML='<div style="text-align:center;padding:40px"><span class="spinner"></span></div>';
  try {
    const [trends, analysis] = await Promise.all([api.trends(pid), api.analyze(pid)]);
    renderMonitoring(trends, analysis);
  } catch(err) { toast(err.message,'error'); }
}

function renderMonitoring(trends, analysis) {
  const el = document.getElementById('monContent');
  const entries = Object.entries(trends.trends||{});
  if (!entries.length) { el.innerHTML='<div class="empty-state"><div class="ei">📈</div><h3>No data yet</h3><p>Record observations first</p></div>'; return; }

  const dirIcon = d => d==='increasing'?'📈':d==='decreasing'?'📉':'➡️';
  const dirBadge= d => d==='increasing'?'badge-orange':d==='decreasing'?'badge-blue':'badge-green';

  el.innerHTML = `
    <div class="uncertainty-block mb-2"><div class="ub-title">ℹ️ Research Note</div><div class="ub-text">${analysis.uncertainty_note}</div></div>
    <div class="card mb-2"><div class="card-hdr"><h3>📊 Analysis Summary</h3></div><div class="card-body">
      <p style="font-size:16px;font-weight:700;margin-bottom:8px">${analysis.summary}</p>
      ${analysis.concerns.length?`<ul style="padding-left:20px">${analysis.concerns.map(c=>`<li style="font-size:13px;color:var(--text2);margin-bottom:4px">${c}</li>`).join('')}</ul>`:'<p style="color:var(--text3);font-size:13px">No concerning trends detected based on available data.</p>'}
    </div></div>
    <div class="mon-grid">
      ${entries.map(([type,info])=>`
        <div class="mon-card">
          <div class="mc-header">
            <div><div class="mc-title">${VITAL_ICONS[type]||'📊'} ${type.replace(/_/g,' ')}</div><div style="font-size:11px;color:var(--text3)">${info.count} reading(s)</div></div>
            ${info.trend_direction?`<span class="badge ${dirBadge(info.trend_direction)}">${dirIcon(info.trend_direction)} ${info.trend_direction}</span>`:''}
          </div>
          <div class="mc-stats">
            <div class="mc-stat"><div class="mv">${info.latest}</div><div class="ml">Latest</div></div>
            <div class="mc-stat"><div class="mv">${info.mean}</div><div class="ml">Mean</div></div>
            <div class="mc-stat"><div class="mv">${info.stdev||'—'}</div><div class="ml">Std Dev</div></div>
          </div>
        </div>`).join('')}
    </div>`;
}

// ══════════════ HEALTH TIMELINE ══════════════
function initTimeline() {
  populatePatientSelects();
  document.getElementById('tlContent').innerHTML='<div class="empty-state"><div class="ei">🕐</div><h3>Select a patient</h3></div>';
}

async function loadTimeline(pid) {
  if (!pid) return;
  document.getElementById('tlContent').innerHTML='<div style="text-align:center;padding:40px"><span class="spinner"></span></div>';
  try {
    const [obs, assessments, alerts] = await Promise.all([
      api.getObservations(pid), api.patientAssessments(pid), api.listAlerts()
    ]);
    const patAlerts = alerts.filter(a=>a.patient_id===pid);
    renderTimeline(obs, assessments, patAlerts);
  } catch(err) { toast(err.message,'error'); }
}

function renderTimeline(obs, assessments, alerts) {
  const el = document.getElementById('tlContent');
  const events = [
    ...obs.map(o=>({ date:new Date(o.recorded_at), type:'obs', icon:'🩺', title:`${VITAL_ICONS[o.observation_type]||'📊'} ${o.observation_type.replace(/_/g,' ')}`, desc:`${o.value!==null?o.value+' '+(o.unit||''):o.value_text||'—'} · Source: ${o.source||'manual'}`, cls:'tl-obs' })),
    ...assessments.map(a=>({ date:new Date(a.started_at), type:'ass', icon:'📋', title:`Assessment — ${a.status}`, desc:a.summary||'Started', cls:'tl-ass' })),
    ...alerts.map(a=>({ date:new Date(a.created_at), type:'alert', icon:'⚠️', title:`Alert: ${a.severity}`, desc:a.message, cls:'tl-alert' })),
  ].sort((a,b)=>b.date-a.date);

  if (!events.length) { el.innerHTML='<div class="empty-state"><div class="ei">🕐</div><h3>No history yet</h3></div>'; return; }

  el.innerHTML = `<div class="card"><div class="card-hdr"><h3>📅 Health Timeline</h3><span style="font-size:12px;color:var(--text3)">${events.length} events</span></div>
    <div class="card-body">
      <div class="timeline">${events.map(ev=>`
        <div class="tl-item">
          <div class="tl-dot ${ev.cls}">${ev.icon}</div>
          <div class="tl-body">
            <div class="tl-title">${ev.title}</div>
            <div class="tl-time">${ev.date.toLocaleString()}</div>
            <div class="tl-desc">${ev.desc}</div>
          </div>
        </div>`).join('')}
      </div>
    </div>
  </div>`;
}

// ══════════════ WEARABLE ══════════════
function renderWearablePage() {}

function showWearableSetup(type) {
  const setups = {
    Fitbit: { title:'🎯 Fitbit Setup', steps: ['Visit <strong>dev.fitbit.com</strong> and register your app','Get OAuth2 access token','Open <code>wearable/wearable_bridge.py</code>','Set <code>provider = FitbitProvider("your_token")</code>','Set your PATIENT_ID and TOKEN (from /api/auth/token)','Run: <code>python wearable/wearable_bridge.py</code>'] },
    GoogleFit: { title:'🟢 Google Fit Setup', steps: ['Create a Google Cloud project','Enable Fitness API','Create OAuth2 credentials and get access token','Open <code>wearable/wearable_bridge.py</code>','Set <code>provider = GoogleFitProvider("your_token")</code>','Run: <code>python wearable/wearable_bridge.py</code>'] },
    BLE: { title:'📿 Bluetooth Smartwatch Setup', steps: ['Install bleak: <code>pip install bleak</code>','Find your watch Bluetooth MAC address','Open <code>wearable/wearable_bridge.py</code>','Set <code>provider = BLEWearableProvider("XX:XX:XX:XX:XX:XX")</code>','Ensure Bluetooth is enabled on your computer','Run: <code>python wearable/wearable_bridge.py</code>'] },
    Samsung: { title:'📳 Samsung Health Setup', steps: ['Requires Samsung Android SDK integration','Expose vitals data via local HTTP endpoint on Android','Set the endpoint URL in <code>SamsungHealthProvider</code>','Connect Android device to same network as backend','Run: <code>python wearable/wearable_bridge.py</code>'] },
  };
  const s = setups[type];
  document.getElementById('wearableSetupBody').innerHTML = `
    <h4 style="margin-bottom:14px">${s.title}</h4>
    <ol style="padding-left:20px">${s.steps.map(step=>`<li style="margin-bottom:10px;font-size:13px;color:var(--text2)">${step}</li>`).join('')}</ol>
    <div class="info-box mt-2">📁 All integration code is ready in <code>wearable/wearable_bridge.py</code>. No additional installation needed to run the mock simulation.</div>`;
  openM('wearableModal');
}

let mockInterval = null;
function startMockWearable() {
  if (mockInterval) { clearInterval(mockInterval); mockInterval=null; document.getElementById('wearableLiveBadge').style.display='none'; document.getElementById('wearableFeed').innerHTML='<div class="empty-state"><div class="ei">⌚</div><h3>Simulation stopped</h3></div>'; return; }
  document.getElementById('wearableLiveBadge').style.display='inline';
  toast('Mock wearable simulation started','success');
  const vitals = [
    {metric:'heart_rate',unit:'bpm',icon:'❤️',min:60,max:90},
    {metric:'oxygen_saturation',unit:'%',icon:'💨',min:96,max:99},
    {metric:'steps',unit:'steps',icon:'👟',min:50,max:200},
    {metric:'temperature',unit:'°C',icon:'🌡️',min:36.4,max:37.1},
  ];
  const pushReading = () => {
    const v = vitals[Math.floor(Math.random()*vitals.length)];
    const val = (v.min + Math.random()*(v.max-v.min)).toFixed(1);
    const reading = { icon:v.icon, metric:v.metric, value:val, unit:v.unit, time:new Date().toLocaleTimeString() };
    S.wearableReadings.unshift(reading);
    if (S.wearableReadings.length>8) S.wearableReadings.pop();
    renderWearableFeed();
  };
  pushReading();
  mockInterval = setInterval(pushReading, 3000);
}

function renderWearableFeed() {
  const el = document.getElementById('wearableFeed');
  el.innerHTML = S.wearableReadings.map(r=>`
    <div class="wearable-feed-item">
      <div class="wfi-left">
        <span class="wfi-icon">${r.icon}</span>
        <div><div class="wfi-name">${r.metric.replace(/_/g,' ')}</div><div class="wfi-time">${r.time}</div></div>
      </div>
      <div><div class="wfi-value">${r.value}</div><div class="wfi-unit">${r.unit}</div></div>
    </div>`).join('');
}

// ══════════════ SAFETY ══════════════
async function loadSafety() {
  try {
    const alerts = await api.listAlerts();
    S.alerts = alerts;
    populatePatientSelects();
    renderAlerts(alerts);
    const unack = alerts.filter(a=>!a.acknowledged).length;
    document.getElementById('alertBadge').textContent = unack;
    document.getElementById('alertBadge').style.display = unack?'inline':'none';
    document.getElementById('tbNotif').style.display = unack?'inline':'none';
  } catch(err) { toast(err.message,'error'); }
}

function renderAlerts(alerts) {
  const el = document.getElementById('alertsPanel');
  if (!alerts.length) { el.innerHTML='<div class="empty-state"><div class="ei">🛡️</div><h3>No alerts</h3><p>All clear</p></div>'; return; }
  const unack = alerts.filter(a=>!a.acknowledged);
  const ack   = alerts.filter(a=>a.acknowledged);
  el.innerHTML = `
    ${unack.length?`<div style="font-size:12px;font-weight:700;color:var(--danger);margin-bottom:8px">🔴 Open (${unack.length})</div>${unack.map(renderAlertCard).join('')}`:''}
    ${ack.length?`<div style="font-size:12px;font-weight:700;color:var(--text3);margin:12px 0 8px">✓ Acknowledged (${ack.length})</div>${ack.map(renderAlertCard).join('')}`:''}`;
}

function renderAlertCard(a) {
  return `<div class="alert-card ${a.severity==='CRITICAL'?'alert-card-crit':a.severity==='WARNING'?'alert-card-warn':'alert-card-info'}">
    <div class="ac-row">
      <span class="ac-icon">${a.severity==='CRITICAL'?'🚨':a.severity==='WARNING'?'⚠️':'ℹ️'}</span>
      <div style="flex:1">
        <div class="ac-msg">${a.message}</div>
        <div class="ac-time">${new Date(a.created_at).toLocaleString()} · Rule: ${a.rule_id||'—'}</div>
      </div>
      <div class="ac-actions">
        <span class="badge badge-${a.severity==='CRITICAL'?'red':a.severity==='WARNING'?'orange':'blue'}">${a.severity}</span>
        ${!a.acknowledged?`<button class="btn-success btn-sm" onclick="ackAlert('${a.id}')">✓ Ack</button>`:'<span class="badge badge-gray">Done</span>'}
      </div>
    </div>
  </div>`;
}

async function ackAlert(id) {
  try { await api.ackAlert(id); toast('Alert acknowledged','success'); loadSafety(); } catch(err) { toast(err.message,'error'); }
}

function addSafeRow() {
  const c = document.getElementById('safeFields');
  const row = document.createElement('div');
  row.className='safe-row';
  row.innerHTML=`<input class="finput safe-k" placeholder="e.g. heart_rate" style="flex:1"><input class="finput safe-v" type="number" placeholder="value" style="width:100px"><button type="button" class="del-btn" onclick="this.parentElement.remove()">✕</button>`;
  c.appendChild(row);
}

async function runSafety() {
  const pid = document.getElementById('safePatSel').value;
  if (!pid) { toast('Select a patient','warning'); return; }
  const data = {};
  document.querySelectorAll('.safe-row').forEach(row=>{
    const k=row.querySelector('.safe-k').value; const v=row.querySelector('.safe-v').value;
    if(k&&v) data[k]=parseFloat(v);
  });
  try {
    const r = await api.safetyCheck(pid, data);
    r.length===0 ? toast('✅ Safety check passed','success') : toast(`⚠️ ${r.length} alert(s) triggered!`,'warning');
    loadSafety();
  } catch(err) { toast(err.message,'error'); }
}

// ══════════════ GLOBAL SEARCH ══════════════
function globalSearchHandler() {
  const q = document.getElementById('globalSearch').value.toLowerCase();
  if (!q) return;
  if (S.patients.some(p=>p.name.toLowerCase().includes(q))) {
    goTo('patients');
    document.getElementById('patSearch').value = q;
    filterPatients();
  }
}

// ══════════════ QUICK ADD ══════════════
function openQuickAdd() { openM('quickModal'); }

// ══════════════ MODALS ══════════════
function openM(id)        { document.getElementById(id).classList.add('open'); }
function closeModal(id)   { document.getElementById(id).classList.remove('open'); }
document.addEventListener('click', e=>{ if(e.target.classList.contains('modal-bg')) e.target.classList.remove('open'); });

// ══════════════ BOOT ══════════════
document.addEventListener('DOMContentLoaded', ()=>{
  const token    = localStorage.getItem('token');
  const username = localStorage.getItem('username');
  // Always show auth page first — if token exists, pre-fill username but still show login
  document.getElementById('authPage').style.display  = 'flex';
  document.getElementById('appLayout').style.display = 'none';
  if (token && username) {
    // Pre-fill username for convenience but don't auto-login
    document.getElementById('loginUser').value = username;
    // Show a "welcome back" hint
    const hint = document.createElement('p');
    hint.style.cssText = 'text-align:center;font-size:12px;color:#6366f1;margin-top:8px;font-weight:500';
    hint.textContent = `Welcome back, ${username}! Enter your password to continue.`;
    document.getElementById('loginForm').appendChild(hint);
  }
});
