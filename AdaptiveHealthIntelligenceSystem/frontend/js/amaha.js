/* ═══════════════════════════════════════════
   AMAHA — Adaptive Health Intelligence
   Complete App Logic — PPT Aligned
═══════════════════════════════════════════ */

// ── STATE ──
const A = {
  user: null, token: null,
  patients: [], currentPid: null,
  alerts: [], lang: 'en',
  wearableTimer: null, wearableData: {},
  climate: null, selectedSymptoms: [],
  chatHistory: [], adaptiveState: null,
};

const UNITS = { heart_rate:'bpm', temperature:'°C', blood_pressure_systolic:'mmHg', blood_pressure_diastolic:'mmHg', oxygen_saturation:'%', weight:'kg', glucose:'mg/dL', steps:'steps', sleep_hours:'hrs', respiratory_rate:'br/min' };
const ICONS = { heart_rate:'❤️', temperature:'🌡️', blood_pressure_systolic:'🩸', blood_pressure_diastolic:'🩸', oxygen_saturation:'💨', weight:'⚖️', glucose:'🍬', steps:'👟', sleep_hours:'😴', respiratory_rate:'🫁', default:'📊' };

// ── MULTILINGUAL CONTENT ──
const LANG = {
  en: {
    heroTitle: 'Ask Amaha anything',
    heroSub: 'Upload a report, describe a symptom, or ask a health question — in your language.',
    askBtn: 'Ask Amaha AI',
    exploreTitle: 'Explore Health Topics',
    chatWelcome: 'What can I help you today?',
    chatLang: '🌐 Responding in: English',
    symTitle: 'Symptom Checker',
    symSub: 'Describe your symptoms for AI analysis',
    symQuickLabel: 'Quick select:',
    symptoms: ['Headache','Fever','Cough','Fatigue','Nausea','Vomiting','Diarrhoea','Chest Pain','Shortness of Breath','Dizziness','Back Pain','Joint Pain','Rash','Sore Throat','Runny Nose','Abdominal Pain','Palpitations','Weakness'],
    quickChips: ['What are symptoms of high BP?','How to improve sleep?','I have fever and cough','Heart health tips','Diabetes diet tips','I feel dizzy and weak'],
    watchTitle: 'Connect your smartwatch',
    watchSub: 'Fitbit · Google Fit · BLE · Samsung Health',
  },
  hi: {
    heroTitle: 'अमाहा से कुछ भी पूछें',
    heroSub: 'रिपोर्ट अपलोड करें, लक्षण बताएं, या स्वास्थ्य प्रश्न पूछें — अपनी भाषा में।',
    askBtn: 'अमाहा AI से पूछें',
    exploreTitle: 'स्वास्थ्य विषय खोजें',
    chatWelcome: 'आज मैं आपकी कैसे मदद कर सकता हूं?',
    chatLang: '🌐 उत्तर: हिंदी में',
    symTitle: 'लक्षण जांचक',
    symSub: 'AI विश्लेषण के लिए अपने लक्षण बताएं',
    symQuickLabel: 'जल्दी चुनें:',
    symptoms: ['सिरदर्द','बुखार','खांसी','थकान','जी मिचलाना','उल्टी','दस्त','सीने में दर्द','सांस लेने में तकलीफ','चक्कर','पीठ दर्द','जोड़ों का दर्द','दाने','गले में खराश','नाक बहना','पेट दर्द','घबराहट','कमज़ोरी'],
    quickChips: ['उच्च रक्तचाप के लक्षण?','नींद कैसे सुधारें?','मुझे बुखार और खांसी है','हृदय स्वास्थ्य सुझाव','मधुमेह आहार सुझाव','मुझे चक्कर और कमज़ोरी है'],
    watchTitle: 'अपनी स्मार्टवॉच जोड़ें',
    watchSub: 'फिटबिट · गूगल फिट · बीएलई · सैमसंग',
  },
  ur: {
    heroTitle: 'امہا سے کچھ بھی پوچھیں',
    heroSub: 'رپورٹ اپلوڈ کریں، علامات بیان کریں، یا صحت کا سوال پوچھیں — اپنی زبان میں۔',
    askBtn: 'امہا AI سے پوچھیں',
    exploreTitle: 'صحت کے موضوعات',
    chatWelcome: 'آج میں آپ کی کیسے مدد کر سکتا ہوں؟',
    chatLang: '🌐 جواب: اردو میں',
    symTitle: 'علامات چیکر',
    symSub: 'AI تجزیے کے لیے اپنی علامات بیان کریں',
    symQuickLabel: 'جلدی منتخب کریں:',
    symptoms: ['سر درد','بخار','کھانسی','تھکاوٹ','متلی','قے','اسہال','سینے میں درد','سانس لینے میں دشواری','چکر','کمر درد','جوڑوں کا درد','خارش','گلے میں خراش','ناک بہنا','پیٹ درد','دل کی دھڑکن','کمزوری'],
    quickChips: ['ہائی بی پی کی علامات؟','نیند کیسے بہتر کریں؟','مجھے بخار اور کھانسی ہے','دل کی صحت کے نکات','ذیابیطس کی خوراک','مجھے چکر اور کمزوری ہے'],
    watchTitle: 'اپنی اسمارٹ واچ جوڑیں',
    watchSub: 'فٹ بٹ · گوگل فٹ · بی ایل ای · سیمسنگ',
  },
  ar: {
    heroTitle: 'اسأل أماها أي شيء',
    heroSub: 'ارفع تقريراً، اوصف أعراضاً، أو اطرح سؤالاً صحياً — بلغتك.',
    askBtn: 'اسأل أماها AI',
    exploreTitle: 'استكشف المواضيع الصحية',
    chatWelcome: 'كيف يمكنني مساعدتك اليوم؟',
    chatLang: '🌐 الرد بالعربية',
    symTitle: 'فاحص الأعراض',
    symSub: 'صف أعراضك للتحليل بالذكاء الاصطناعي',
    symQuickLabel: 'اختر بسرعة:',
    symptoms: ['صداع','حمى','سعال','تعب','غثيان','قيء','إسهال','ألم صدر','ضيق تنفس','دوخة','ألم ظهر','ألم مفاصل','طفح جلدي','التهاب حلق','سيلان أنف','ألم بطن','خفقان','ضعف'],
    quickChips: ['أعراض ارتفاع ضغط الدم؟','كيف أحسن النوم؟','لدي حمى وسعال','نصائح صحة القلب','نظام غذائي للسكري','أشعر بدوار وضعف'],
    watchTitle: 'اربط ساعتك الذكية',
    watchSub: 'فيتبت · جوجل فت · BLE · سامسونج',
  },
  fr: {
    heroTitle: 'Demandez à Amaha',
    heroSub: 'Téléchargez un rapport, décrivez un symptôme, ou posez une question de santé — dans votre langue.',
    askBtn: 'Demander à Amaha AI',
    exploreTitle: 'Explorer les sujets de santé',
    chatWelcome: "Comment puis-je vous aider aujourd'hui?",
    chatLang: '🌐 Réponse en: Français',
    symTitle: 'Vérificateur de symptômes',
    symSub: 'Décrivez vos symptômes pour analyse IA',
    symQuickLabel: 'Sélection rapide:',
    symptoms: ['Maux de tête','Fièvre','Toux','Fatigue','Nausées','Vomissements','Diarrhée','Douleur thoracique','Essoufflement','Vertiges','Mal de dos','Douleur articulaire','Éruption','Mal de gorge','Nez qui coule','Douleur abdominale','Palpitations','Faiblesse'],
    quickChips: ['Symptômes hypertension?','Comment améliorer le sommeil?','Fièvre et toux','Conseils santé cardiaque','Régime diabète','Vertiges et faiblesse'],
    watchTitle: 'Connectez votre montre',
    watchSub: 'Fitbit · Google Fit · BLE · Samsung',
  },
  sw: {
    heroTitle: 'Uliza Amaha chochote',
    heroSub: 'Pakia ripoti, elezea dalili, au uliza swali la afya — kwa lugha yako.',
    askBtn: 'Uliza Amaha AI',
    exploreTitle: 'Chunguza Mada za Afya',
    chatWelcome: 'Naweza kukusaidia vipi leo?',
    chatLang: '🌐 Kujibu kwa: Kiswahili',
    symTitle: 'Kikagua Dalili',
    symSub: 'Elezea dalili zako kwa uchambuzi wa AI',
    symQuickLabel: 'Chagua haraka:',
    symptoms: ['Maumivu ya kichwa','Homa','Kikohozi','Uchovu','Kichefuchefu','Kutapika','Kuharisha','Maumivu ya kifua','Upungufu wa pumzi','Kizunguzungu','Maumivu ya mgongo','Maumivu ya viungo','Upele','Maumivu ya koo','Pua inayotiririka','Maumivu ya tumbo','Mapigo ya moyo','Udhaifu'],
    quickChips: ['Dalili za shinikizo la juu?','Jinsi ya kuboresha usingizi?','Nina homa na kikohozi','Vidokezo vya afya ya moyo','Lishe ya kisukari','Nahisi kizunguzungu na uchovu'],
    watchTitle: 'Unganisha saa yako ya smart',
    watchSub: 'Fitbit · Google Fit · BLE · Samsung',
  },
};

const CATEGORIES = [
  { icon:'🩸', name:'Blood & Heart', names:{hi:'रक्त और हृदय',ur:'خون اور دل',ar:'القلب والدم',fr:'Cœur & Sang',sw:'Moyo & Damu'}, desc:'BP, heart rate, glucose', query:'What are signs of high blood pressure and how to manage it?' },
  { icon:'🧠', name:'Mental Health', names:{hi:'मानसिक स्वास्थ्य',ur:'ذہنی صحت',ar:'الصحة النفسية',fr:'Santé Mentale',sw:'Afya ya Akili'}, desc:'Stress, anxiety, sleep', query:'How to manage stress and improve mental health?' },
  { icon:'💪', name:'Weight & Diet', names:{hi:'वज़न और आहार',ur:'وزن اور خوراک',ar:'الوزن والنظام الغذائي',fr:'Poids & Alimentation',sw:'Uzito & Lishe'}, desc:'BMI, nutrition, obesity', query:'What is healthy BMI and how to manage weight?' },
  { icon:'🦷', name:'Skin & Hair', names:{hi:'त्वचा और बाल',ur:'جلد اور بال',ar:'الجلد والشعر',fr:'Peau & Cheveux',sw:'Ngozi & Nywele'}, desc:'Acne, rash, hairfall', query:'Common skin problems and their remedies?' },
  { icon:'🩺', name:'Fever & Infection', names:{hi:'बुखार और संक्रमण',ur:'بخار اور انفیکشن',ar:'الحمى والعدوى',fr:'Fièvre & Infection',sw:'Homa & Maambukizi'}, desc:'Fever, cold, cough', query:'What to do when I have fever and body ache?' },
  { icon:'💊', name:'Diabetes', names:{hi:'मधुमेह',ur:'ذیابیطس',ar:'السكري',fr:'Diabète',sw:'Kisukari'}, desc:'Blood sugar, diet', query:'How to control blood sugar and manage diabetes?' },
  { icon:'🤰', name:'Women\'s Health', names:{hi:'महिला स्वास्थ्य',ur:'خواتین کی صحت',ar:'صحة المرأة',fr:'Santé Féminine',sw:'Afya ya Wanawake'}, desc:'Hormones, pregnancy', query:'Common women health issues and prevention?' },
  { icon:'🏃', name:'Energy & Activity', names:{hi:'ऊर्जा और गतिविधि',ur:'توانائی اور سرگرمی',ar:'الطاقة والنشاط',fr:'Énergie & Activité',sw:'Nguvu & Shughuli'}, desc:'Fatigue, exercise, sleep', query:'How to increase energy levels and reduce fatigue?' },
];

// ══ TOAST ══
function toast(msg, type='info') {
  const icons = {success:'✅',error:'❌',warning:'⚠️',info:'ℹ️'};
  const c = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type]}</span><span style="flex:1">${msg}</span><button class="toast-x" onclick="this.parentElement.remove()">×</button>`;
  c.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

// ══ AUTH ══
function switchTab(tab) {
  document.querySelectorAll('.atab').forEach(t=>t.classList.remove('active'));
  document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
  document.getElementById('loginForm').style.display   = tab==='login'    ? 'block':'none';
  document.getElementById('registerForm').style.display = tab==='register' ? 'block':'none';
}

async function doLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  btn.disabled=true; btn.innerHTML='<span class="spinner"></span> Signing in…';
  try {
    const r = await api.login(document.getElementById('loginUser').value, document.getElementById('loginPass').value);
    A.token = r.access_token;
    A.user  = document.getElementById('loginUser').value;
    localStorage.setItem('token', A.token);
    localStorage.setItem('username', A.user);
    startApp();
  } catch(err) { toast(err.message,'error'); }
  finally { btn.disabled=false; btn.innerHTML='Sign In'; }
}

async function doRegister(e) {
  e.preventDefault();
  if (document.getElementById('regPass').value !== document.getElementById('regPass2').value) { toast('Passwords do not match','error'); return; }
  const btn = document.getElementById('regBtn');
  btn.disabled=true; btn.innerHTML='<span class="spinner"></span> Creating…';
  try {
    await api.register(document.getElementById('regUser').value, document.getElementById('regPass').value);
    toast('Account created! Sign in now.','success');
    switchTab('login');
    document.getElementById('loginUser').value = document.getElementById('regUser').value;
  } catch(err) { toast(err.message,'error'); }
  finally { btn.disabled=false; btn.innerHTML='Create Account'; }
}

function logout() {
  localStorage.clear();
  A.user = null; A.token = null;
  if (A.wearableTimer) clearInterval(A.wearableTimer);
  document.getElementById('appRoot').style.display   = 'none';
  document.getElementById('authPage').style.display  = 'flex';
  toast('Signed out','info');
}

// ══ APP START ══
function startApp() {
  document.getElementById('authPage').style.display  = 'none';
  document.getElementById('appRoot').style.display   = 'flex';
  document.getElementById('tnAvatar').textContent    = (A.user||'U')[0].toUpperCase();
  document.getElementById('drawerAvatar').textContent = (A.user||'U')[0].toUpperCase();
  document.getElementById('drawerName').textContent  = A.user||'User';
  document.getElementById('profileAvatar').textContent = (A.user||'U')[0].toUpperCase();
  document.getElementById('profileName').textContent = A.user||'User';
  loadPatients().then(() => {
    goTo('home');
    fetchClimate();
  });
}

// ══ NAVIGATION ══
function goTo(page) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.dni, .bn').forEach(n=>n.classList.remove('active'));
  document.getElementById(`page-${page}`)?.classList.add('active');
  document.querySelectorAll(`[data-page="${page}"]`).forEach(n=>n.classList.add('active'));
  closeDrawer();
  if (page==='home')       renderHome();
  if (page==='chat')       renderChat();
  if (page==='patients')   renderPatients();
  if (page==='vitals')     initVitals();
  if (page==='symptoms')   initSymptoms();
  if (page==='monitoring') initMonitoring();
  if (page==='timeline')   initTimeline();
  if (page==='safety')     loadSafety();
  if (page==='wearable')   renderWearablePage();
  if (page==='profile')    renderProfile();
}

function toggleDrawer() {
  document.getElementById('drawer').classList.toggle('open');
  document.getElementById('drawerOverlay').classList.toggle('open');
}
function closeDrawer() {
  document.getElementById('drawer').classList.remove('open');
  document.getElementById('drawerOverlay').classList.remove('open');
}

// ══ LANGUAGE ══
function changeLanguage(lang) {
  A.lang = lang;
  applyLanguage();
  toast(lang === 'en' ? 'Language: English' : lang === 'hi' ? 'भाषा: हिंदी' : lang === 'ur' ? 'زبان: اردو' : lang === 'ar' ? 'اللغة: العربية' : lang === 'fr' ? 'Langue: Français' : 'Lugha: Kiswahili', 'info');
}

function t(key) { return (LANG[A.lang] || LANG.en)[key] || (LANG.en)[key] || key; }

function applyLanguage() {
  const L = LANG[A.lang] || LANG.en;
  safeSet('heroTitle', L.heroTitle);
  safeSet('heroSub', L.heroSub);
  safeSet('askBtnText', L.askBtn);
  safeSet('exploreTitle', L.exploreTitle);
  safeSet('chatWelcomeTitle', L.chatWelcome);
  safeSet('chatLangLabel', L.chatLang);
  safeSet('symTitle', L.symTitle);
  safeSet('symSub', L.symSub);
  safeSet('symQuickLabel', L.symQuickLabel);
  safeSet('watchTitle', L.watchTitle);
  safeSet('watchSub', L.watchSub);
  renderCategories();
  renderQuickChips();
  renderSymptomChips();
}

function safeSet(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

// ══ HOME ══
function renderHome() {
  renderCategories();
  renderQuickChips();
  applyLanguage();
  // Load wellness score for first patient
  if (A.patients.length) loadWellnessForHome(A.patients[0].id);
}

function renderCategories() {
  const grid = document.getElementById('categoriesGrid');
  if (!grid) return;
  grid.innerHTML = CATEGORIES.map(c => `
    <div class="cat-card" onclick="askCategory('${c.query.replace(/'/g,"\\'")}')">
      <div class="cat-icon">${c.icon}</div>
      <div class="cat-name">${A.lang !== 'en' && c.names?.[A.lang] ? c.names[A.lang] : c.name}</div>
      <div class="cat-desc">${c.desc}</div>
    </div>`).join('');
}

function askCategory(query) {
  goTo('chat');
  setTimeout(() => { document.getElementById('chatInput').value = query; sendMsg(); }, 300);
}

async function loadWellnessForHome(pid) {
  try {
    const obs = await api.getObservations(pid);
    const latest = {};
    obs.forEach(o => { if (o.value !== null && !latest[o.observation_type]) latest[o.observation_type] = o; });
    const ws = computeWellnessScore(latest);
    if (ws.score > 0) {
      const banner = document.getElementById('homewellness');
      if (banner) {
        banner.style.display = 'flex';
        document.getElementById('wbScore').textContent = ws.score;
        document.getElementById('wbLabel').textContent = ws.label;
        const circle = document.getElementById('wbCircle');
        const circ = 2 * Math.PI * 22;
        circle.style.stroke = ws.color;
        circle.setAttribute('stroke-dashoffset', circ - circ * (ws.score / 100));
      }
    }
  } catch {}
}

// ══ CLIMATE CONTEXT ══
async function fetchClimate() {
  try {
    navigator.geolocation?.getCurrentPosition(async pos => {
      const { latitude: lat, longitude: lon } = pos.coords;
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m&timezone=auto`;
      const r = await fetch(url);
      const data = await r.json();
      A.climate = data.current;
      renderClimateCard();
    }, () => renderClimateCardDefault());
  } catch { renderClimateCardDefault(); }
}

function renderClimateCard() {
  const c = A.climate;
  if (!c) return;
  const temp = c.temperature_2m;
  const hum  = c.relative_humidity_2m;
  const feel = c.apparent_temperature;
  const wind = c.wind_speed_10m;
  const heatAlert = temp > 35 || (temp > 30 && hum > 60);
  const html = `
    <div class="climate-card">
      <div class="cc-header">
        <span>🌤️</span><span class="cc-title">Climate Context</span>
        <span class="cc-badge">Context Engine</span>
      </div>
      <div class="cc-grid">
        <div class="cc-item"><div class="cc-val">${temp}°C</div><div class="cc-lbl">Temperature</div></div>
        <div class="cc-item"><div class="cc-val">${hum}%</div><div class="cc-lbl">Humidity</div></div>
        <div class="cc-item"><div class="cc-val">${feel}°C</div><div class="cc-lbl">Feels Like</div></div>
        <div class="cc-item"><div class="cc-val">${wind}</div><div class="cc-lbl">Wind km/h</div></div>
      </div>
      ${heatAlert ? `<div class="cc-alert">⚠️ High heat index — increased hydration and reduced outdoor activity recommended. Heart rate and BP readings interpreted in context.</div>` : ''}
    </div>`;
  const homeHero = document.querySelector('.home-hero');
  if (homeHero) {
    const existing = document.querySelector('.climate-card')?.parentElement;
    if (!existing) homeHero.insertAdjacentHTML('afterend', html);
  }
}

function renderClimateCardDefault() {
  const html = `
    <div class="climate-card" style="background:linear-gradient(135deg,#374151,#1f2937)">
      <div class="cc-header"><span>🌤️</span><span class="cc-title">Climate Context</span><span class="cc-badge">Enable location for context</span></div>
      <div style="font-size:12px;opacity:.8;margin-top:4px">Environmental context (temperature, humidity, heat index) helps interpret health risk in rural communities.</div>
    </div>`;
  const homeHero = document.querySelector('.home-hero');
  if (homeHero && !document.querySelector('.climate-card')) homeHero.insertAdjacentHTML('afterend', html);
}

// ══ CHAT — PPT ADAPTIVE LOOP ══
function renderChat() {
  renderQuickChips();
  applyLanguage();
}

function renderQuickChips() {
  const el = document.getElementById('quickChips');
  if (!el) return;
  const chips = t('quickChips') || LANG.en.quickChips;
  el.innerHTML = chips.map(c => `<button onclick="sendQuick('${c.replace(/'/g,"\\'")}')"> ${c}</button>`).join('');
}

function sendQuick(text) { document.getElementById('chatInput').value = text; sendMsg(); }
function chatKey(e) { if (e.key==='Enter') { e.preventDefault(); sendMsg(); } }

async function sendMsg() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';

  // Check if adaptive mode is active
  if (A.adaptiveState && A.adaptiveState.waitingForAnswer) {
    handleAdaptiveAnswer(text);
    return;
  }

  appendMsg('user', text);
  const typId = 'typ-'+Date.now();
  appendTyping(typId);

  try {
    const response = await generateAdaptiveResponse(text);
    document.getElementById(typId)?.remove();
    appendAIResponse(response);
  } catch {
    document.getElementById(typId)?.remove();
    appendAIResponse({ text: 'Something went wrong. Please try again.', confidence: 0, sources: [], uncertainty: '', riskLevel: 'monitor', adaptiveSteps: null });
  }
}

// ── Core: PPT Adaptive AI Loop ──
async function generateAdaptiveResponse(query) {
  const q = query.toLowerCase();

  // Step 1: Collect what is already known (from wearable + patient vitals)
  let knownData = {};
  if (A.currentPid) {
    try {
      const obs = await api.getObservations(A.currentPid);
      obs.forEach(o => { if (o.value !== null && !knownData[o.observation_type]) knownData[o.observation_type] = o.value; });
    } catch {}
  }
  // Add wearable live data
  if (A.wearableData.heart_rate) knownData.heart_rate = A.wearableData.heart_rate;
  if (A.wearableData.oxygen_saturation) knownData.oxygen_saturation = A.wearableData.oxygen_saturation;

  // Step 2: Check sufficiency
  const needsMoreInfo = isSymptomQuery(q);
  if (needsMoreInfo && !A.adaptiveState) {
    // Start adaptive questioning loop
    A.adaptiveState = { query, knownData, step: 1, answers: {} };
    const missingFields = identifyMissingInfo(q, knownData);

    if (missingFields.length > 0) {
      A.adaptiveState.waitingForAnswer = true;
      A.adaptiveState.currentQuestion = missingFields[0];
      return {
        text: `I can see you have: ${Object.keys(knownData).map(k=>`<strong>${k.replace(/_/g,' ')}: ${knownData[k]}</strong>`).join(', ') || 'no vitals recorded yet'}.<br><br>To give you the most accurate guidance, I need a bit more information.<br><br><strong>Question 1:</strong> ${missingFields[0].question}`,
        confidence: 0,
        sources: [],
        uncertainty: '',
        riskLevel: 'pending',
        adaptiveSteps: { known: Object.keys(knownData), missing: missingFields.map(m=>m.label), current: 0, total: missingFields.length },
        isAdaptive: true,
      };
    }
  }

  // Step 3+4: Fuse and assess with available data
  A.adaptiveState = null;
  return buildFullResponse(query, knownData, {});
}

function isSymptomQuery(q) {
  return ['pain','fever','cough','symptom','sick','weakness','dizzy','headache','chest','breath','ache','nausea','vomit','tired','fatigue','hurt'].some(k => q.includes(k));
}

function identifyMissingInfo(q, known) {
  const missing = [];
  if (!known.temperature && (q.includes('fever') || q.includes('cough') || q.includes('sick')))
    missing.push({ label:'temperature', question:'What is your current temperature? (If you have a thermometer, please check it)' });
  if (!known.heart_rate && (q.includes('chest') || q.includes('pain') || q.includes('dizzy') || q.includes('breath')))
    missing.push({ label:'heart_rate', question:'Do you know your current heart rate? (You can check your pulse or wearable device)' });
  if (!known.oxygen_saturation && (q.includes('breath') || q.includes('cough')))
    missing.push({ label:'spo2', question:'Do you have a pulse oximeter? What is your oxygen saturation (SpO₂)?'});
  if (!(q.includes('days') || q.includes('week') || q.includes('since') || q.includes('yesterday') || q.includes('hours') || q.includes('duration') || q.includes('long')))
    missing.push({ label:'duration', question:'How long have you had these symptoms? (e.g. 1 day, 3 days, 1 week)' });
  return missing.slice(0, 2); // Ask max 2 questions
}

function handleAdaptiveAnswer(answer) {
  const state = A.adaptiveState;
  state.answers[state.currentQuestion.label] = answer;
  state.waitingForAnswer = false;

  appendMsg('user', answer);

  // Build final response with collected answers
  A.adaptiveState = null;
  const typId = 'typ-'+Date.now();
  appendTyping(typId);
  setTimeout(() => {
    document.getElementById(typId)?.remove();
    const resp = buildFullResponse(state.query, state.knownData, state.answers);
    appendAIResponse(resp);
  }, 1000);
}

// ══ MULTILINGUAL KNOWLEDGE BASE ══
const ML_KB = {
  bp: {
    triggers: { en:['blood pressure','bp','hypertension','systolic','diastolic'], hi:['रक्तचाप','ब्लड प्रेशर','बीपी','हाइपरटेंशन'], ur:['بلڈ پریشر','بی پی','ہائی بلڈ','بلند فشار'], ar:['ضغط الدم','بيبي','ارتفاع الضغط'], fr:['tension','pression','hypertension','bp'], sw:['shinikizo la damu','bp','msongo wa damu'] },
    response: {
      en: (kd) => `<strong>Blood Pressure Reference Ranges:</strong><br>• Normal: &lt;120/80 mmHg ✅<br>• Elevated: 120-129/&lt;80 ⚠️<br>• High Stage 1: 130-139/80-89 🔴<br>• High Stage 2: ≥140/90 🚨<br><br><strong>Management:</strong> Reduce sodium, exercise 150 min/week, manage stress, take prescribed medication.<br>${kd.blood_pressure_systolic?`<br>Your recorded BP: <strong>${kd.blood_pressure_systolic} mmHg</strong> — ${kd.blood_pressure_systolic<=120?'✅ Normal':'⚠️ Elevated — monitor closely'}`:''}<br><br>⚠️ In hot/humid rural settings, BP can fluctuate — always read in climate context.`,
      hi: (kd) => `<strong>रक्तचाप के सामान्य स्तर:</strong><br>• सामान्य: 120/80 से कम ✅<br>• थोड़ा अधिक: 120-129/80 से कम ⚠️<br>• उच्च चरण 1: 130-139/80-89 🔴<br>• उच्च चरण 2: 140/90 या अधिक 🚨<br><br><strong>प्रबंधन:</strong> नमक कम करें, हफ्ते में 150 मिनट व्यायाम करें, तनाव कम करें, दवा लें।<br>${kd.blood_pressure_systolic?`<br>आपका दर्ज BP: <strong>${kd.blood_pressure_systolic} mmHg</strong> — ${kd.blood_pressure_systolic<=120?'✅ सामान्य':'⚠️ अधिक — ध्यान से देखें'}`:''}`,
      ur: (kd) => `<strong>بلڈ پریشر کی نارمل سطح:</strong><br>• نارمل: 120/80 سے کم ✅<br>• تھوڑا زیادہ: 120-129/80 سے کم ⚠️<br>• ہائی اسٹیج 1: 130-139/80-89 🔴<br>• ہائی اسٹیج 2: 140/90 یا اس سے زیادہ 🚨<br><br><strong>علاج:</strong> نمک کم کریں، ہفتے میں 150 منٹ ورزش کریں، تناؤ کم کریں۔<br>${kd.blood_pressure_systolic?`<br>آپ کا BP: <strong>${kd.blood_pressure_systolic} mmHg</strong> — ${kd.blood_pressure_systolic<=120?'✅ نارمل':'⚠️ زیادہ — نگرانی کریں'}`:''}`,
      ar: (kd) => `<strong>مستويات ضغط الدم الطبيعية:</strong><br>• طبيعي: أقل من 120/80 ✅<br>• مرتفع قليلاً: 120-129/أقل من 80 ⚠️<br>• مرتفع المرحلة 1: 130-139/80-89 🔴<br>• مرتفع المرحلة 2: 140/90 أو أكثر 🚨<br><br><strong>الإدارة:</strong> قلل الصوديوم، 150 دقيقة رياضة أسبوعياً، قلل التوتر، تناول الدواء الموصوف.<br>${kd.blood_pressure_systolic?`<br>ضغطك: <strong>${kd.blood_pressure_systolic} ملم زئبق</strong> — ${kd.blood_pressure_systolic<=120?'✅ طبيعي':'⚠️ مرتفع — راقب'}`: ''}`,
      fr: (kd) => `<strong>Références de Pression Artérielle:</strong><br>• Normale: &lt;120/80 mmHg ✅<br>• Élevée: 120-129/&lt;80 ⚠️<br>• Haute Stade 1: 130-139/80-89 🔴<br>• Haute Stade 2: ≥140/90 🚨<br><br><strong>Gestion:</strong> Réduire le sodium, exercice 150 min/semaine, gérer le stress, prendre les médicaments prescrits.<br>${kd.blood_pressure_systolic?`<br>Votre TA: <strong>${kd.blood_pressure_systolic} mmHg</strong> — ${kd.blood_pressure_systolic<=120?'✅ Normale':'⚠️ Élevée — surveiller'}`:''}`,
      sw: (kd) => `<strong>Viwango vya Shinikizo la Damu:</strong><br>• Kawaida: chini ya 120/80 ✅<br>• Juu kidogo: 120-129/chini ya 80 ⚠️<br>• Juu Hatua 1: 130-139/80-89 🔴<br>• Juu Hatua 2: 140/90 au zaidi 🚨<br><br><strong>Usimamizi:</strong> Punguza chumvi, mazoezi dakika 150/wiki, punguza msongo wa mawazo.<br>${kd.blood_pressure_systolic?`<br>BP yako: <strong>${kd.blood_pressure_systolic} mmHg</strong> — ${kd.blood_pressure_systolic<=120?'✅ Kawaida':'⚠️ Juu — fuatilia'}`:''}`,
    },
    confidence:88, sources:['WHO Hypertension Guidelines 2023','AHA/ACC 2023'], risk:'recheck'
  },
  fever: {
    triggers: { en:['fever','cough','cold','flu','sick','infection','weakness','temperature'], hi:['बुखार','खांसी','ज़ुकाम','बीमार','कमज़ोरी','तापमान'], ur:['بخار','کھانسی','زکام','بیمار','کمزوری'], ar:['حمى','سعال','زكام','مريض','ضعف'], fr:['fièvre','toux','rhume','malade','infection'], sw:['homa','kikohozi','mafua','mgonjwa','udhaifu'] },
    response: {
      en: (kd,extra) => `Based on your symptoms${extra.duration?` for <strong>${extra.duration}</strong>`:''}:<br><br>This may be a respiratory infection (viral/bacterial).<br><br><strong>Immediate steps:</strong><br>• Rest and drink 2-3 litres of water/day<br>• Paracetamol for fever management<br>• Monitor temperature every 4-6 hours<br>• Isolate to prevent spread<br>${kd.oxygen_saturation?`<br>Your SpO₂: <strong>${kd.oxygen_saturation}%</strong> — ${kd.oxygen_saturation>=95?'✅ Normal':'⚠️ Low — seek care urgently'}`:''}`,
      hi: (kd,extra) => `आपके लक्षणों के आधार पर${extra.duration?` जो <strong>${extra.duration}</strong> से हैं`:''}: <br><br>यह श्वसन संक्रमण हो सकता है।<br><br><strong>तुरंत करें:</strong><br>• आराम करें और दिन में 2-3 लीटर पानी पिएं<br>• बुखार के लिए पेरासिटामोल लें<br>• हर 4-6 घंटे में तापमान जांचें<br>• फैलाव रोकने के लिए अलग रहें<br>${kd.oxygen_saturation?`<br>आपकी SpO₂: <strong>${kd.oxygen_saturation}%</strong> — ${kd.oxygen_saturation>=95?'✅ सामान्य':'⚠️ कम — तुरंत डॉक्टर से मिलें'}`:''}`,
      ur: (kd,extra) => `آپ کی علامات کی بنیاد پر${extra.duration?` جو <strong>${extra.duration}</strong> سے ہیں`:''}: <br><br>یہ سانس کا انفیکشن ہو سکتا ہے۔<br><br><strong>فوری اقدامات:</strong><br>• آرام کریں اور دن میں 2-3 لیٹر پانی پیئیں<br>• بخار کے لیے پیراسیٹامول لیں<br>• ہر 4-6 گھنٹے میں درجہ حرارت چیک کریں<br>${kd.oxygen_saturation?`<br>آپ کی SpO₂: <strong>${kd.oxygen_saturation}%</strong> — ${kd.oxygen_saturation>=95?'✅ نارمل':'⚠️ کم — فوری طبی مدد لیں'}`:''}`,
      ar: (kd,extra) => `بناءً على أعراضك${extra.duration?` التي مضى عليها <strong>${extra.duration}</strong>`:''}:<br><br>قد يكون هذا عدوى تنفسية.<br><br><strong>الخطوات الفورية:</strong><br>• الراحة وشرب 2-3 لترات من الماء يومياً<br>• باراسيتامول لعلاج الحمى<br>• مراقبة درجة الحرارة كل 4-6 ساعات<br>• العزل لمنع الانتشار<br>${kd.oxygen_saturation?`<br>SpO₂: <strong>${kd.oxygen_saturation}%</strong> — ${kd.oxygen_saturation>=95?'✅ طبيعي':'⚠️ منخفض — اطلب الرعاية الطبية فوراً'}`:''}`,
      fr: (kd,extra) => `D'après vos symptômes${extra.duration?` depuis <strong>${extra.duration}</strong>`:''}:<br><br>Cela peut être une infection respiratoire.<br><br><strong>Mesures immédiates:</strong><br>• Repos et boire 2-3 litres d'eau/jour<br>• Paracétamol pour la fièvre<br>• Surveiller la température toutes les 4-6 heures<br>${kd.oxygen_saturation?`<br>SpO₂: <strong>${kd.oxygen_saturation}%</strong> — ${kd.oxygen_saturation>=95?'✅ Normal':'⚠️ Bas — consultez d'urgence'}`:''}`,
      sw: (kd,extra) => `Kulingana na dalili zako${extra.duration?` ambazo zimekuwepo <strong>${extra.duration}</strong>`:''}:<br><br>Hii inaweza kuwa maambukizi ya kupumua.<br><br><strong>Hatua za haraka:</strong><br>• Pumzika na kunywa lita 2-3 za maji kwa siku<br>• Paracetamol kwa ajili ya homa<br>• Angalia joto kila masaa 4-6<br>${kd.oxygen_saturation?`<br>SpO₂: <strong>${kd.oxygen_saturation}%</strong> — ${kd.oxygen_saturation>=95?'✅ Kawaida':'⚠️ Chini — tafuta msaada wa haraka'}`:''}`,
    },
    confidence:72, sources:['WHO IMCI Guidelines','NICE CKS Respiratory','BMJ Best Practice'], risk:'recheck'
  },
  heart: {
    triggers: { en:['heart','cardiac','chest','palpitation'], hi:['हृदय','दिल','सीना','धड़कन','घबराहट'], ur:['دل','سینہ','دھڑکن','قلب'], ar:['قلب','صدر','خفقان','ألم صدر'], fr:['cœur','poitrine','palpitation','cardiaque'], sw:['moyo','kifua','mapigo ya moyo'] },
    response: {
      en: (kd) => `<strong>⚠️ Chest/Heart symptoms need prompt evaluation.</strong><br><br>• Normal resting HR: 60-100 bpm${kd.heart_rate?` | Your HR: <strong>${kd.heart_rate} bpm</strong> — ${kd.heart_rate<=100?'✅ Normal':'⚠️ Elevated'}`:''}<br>• Mediterranean diet reduces cardiac risk by 30%<br>• 150 min/week exercise strengthens the heart<br>• No smoking — largest single modifiable risk<br><br><strong>🚨 Emergency care NOW if:</strong> Chest pain + left arm pain + sweating + breathlessness`,
      hi: (kd) => `<strong>⚠️ सीने/दिल के लक्षणों का तुरंत मूल्यांकन करें।</strong><br><br>• सामान्य हृदय गति: 60-100 bpm${kd.heart_rate?` | आपकी HR: <strong>${kd.heart_rate} bpm</strong> — ${kd.heart_rate<=100?'✅ सामान्य':'⚠️ अधिक'}`:''}<br>• भूमध्यसागरीय आहार हृदय रोग जोखिम 30% कम करता है<br>• धूम्रपान न करें<br><br><strong>🚨 तुरंत अस्पताल जाएं अगर:</strong> सीने में दर्द + बाएं हाथ में दर्द + पसीना + सांस लेने में तकलीफ`,
      ur: (kd) => `<strong>⚠️ سینے/دل کی علامات کا فوری جائزہ لیں۔</strong><br><br>• نارمل دل کی دھڑکن: 60-100 bpm${kd.heart_rate?` | آپ کی HR: <strong>${kd.heart_rate} bpm</strong> — ${kd.heart_rate<=100?'✅ نارمل':'⚠️ زیادہ'}`:''}<br>• بحیرہ روم کی غذا دل کا خطرہ 30% کم کرتی ہے<br>• سگریٹ نوشی ترک کریں<br><br><strong>🚨 فوری اسپتال جائیں اگر:</strong> سینے میں درد + بائیں بازو میں درد + پسینہ + سانس لینے میں مشکل`,
      ar: (kd) => `<strong>⚠️ أعراض القلب/الصدر تحتاج تقييماً فورياً.</strong><br><br>• معدل القلب الطبيعي: 60-100 نبضة/دقيقة${kd.heart_rate?` | معدلك: <strong>${kd.heart_rate}</strong> — ${kd.heart_rate<=100?'✅ طبيعي':'⚠️ مرتفع'}`:''}<br>• النظام الغذائي المتوسطي يقلل خطر القلب 30%<br><br><strong>🚨 اذهب للطوارئ فوراً إذا:</strong> ألم صدر + ألم ذراع يسرى + تعرق + ضيق تنفس`,
      fr: (kd) => `<strong>⚠️ Les symptômes cardiaques nécessitent une évaluation rapide.</strong><br><br>• FC normale: 60-100 bpm${kd.heart_rate?` | Votre FC: <strong>${kd.heart_rate} bpm</strong> — ${kd.heart_rate<=100?'✅ Normale':'⚠️ Élevée'}`:''}<br>• Régime méditerranéen réduit le risque cardiaque de 30%<br><br><strong>🚨 Urgence immédiate si:</strong> Douleur thoracique + bras gauche + sueurs + essoufflement`,
      sw: (kd) => `<strong>⚠️ Dalili za moyo/kifua zinahitaji tathmini ya haraka.</strong><br><br>• HR ya kawaida: 60-100 bpm${kd.heart_rate?` | HR yako: <strong>${kd.heart_rate} bpm</strong> — ${kd.heart_rate<=100?'✅ Kawaida':'⚠️ Juu'}`:''}<br>• Lishe ya Mediterranean inapunguza hatari ya moyo kwa 30%<br><br><strong>🚨 Nenda hospitali haraka kama:</strong> Maumivu ya kifua + mkono wa kushoto + jasho + upungufu wa pumzi`,
    },
    confidence:82, sources:['ACC/AHA Guidelines 2023','Lancet Cardiology','WHO CVD Prevention'], risk:'refer'
  },
  diabetes: {
    triggers: { en:['diabetes','glucose','sugar','insulin'], hi:['मधुमेह','शुगर','ग्लूकोज','इन्सुलिन'], ur:['ذیابیطس','شوگر','گلوکوز','انسولین'], ar:['سكري','جلوكوز','سكر','أنسولين'], fr:['diabète','glucose','sucre','insuline'], sw:['kisukari','sukari','glucose'] },
    response: {
      en: (kd) => `<strong>Blood Glucose Reference Ranges:</strong><br>• Fasting normal: 70-99 mg/dL ✅<br>• Prediabetes: 100-125 mg/dL ⚠️<br>• Diabetes: ≥126 mg/dL 🔴<br>${kd.glucose?`<br>Your glucose: <strong>${kd.glucose} mg/dL</strong> — ${kd.glucose<=99?'✅ Normal':kd.glucose<=125?'⚠️ Prediabetes range':'🔴 High — consult a healthcare worker'}`:''}<br><br><strong>Management:</strong> Low glycaemic index foods, regular exercise, weight management, monitoring.`,
      hi: (kd) => `<strong>रक्त शर्करा के सामान्य स्तर:</strong><br>• खाली पेट सामान्य: 70-99 mg/dL ✅<br>• प्रीडायबिटीज: 100-125 mg/dL ⚠️<br>• मधुमेह: 126 mg/dL या अधिक 🔴<br>${kd.glucose?`<br>आपकी शर्करा: <strong>${kd.glucose} mg/dL</strong> — ${kd.glucose<=99?'✅ सामान्य':kd.glucose<=125?'⚠️ प्रीडायबिटीज':'🔴 अधिक — स्वास्थ्य कार्यकर्ता से मिलें'}`:''}<br><br><strong>प्रबंधन:</strong> कम ग्लाइसेमिक इंडेक्स वाला आहार, नियमित व्यायाम।`,
      ur: (kd) => `<strong>خون کی شکر کی نارمل سطح:</strong><br>• خالی پیٹ نارمل: 70-99 mg/dL ✅<br>• پری ڈائبیٹس: 100-125 mg/dL ⚠️<br>• ذیابیطس: 126 mg/dL یا زیادہ 🔴<br>${kd.glucose?`<br>آپ کی شکر: <strong>${kd.glucose} mg/dL</strong> — ${kd.glucose<=99?'✅ نارمل':kd.glucose<=125?'⚠️ پری ڈائبیٹس':'🔴 زیادہ — صحت کارکن سے ملیں'}`:''}<br><br><strong>علاج:</strong> کم گلائسیمک انڈیکس خوراک، باقاعدہ ورزش۔`,
      ar: (kd) => `<strong>مستويات السكر في الدم:</strong><br>• صيام طبيعي: 70-99 mg/dL ✅<br>• ما قبل السكري: 100-125 mg/dL ⚠️<br>• سكري: ≥126 mg/dL 🔴<br>${kd.glucose?`<br>سكرك: <strong>${kd.glucose} mg/dL</strong> — ${kd.glucose<=99?'✅ طبيعي':kd.glucose<=125?'⚠️ ما قبل السكري':'🔴 مرتفع — راجع عامل الصحة'}`:''}<br><br><strong>الإدارة:</strong> أطعمة ذات مؤشر جلايسيمي منخفض، رياضة منتظمة.`,
      fr: (kd) => `<strong>Glycémie de référence:</strong><br>• Jeûne normale: 70-99 mg/dL ✅<br>• Prédiabète: 100-125 mg/dL ⚠️<br>• Diabète: ≥126 mg/dL 🔴<br>${kd.glucose?`<br>Votre glycémie: <strong>${kd.glucose} mg/dL</strong> — ${kd.glucose<=99?'✅ Normale':kd.glucose<=125?'⚠️ Prédiabète':'🔴 Élevée — consultez'}`:''}<br><br><strong>Gestion:</strong> Aliments à faible index glycémique, exercice régulier.`,
      sw: (kd) => `<strong>Viwango vya Sukari ya Damu:</strong><br>• Kawaida (njaa): 70-99 mg/dL ✅<br>• Prediabetes: 100-125 mg/dL ⚠️<br>• Kisukari: ≥126 mg/dL 🔴<br>${kd.glucose?`<br>Sukari yako: <strong>${kd.glucose} mg/dL</strong> — ${kd.glucose<=99?'✅ Kawaida':kd.glucose<=125?'⚠️ Prediabetes':'🔴 Juu — wasiliana na mhudumu wa afya'}`:''}<br><br><strong>Usimamizi:</strong> Vyakula vya index ya chini ya glycemic, mazoezi ya mara kwa mara.`,
    },
    confidence:84, sources:['ADA Standards 2024','IDF Atlas 2023','WHO Diabetes'], risk:'monitor'
  },
  sleep: {
    triggers: { en:['sleep','insomnia','tired','fatigue','exhausted','rest'], hi:['नींद','थकान','अनिद्रा','आराम'], ur:['نیند','تھکاوٹ','بے خوابی','آرام'], ar:['نوم','تعب','أرق','راحة'], fr:['sommeil','fatigue','insomnie','repos'], sw:['usingizi','uchovu','kukosa usingizi'] },
    response: {
      en: () => `<strong>Sleep Improvement Tips (Evidence-Based):</strong><br>• Consistent sleep/wake schedule daily<br>• Dark, cool room (18-20°C optimal)<br>• No screens 1 hour before bed<br>• Avoid caffeine after 2pm<br>• Regular exercise (not within 3 hours of bedtime)<br>• Deep breathing before sleep<br><br>Adults need <strong>7-9 hours</strong>. Poor sleep raises cardiovascular and diabetes risk.`,
      hi: () => `<strong>नींद सुधारने के उपाय:</strong><br>• रोज़ एक ही समय पर सोएं और उठें<br>• अंधेरे और ठंडे कमरे में सोएं (18-20°C)<br>• सोने से 1 घंटे पहले स्क्रीन बंद करें<br>• दोपहर 2 बजे के बाद कैफीन न लें<br>• नियमित व्यायाम करें<br><br>वयस्कों को <strong>7-9 घंटे</strong> नींद चाहिए। कम नींद से हृदय रोग और मधुमेह का खतरा बढ़ता है।`,
      ur: () => `<strong>نیند بہتر بنانے کے طریقے:</strong><br>• روزانہ ایک ہی وقت پر سوئیں اور اٹھیں<br>• اندھیرے اور ٹھنڈے کمرے میں سوئیں<br>• سونے سے 1 گھنٹہ پہلے اسکرین بند کریں<br>• دوپہر 2 بجے کے بعد کیفین نہ لیں<br><br>بالغوں کو <strong>7-9 گھنٹے</strong> نیند ضروری ہے۔`,
      ar: () => `<strong>نصائح لتحسين النوم:</strong><br>• جدول نوم منتظم يومياً<br>• غرفة مظلمة وباردة (18-20°م)<br>• لا شاشات قبل النوم بساعة<br>• تجنب الكافيين بعد الساعة 2 ظهراً<br>• تمارين منتظمة<br><br>البالغون يحتاجون <strong>7-9 ساعات</strong> نوم.`,
      fr: () => `<strong>Conseils pour améliorer le sommeil:</strong><br>• Horaire régulier chaque jour<br>• Chambre sombre et fraîche (18-20°C)<br>• Pas d'écrans 1h avant le coucher<br>• Éviter la caféine après 14h<br>• Exercice régulier<br><br>Les adultes ont besoin de <strong>7-9 heures</strong>.`,
      sw: () => `<strong>Vidokezo vya Kuboresha Usingizi:</strong><br>• Ratiba ya kulala/kuamka kila siku<br>• Chumba chenye giza na baridi<br>• Hakuna skrini saa moja kabla ya kulala<br>• Epuka kafeini baada ya saa 8 mchana<br><br>Watu wazima wanahitaji <strong>masaa 7-9</strong> ya usingizi.`,
    },
    confidence:83, sources:['Sleep Foundation 2024','NIH Sleep Research'], risk:'monitor'
  },
  dizzy: {
    triggers: { en:['dizzy','dizziness','vertigo','faint','lightheaded'], hi:['चक्कर','सिर घूमना','बेहोशी','कमज़ोरी'], ur:['چکر','سر گھومنا','بے ہوشی'], ar:['دوخة','دوار','إغماء'], fr:['vertiges','étourdissements','malaise'], sw:['kizunguzungu','kuzirai'] },
    response: {
      en: () => `Dizziness causes in rural/hot settings:<br><br>• <strong>Dehydration</strong> (most common) — drink water now<br>• <strong>Low blood pressure</strong> — especially on standing<br>• <strong>Low blood sugar</strong> — eat something<br>• <strong>Anaemia</strong> — low haemoglobin<br>• <strong>Inner ear</strong> (vertigo)<br>${A.climate&&A.climate.temperature_2m>32?`<br>⚠️ <strong>Climate Alert:</strong> Temp ${A.climate.temperature_2m}°C — heat dizziness is a risk. Drink water immediately.`:''}<br><br>Sit/lie down, drink water. If recurrent — visit a healthcare worker.`,
      hi: () => `ग्रामीण/गर्म क्षेत्रों में चक्कर के कारण:<br><br>• <strong>निर्जलीकरण</strong> (सबसे आम) — अभी पानी पिएं<br>• <strong>कम रक्तचाप</strong> — खड़े होने पर<br>• <strong>कम रक्त शर्करा</strong> — कुछ खाएं<br>• <strong>एनीमिया</strong> — कम हीमोग्लोबिन<br>${A.climate&&A.climate.temperature_2m>32?`<br>⚠️ <strong>मौसम चेतावनी:</strong> तापमान ${A.climate.temperature_2m}°C — गर्मी से चक्कर का खतरा। तुरंत पानी पिएं।`:''}<br><br>बैठ/लेट जाएं, पानी पिएं। बार-बार हो तो स्वास्थ्य कार्यकर्ता से मिलें।`,
      ur: () => `دیہی/گرم علاقوں میں چکر کی وجوہات:<br><br>• <strong>پانی کی کمی</strong> (سب سے عام) — ابھی پانی پیئیں<br>• <strong>کم بلڈ پریشر</strong> — کھڑے ہونے پر<br>• <strong>کم بلڈ شوگر</strong> — کچھ کھائیں<br>• <strong>خون کی کمی</strong><br>${A.climate&&A.climate.temperature_2m>32?`<br>⚠️ <strong>موسمی انتباہ:</strong> درجہ حرارت ${A.climate.temperature_2m}°C — گرمی سے چکر۔ فوری پانی پیئیں۔`:''}<br><br>بیٹھ/لیٹ جائیں، پانی پیئیں۔`,
      ar: () => `أسباب الدوخة في المناطق الريفية/الحارة:<br><br>• <strong>الجفاف</strong> (الأكثر شيوعاً) — اشرب الماء الآن<br>• <strong>انخفاض ضغط الدم</strong><br>• <strong>انخفاض السكر</strong> — تناول شيئاً<br>• <strong>فقر الدم</strong><br>${A.climate&&A.climate.temperature_2m>32?`<br>⚠️ <strong>تنبيه مناخي:</strong> الحرارة ${A.climate.temperature_2m}°م — خطر دوار الحرارة.`:''}<br><br>اجلس/استلقِ، اشرب ماءً. إذا تكررت — راجع عامل الصحة.`,
      fr: () => `Causes de vertiges en milieu rural/chaud:<br><br>• <strong>Déshydratation</strong> (plus fréquent) — boire de l'eau maintenant<br>• <strong>Hypotension</strong> — surtout en se levant<br>• <strong>Hypoglycémie</strong> — manger quelque chose<br>• <strong>Anémie</strong><br>${A.climate&&A.climate.temperature_2m>32?`<br>⚠️ Température ${A.climate.temperature_2m}°C — risque de vertiges liés à la chaleur.`:''}<br><br>S'asseoir/s'allonger, boire de l'eau.`,
      sw: () => `Sababu za kizunguzungu katika mazingira ya vijijini/joto:<br><br>• <strong>Upungufu wa maji</strong> (kawaida zaidi) — kunywa maji sasa<br>• <strong>Shinikizo la chini la damu</strong><br>• <strong>Sukari ya chini</strong> — kula kitu<br>• <strong>Upungufu wa damu</strong><br>${A.climate&&A.climate.temperature_2m>32?`<br>⚠️ Joto ${A.climate.temperature_2m}°C — hatari ya kizunguzungu cha joto.`:''}<br><br>Kaa/lala, kunywa maji.`,
    },
    confidence:68, sources:['WHO Dizziness Management','Rural Health Guidelines'], risk:'recheck'
  },
  nutrition: {
    triggers: { en:['nutrition','food','diet','eat','vitamin','mineral','water','hydration'], hi:['पोषण','खाना','आहार','विटामिन','पानी'], ur:['خوراک','غذا','وٹامن','پانی'], ar:['تغذية','طعام','غذاء','فيتامين','ماء'], fr:['nutrition','alimentation','manger','vitamine','eau'], sw:['lishe','chakula','vitamini','maji'] },
    response: {
      en: () => `<strong>Balanced Diet Principles:</strong><br>• Fruits & vegetables: 5+ portions daily<br>• Whole grains over refined carbs<br>• Lean protein: fish, legumes, eggs<br>• Healthy fats: olive oil, nuts<br>• Limit: processed food, added sugar, excess salt<br>• Water: 2-3 litres/day (more in hot climates)<br><br>Rural locally grown diverse foods are excellent. Focus on variety.`,
      hi: () => `<strong>संतुलित आहार के सिद्धांत:</strong><br>• फल और सब्जियां: रोज़ 5+ भाग<br>• साबुत अनाज चुनें<br>• प्रोटीन: मछली, दाल, अंडे<br>• स्वस्थ वसा: जैतून का तेल, मेवे<br>• सीमित करें: प्रोसेस्ड फूड, चीनी, नमक<br>• पानी: रोज़ 2-3 लीटर (गर्म मौसम में अधिक)<br><br>ग्रामीण क्षेत्र के स्थानीय खाद्य पदार्थ उत्कृष्ट पोषण प्रदान करते हैं।`,
      ur: () => `<strong>متوازن غذا کے اصول:</strong><br>• پھل اور سبزیاں: روزانہ 5+ حصے<br>• سالم اناج<br>• پروٹین: مچھلی، دالیں، انڈے<br>• صحت مند چکنائی: زیتون کا تیل، گری دار میوے<br>• محدود کریں: پراسیس شدہ کھانا، چینی، نمک<br>• پانی: روزانہ 2-3 لیٹر`,
      ar: () => `<strong>مبادئ الغذاء المتوازن:</strong><br>• الفواكه والخضروات: 5+ حصص يومياً<br>• الحبوب الكاملة<br>• البروتين: السمك، البقوليات، البيض<br>• الدهون الصحية: زيت الزيتون، المكسرات<br>• قلل: الأطعمة المصنعة، السكر، الملح<br>• الماء: 2-3 لترات يومياً`,
      fr: () => `<strong>Principes d'une alimentation équilibrée:</strong><br>• Fruits & légumes: 5+ portions/jour<br>• Céréales complètes<br>• Protéines maigres: poisson, légumineuses<br>• Graisses saines: huile d'olive, noix<br>• Limiter: aliments transformés, sucre, sel<br>• Eau: 2-3 litres/jour`,
      sw: () => `<strong>Kanuni za Lishe Bora:</strong><br>• Matunda na mboga: sehemu 5+ kila siku<br>• Nafaka nzima<br>• Protini: samaki, mikunde, mayai<br>• Mafuta bora: mafuta ya zeituni, karanga<br>• Punguza: chakula kilichosindikwa, sukari, chumvi<br>• Maji: lita 2-3 kwa siku`,
    },
    confidence:81, sources:['WHO Nutrition Guidelines 2023','FAO Rural Nutrition'], risk:'monitor'
  },
};

function buildFullResponse(query, knownData, collectedAnswers) {
  const q = query.toLowerCase();
  const all = { ...collectedAnswers };
  const lang = A.lang || 'en';

  // Find best matching topic
  let bestTopic = null, bestScore = 0;
  for (const [topic, data] of Object.entries(ML_KB)) {
    const triggers = data.triggers[lang] || data.triggers.en || [];
    const enTriggers = data.triggers.en || [];
    const allTriggers = [...new Set([...triggers, ...enTriggers])];
    const score = allTriggers.reduce((acc, t) => acc + (q.includes(t.toLowerCase()) ? 2 : 0), 0);
    if (score > bestScore) { bestScore = score; bestTopic = data; }
  }

  if (bestTopic && bestScore > 0) {
    const respFn = bestTopic.response[lang] || bestTopic.response.en;
    const text = respFn(knownData, all);
    const climateNote = A.climate ? getClimateNote(lang) : '';
    return {
      text: text + (climateNote ? `<br><br>${climateNote}` : ''),
      confidence: bestTopic.confidence + (Object.keys(all).length * 5),
      sources: bestTopic.sources,
      uncertainty: getUncertaintyNote(lang),
      riskLevel: bestTopic.risk,
    };
  }

  // Fallback — multilingual general response
  const fallbacks = {
    en: `I understand you're asking: <em>"${query}"</em><br><br><strong>General wellness principles:</strong><br>• Regular health check-ups<br>• Balanced diet with whole foods<br>• 150 minutes of moderate exercise weekly<br>• 7-9 hours sleep per night<br>• Drink 2-3 litres of water daily<br><br>For specific medical concerns, please consult a qualified healthcare professional.`,
    hi: `आप पूछ रहे हैं: <em>"${query}"</em><br><br><strong>सामान्य स्वास्थ्य सिद्धांत:</strong><br>• नियमित स्वास्थ्य जांच<br>• संतुलित आहार<br>• हफ्ते में 150 मिनट व्यायाम<br>• रात में 7-9 घंटे नींद<br>• रोज़ 2-3 लीटर पानी पिएं<br><br>विशेष चिकित्सा चिंताओं के लिए कृपया स्वास्थ्य कार्यकर्ता से मिलें।`,
    ur: `آپ پوچھ رہے ہیں: <em>"${query}"</em><br><br><strong>عام صحت کے اصول:</strong><br>• باقاعدہ صحت کی جانچ<br>• متوازن غذا<br>• ہفتے میں 150 منٹ ورزش<br>• رات کو 7-9 گھنٹے نیند<br>• روزانہ 2-3 لیٹر پانی<br><br>خاص طبی خدشات کے لیے صحت کارکن سے ملیں۔`,
    ar: `سؤالك: <em>"${query}"</em><br><br><strong>مبادئ الصحة العامة:</strong><br>• فحوصات صحية منتظمة<br>• نظام غذائي متوازن<br>• 150 دقيقة رياضة أسبوعياً<br>• 7-9 ساعات نوم<br>• 2-3 لترات ماء يومياً<br><br>للمخاوف الطبية المحددة، استشر عامل صحة مؤهلاً.`,
    fr: `Votre question: <em>"${query}"</em><br><br><strong>Principes généraux de santé:</strong><br>• Contrôles médicaux réguliers<br>• Alimentation équilibrée<br>• 150 minutes d'exercice/semaine<br>• 7-9 heures de sommeil<br>• 2-3 litres d'eau/jour<br><br>Pour des préoccupations médicales spécifiques, consultez un professionnel de santé.`,
    sw: `Swali lako: <em>"${query}"</em><br><br><strong>Kanuni za Afya Bora:</strong><br>• Ukaguzi wa afya wa mara kwa mara<br>• Lishe ya kutosha<br>• Dakika 150 za mazoezi/wiki<br>• Masaa 7-9 ya usingizi<br>• Lita 2-3 za maji kwa siku<br><br>Kwa maswala maalum ya kimatibabu, wasiliana na mhudumu wa afya.`,
  };
  return { text: fallbacks[lang]||fallbacks.en, confidence:30, sources:['WHO General Health Guidelines'], uncertainty: getUncertaintyNote(lang), riskLevel:'monitor' };
}

function getClimateNote(lang) {
  if (!A.climate) return '';
  const temp = A.climate.temperature_2m, hum = A.climate.relative_humidity_2m;
  if (temp <= 30 && hum <= 60) return '';
  const notes = {
    en: `🌡️ <strong>Climate Context:</strong> Current conditions (${temp}°C, ${hum}% humidity) may affect your symptoms. Stay hydrated and avoid prolonged sun exposure.`,
    hi: `🌡️ <strong>मौसम संदर्भ:</strong> वर्तमान स्थिति (${temp}°C, ${hum}% आर्द्रता) आपके लक्षणों को प्रभावित कर सकती है। पानी पीते रहें।`,
    ur: `🌡️ <strong>موسمی سیاق:</strong> موجودہ حالات (${temp}°C، ${hum}% نمی) آپ کی علامات کو متاثر کر سکتے ہیں۔ پانی پیتے رہیں۔`,
    ar: `🌡️ <strong>السياق المناخي:</strong> الظروف الحالية (${temp}°م، ${hum}% رطوبة) قد تؤثر على أعراضك. ابق رطباً.`,
    fr: `🌡️ <strong>Contexte climatique:</strong> Conditions actuelles (${temp}°C, ${hum}% humidité) peuvent affecter vos symptômes.`,
    sw: `🌡️ <strong>Muktadha wa Hali ya Hewa:</strong> Hali za sasa (${temp}°C, ${hum}% unyevu) zinaweza kuathiri dalili zako.`,
  };
  return notes[lang]||notes.en;
}

function getUncertaintyNote(lang) {
  const notes = {
    en: 'This is wellness guidance only. Not a diagnosis. Always consult a qualified healthcare professional for medical concerns.',
    hi: 'यह केवल स्वास्थ्य मार्गदर्शन है। यह निदान नहीं है। चिकित्सा चिंताओं के लिए हमेशा योग्य स्वास्थ्य पेशेवर से परामर्श लें।',
    ur: 'یہ صرف صحت کی رہنمائی ہے۔ یہ تشخیص نہیں ہے۔ طبی خدشات کے لیے ہمیشہ قابل صحت پیشہ ور سے مشورہ کریں۔',
    ar: 'هذا توجيه للعافية فقط، وليس تشخيصاً. استشر دائماً متخصصاً مؤهلاً للمخاوف الطبية.',
    fr: "Ceci est uniquement un guide de bien-être. Ce n'est pas un diagnostic. Consultez toujours un professionnel de santé qualifié.",
    sw: 'Hii ni mwongozo wa ustawi tu. Si utambuzi. Daima wasiliana na mtaalamu wa afya aliyehitimu kwa maswala ya kimatibabu.',
  };
  return notes[lang]||notes.en;
}

function appendMsg(role, text) {
  const msgs = document.getElementById('chatMsgs');
  const isUser = role === 'user';
  const div = document.createElement('div');
  div.className = `msg-row ${isUser ? 'user' : ''}`;
  div.innerHTML = `
    <div class="msg-av ${isUser ? 'msg-av-user' : 'msg-av-ai'}">${isUser ? (A.user||'U')[0].toUpperCase() : '+'}</div>
    <div class="msg-bubble ${isUser ? 'msg-user-bubble' : 'msg-ai-bubble'}">
      ${isUser ? text : `<p>${text}</p>`}
      <div class="msg-time">${new Date().toLocaleTimeString()}</div>
    </div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function appendAIResponse(resp) {
  const msgs = document.getElementById('chatMsgs');
  const cfClass = resp.confidence >= 70 ? 'cf-high' : resp.confidence >= 40 ? 'cf-med' : 'cf-low';
  const cfLabel = resp.confidence >= 70 ? 'High confidence' : resp.confidence >= 40 ? 'Moderate confidence' : 'Low confidence — consult a professional';

  // PPT Adaptive Loop Steps indicator
  const adaptiveHTML = resp.isAdaptive ? `
    <div class="adaptive-step">
      <div class="as-title">🔄 Adaptive Information Loop (from your PPT)</div>
      <div class="as-step-row">
        <span class="as-step done">1 Collect</span>
        <span class="as-step done">2 Check Sufficiency</span>
        <span class="as-step active">3 Adapt — Asking</span>
        <span class="as-step">4 Fuse</span>
        <span class="as-step">5 Assess</span>
        <span class="as-step">6 Monitor</span>
      </div>
    </div>` : resp.riskLevel ? `
    <div class="adaptive-step">
      <div class="as-title">🔄 Adaptive Loop Complete</div>
      <div class="as-step-row">
        <span class="as-step done">1 Collect</span>
        <span class="as-step done">2 Sufficiency</span>
        <span class="as-step done">3 Adapt</span>
        <span class="as-step done">4 Fuse</span>
        <span class="as-step done">5 Assess</span>
        <span class="as-step done">6 Monitor</span>
      </div>
    </div>` : '';

  // Risk Output (Monitor / Recheck / Refer from PPT safety slide)
  const riskHTML = resp.riskLevel && resp.riskLevel !== 'pending' ? buildRiskOutput(resp.riskLevel) : '';

  const sourcesHTML = resp.sources?.length ? `
    <div class="sources-block">
      <div class="sources-title">📚 Sources</div>
      ${resp.sources.map(s=>`<span class="source-chip">${s}</span>`).join('')}
    </div>` : '';

  const uncertaintyHTML = resp.uncertainty ? `
    <div class="uncertainty-block">
      <div class="ub-t">⚠️ Uncertainty Note</div>
      ${resp.uncertainty}
    </div>` : '';

  const confHTML = resp.confidence > 0 ? `
    <div class="conf-block">
      <div class="conf-row"><span>AI Confidence</span><span>${resp.confidence}%</span></div>
      <div class="conf-bar"><div class="conf-fill ${cfClass}" style="width:${resp.confidence}%"></div></div>
      <div class="conf-note">${cfLabel}</div>
    </div>` : '';

  const div = document.createElement('div');
  div.className = 'msg-row';
  div.innerHTML = `
    <div class="msg-av msg-av-ai">+</div>
    <div class="msg-bubble msg-ai-bubble" style="max-width:85%">
      <p>${resp.text}</p>
      ${adaptiveHTML}${riskHTML}${confHTML}${sourcesHTML}${uncertaintyHTML}
      <div class="msg-time">${new Date().toLocaleTimeString()}</div>
    </div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function buildRiskOutput(level) {
  const lang = A.lang || 'en';
  const configs = {
    monitor: {
      cls:'ro-monitor', icon:'🟢',
      title: { en:'Monitor — Normal', hi:'निगरानी — सामान्य', ur:'نگرانی — نارمل', ar:'مراقبة — طبيعي', fr:'Surveiller — Normal', sw:'Fuatilia — Kawaida' },
      body:  { en:'Continue routine monitoring. Keep tracking vitals and report changes. No immediate action required.', hi:'नियमित निगरानी जारी रखें। लक्षणों में बदलाव होने पर र��पोर्ट करें।', ur:'معمول کی نگرانی جاری رکھیں۔ تبدیلی پر رپورٹ کریں۔', ar:'استمر في المراقبة الروتينية. أبلغ عن أي تغييرات.', fr:'Continuez la surveillance de routine. Signalez tout changement.', sw:'Endelea kufuatilia. Ripoti mabadiliko yoyote.' }
    },
    recheck: {
      cls:'ro-recheck', icon:'🟡',
      title: { en:'Recheck — Warning', hi:'पुनः जांच — चेतावनी', ur:'دوبارہ جانچ — انتباہ', ar:'إعادة الفحص — تحذير', fr:'Revérifier — Avertissement', sw:'Angalia Tena — Onyo' },
      body:  { en:'Recheck after 24-48 hours. If symptoms worsen, seek professional evaluation at your nearest health facility.', hi:'24-48 घंटे बाद फिर जांचें। लक्षण बिगड़ने पर नजदीकी स्वास्थ्य सुविधा में जाएं।', ur:'24-48 گھنٹے بعد دوبارہ جانچیں۔ علامات بگڑنے پر قریبی صحت مرکز جائیں۔', ar:'أعد الفحص بعد 24-48 ساعة. إذا ساءت الأعراض، اطلب التقييم المهني.', fr:'Revérifier dans 24-48h. Si les symptômes empirent, consultez votre établissement de santé.', sw:'Angalia tena baada ya masaa 24-48. Dalili zikizidi, tafuta tathmini ya kitaalamu.' }
    },
    refer: {
      cls:'ro-refer', icon:'🔴',
      title: { en:'Refer — Seek Professional Care', hi:'रेफर — पेशेवर देखभाल लें', ur:'ریفر — پیشہ ورانہ نگہداشت لیں', ar:'إحالة — اطلب رعاية متخصصة', fr:'Référer — Consulter un professionnel', sw:'Peleka — Tafuta Huduma ya Kitaalamu' },
      body:  { en:'This requires professional evaluation. Please visit your nearest health worker or clinic. Do not delay if symptoms are severe.', hi:'इसके लिए पेशेवर मूल्यांकन आवश्यक है। कृपया नजदीकी स्वास्थ्य कार्यकर्ता के पास जाएं।', ur:'اس کے لیے پیشہ ورانہ جائزہ ضروری ہے۔ قریبی صحت کارکن یا کلینک میں جائیں۔', ar:'هذا يتطلب تقييماً متخصصاً. يرجى زيارة أقرب عامل صحة أو عيادة.', fr:'Cela nécessite une évaluation professionnelle. Rendez-vous chez le professionnel de santé le plus proche.', sw:'Hii inahitaji tathmini ya kitaalamu. Tafadhali tembelea mhudumu wa afya au kliniki iliyo karibu.' }
    },
  };
  const c = configs[level] || configs.monitor;
  return `<div class="risk-output"><div class="ro-header ${c.cls}">${c.icon} ${c.title[lang]||c.title.en}</div><div class="ro-body">${c.body[lang]||c.body.en}</div></div>`;
}

function appendTyping(id) {
  const msgs = document.getElementById('chatMsgs');
  const div = document.createElement('div');
  div.id = id; div.className = 'msg-row';
  div.innerHTML = `<div class="msg-av msg-av-ai">+</div><div class="msg-bubble msg-ai-bubble"><div class="typing"><div class="td"></div><div class="td"></div><div class="td"></div></div></div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

// ── Voice Input ──
let voiceRecognition = null;
function toggleVoice() {
  const btn = document.getElementById('voiceBtn');
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) { toast('Voice not supported in this browser. Try Chrome.','warning'); return; }
  if (voiceRecognition) {
    voiceRecognition.stop(); voiceRecognition = null;
    btn.classList.remove('active'); btn.textContent = '🎤'; return;
  }
  voiceRecognition = new SpeechRecognition();
  const langMap = { en:'en-US', hi:'hi-IN', ur:'ur-PK', ar:'ar-SA', fr:'fr-FR', sw:'sw-KE' };
  voiceRecognition.lang = langMap[A.lang] || 'en-US';
  voiceRecognition.continuous = false;
  voiceRecognition.interimResults = false;
  voiceRecognition.onresult = (e) => {
    const text = e.results[0][0].transcript;
    document.getElementById('chatInput').value = text;
    btn.classList.remove('active'); btn.textContent = '🎤'; voiceRecognition = null;
    toast('Voice captured: "'+text+'"','success');
  };
  voiceRecognition.onerror = () => { btn.classList.remove('active'); btn.textContent = '🎤'; voiceRecognition = null; };
  voiceRecognition.start();
  btn.classList.add('active'); btn.textContent = '🔴';
  toast('Listening… speak now','info');
}

function showVoiceInfo() {
  const langNames = { en:'English',hi:'Hindi',ur:'Urdu',ar:'Arabic',fr:'French',sw:'Swahili' };
  toast(`Voice active in ${langNames[A.lang]||'English'} — tap the 🎤 button to speak`,'info');
}
function showAttachOptions() { toast('File attachment coming in next version','info'); }

// ══ PATIENTS ══
async function loadPatients() {
  try {
    const r = await api.listPatients();
    A.patients = r.items;
    populateSelects();
  } catch {}
}

function renderPatients() {
  const list = document.getElementById('patList');
  if (!A.patients.length) { list.innerHTML='<div class="empty-state"><div class="ei">👥</div><h3>No patients yet</h3><p>Add your first patient</p></div>'; return; }
  list.innerHTML = A.patients.map(p=>`
    <div class="pat-card">
      <div class="pc-avatar">${p.name[0].toUpperCase()}</div>
      <div style="flex:1">
        <div class="pc-name">${p.name}</div>
        <div class="pc-info">${[p.age, p.sex, p.location].filter(Boolean).join(' · ')}</div>
        <span class="badge-${p.is_active?'green':'gray'}" style="margin-top:4px;display:inline-block">${p.is_active?'● Active':'○ Off'}</span>
      </div>
      <div class="pc-actions">
        <button class="btn-icon" onclick="quickViewPatient('${p.id}','${p.name}')">❤️</button>
        <button class="btn-icon" onclick="editPat('${p.id}')">✏️</button>
      </div>
    </div>`).join('');
}

function filterPats() {
  const q = document.getElementById('patSearch').value.toLowerCase();
  const list = document.getElementById('patList');
  list.innerHTML = A.patients.filter(p=>p.name.toLowerCase().includes(q)||(p.location||'').toLowerCase().includes(q))
    .map(p=>`<div class="pat-card"><div class="pc-avatar">${p.name[0].toUpperCase()}</div><div style="flex:1"><div class="pc-name">${p.name}</div><div class="pc-info">${[p.age,p.sex,p.location].filter(Boolean).join(' · ')}</div></div><button class="btn-icon" onclick="quickViewPatient('${p.id}','${p.name}')">❤️</button></div>`).join('');
}

function quickViewPatient(id, name) {
  A.currentPid = id;
  goTo('vitals');
  document.getElementById('vitPatSel').value = id;
  loadVitals(id);
}

function openAddPat() { document.getElementById('patModalTitle').textContent='Add Patient'; document.getElementById('editPid').value=''; document.getElementById('pName').value=''; document.getElementById('pAge').value=''; document.getElementById('pSex').value=''; document.getElementById('pLoc').value=''; document.getElementById('pContact').value=''; openM('patModal'); }
function editPat(id) {
  const p = A.patients.find(x=>x.id===id); if (!p) return;
  document.getElementById('patModalTitle').textContent='Edit Patient';
  document.getElementById('editPid').value=p.id; document.getElementById('pName').value=p.name||''; document.getElementById('pAge').value=p.age||''; document.getElementById('pSex').value=p.sex||''; document.getElementById('pLoc').value=p.location||''; document.getElementById('pContact').value=p.contact||'';
  openM('patModal');
}
async function savePat(e) {
  e.preventDefault();
  const id = document.getElementById('editPid').value;
  const data = { name:document.getElementById('pName').value, age:parseInt(document.getElementById('pAge').value)||null, sex:document.getElementById('pSex').value||null, location:document.getElementById('pLoc').value||null, contact:document.getElementById('pContact').value||null };
  try {
    id ? await api.updatePatient(id,data) : await api.createPatient(data);
    toast(id?'Patient updated':'Patient added','success');
    closeModal('patModal'); await loadPatients(); renderPatients();
  } catch(err) { toast(err.message,'error'); }
}

function populateSelects() {
  ['vitPatSel','monPatSel','tlPatSel','symPatSel','safePatSel'].forEach(id=>{
    const el = document.getElementById(id); if (!el) return;
    const cur = el.value;
    el.innerHTML = '<option value="">— Select patient —</option>' + A.patients.map(p=>`<option value="${p.id}">${p.name}</option>`).join('');
    if (cur) el.value = cur;
  });
}

// ══ VITALS ══
function initVitals() {
  populateSelects();
  if (A.currentPid) { document.getElementById('vitPatSel').value=A.currentPid; loadVitals(A.currentPid); }
  else document.getElementById('vitalsContent').innerHTML='<div class="empty-state"><div class="ei">❤️</div><h3>Select a patient</h3></div>';
}

async function loadVitals(pid) {
  if (!pid) return;
  A.currentPid = pid;
  try {
    const obs = await api.getObservations(pid);
    renderVitalsPage(obs);
  } catch(err) { toast(err.message,'error'); }
}

function renderVitalsPage(obs) {
  const el = document.getElementById('vitalsContent');
  if (!obs.length) { el.innerHTML='<div class="empty-state"><div class="ei">🩺</div><h3>No vitals recorded</h3><p>Tap + to add your first vital</p></div>'; return; }
  const latest = {};
  obs.forEach(o=>{ if(o.value!==null && !latest[o.observation_type]) latest[o.observation_type]=o; });
  const ws = computeWellnessScore(latest);
  const conflicts = detectConflicts(latest);
  const drifts = detectDrift(obs);

  let html = '';
  if (ws.score) html += renderWellnessBanner(ws);
  if (conflicts.length) html += `<div class="conflict-box"><div class="conflict-title">🔴 Multi-Signal Conflicts</div>${conflicts.map(c=>`<div class="conflict-item">⚡ ${c}</div>`).join('')}<div style="font-size:11px;color:var(--gray-500);margin-top:6px">Not a diagnosis — seek professional evaluation.</div></div>`;
  if (drifts.length) html += `<div class="drift-box"><div class="drift-title">📊 Baseline Drift Detected</div>${drifts.map(d=>`<div class="drift-row"><span>${ICONS[d.type]||'📊'} ${d.type.replace(/_/g,' ')}</span><span style="color:var(--orange)">${d.pct}% shift ↑</span></div>`).join('')}<div style="font-size:11px;color:var(--gray-500);margin-top:6px">Your personal baseline is shifting over time.</div></div>`;
  html += `<div class="vitals-mini-grid">${Object.values(latest).map(o=>renderVmCard(o)).join('')}</div>`;
  el.innerHTML = html;
}

function renderVmCard(o) {
  const q = o.quality_score||0;
  const qcls = q>=0.7?'vq-high':q>=0.4?'vq-med':'vq-low';
  const ql = q>=0.7?'High quality':q>=0.4?'Medium':'Low quality';
  return `<div class="vm-card"><div class="vm-icon">${ICONS[o.observation_type]||'📊'}</div><div class="vm-val">${o.value}<span class="vm-unit"> ${o.unit||''}</span></div><div class="vm-lbl">${o.observation_type.replace(/_/g,' ')}</div><span class="vm-qual ${qcls}">${ql}</span></div>`;
}

function openAddVital() {
  const pid = document.getElementById('vitPatSel')?.value || A.currentPid;
  if (!pid) { toast('Select a patient first','warning'); return; }
  document.getElementById('vitPid').value = pid;
  document.getElementById('vitalForm').reset();
  document.getElementById('vitPid').value = pid;
  document.getElementById('vitTime').value = new Date().toISOString().slice(0,16);
  openM('vitalModal');
}

function autoUnit() { document.getElementById('vitUnit').value = UNITS[document.getElementById('vitType').value]||''; }

async function saveVital(e) {
  e.preventDefault();
  const data = { patient_id:document.getElementById('vitPid').value, observation_type:document.getElementById('vitType').value, value:parseFloat(document.getElementById('vitValue').value)||null, unit:document.getElementById('vitUnit').value||null, source:document.getElementById('vitSource').value||'manual', recorded_at:new Date(document.getElementById('vitTime').value).toISOString() };
  try {
    await api.createObservation(data);
    toast('Vital recorded ✅','success');
    closeModal('vitalModal');
    loadVitals(data.patient_id);
  } catch(err) { toast(err.message,'error'); }
}

// ══ NOVEL: WELLNESS SCORE ══
function computeWellnessScore(latest) {
  const checks = { heart_rate:{v:latest.heart_rate?.value,min:60,max:100,w:20}, oxygen_saturation:{v:latest.oxygen_saturation?.value,min:95,max:100,w:25}, temperature:{v:latest.temperature?.value,min:36.1,max:37.2,w:20}, blood_pressure_systolic:{v:latest.blood_pressure_systolic?.value,min:90,max:120,w:20}, glucose:{v:latest.glucose?.value,min:70,max:100,w:15} };
  let total=0, weight=0, breakdown=[];
  for (const [k,c] of Object.entries(checks)) {
    if (c.v===undefined||c.v===null) continue;
    weight+=c.w;
    const inRange = c.v>=c.min&&c.v<=c.max;
    const score = inRange ? c.w : c.w*Math.max(0,1-Math.abs(c.v-(c.min+c.max)/2)/((c.max-c.min)));
    total+=score;
    breakdown.push({k,pct:Math.round((score/c.w)*100),inRange});
  }
  if (!weight) return {score:0,label:'No data',color:var_green,breakdown:[]};
  const pct=Math.round((total/weight)*100);
  return {score:pct,label:pct>=80?'Good Health':pct>=60?'Fair Health':pct>=40?'Needs Attention':'Seek Care',color:pct>=80?'#1a6b3c':pct>=60?'#d97706':pct>=40?'#f97316':'#dc2626',breakdown};
}
const var_green='#1a6b3c';

function renderWellnessBanner(ws) {
  const r=28, circ=2*Math.PI*r, dash=circ*(ws.score/100), gap=circ-dash;
  const pills = ws.breakdown.slice(0,4).map(b=>`<span class="wsb-pill">${b.k.replace(/_/g,' ')}: ${b.pct}%</span>`).join('');
  return `<div class="ws-banner">
    <div class="wsb-ring">
      <svg width="64" height="64" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="${r}" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="5"/>
        <circle cx="32" cy="32" r="${r}" fill="none" stroke="white" stroke-width="5" stroke-linecap="round" stroke-dasharray="${dash} ${gap}" transform="rotate(-90 32 32)"/>
      </svg>
      <div class="wsb-score">${ws.score}</div>
    </div>
    <div>
      <div class="wsb-label">${ws.label}</div>
      <div class="wsb-sub">Adaptive Wellness Score</div>
      <div class="wsb-pills">${pills}</div>
    </div>
  </div>`;
}

function detectConflicts(latest) {
  const c=[];
  const hr=latest.heart_rate?.value, temp=latest.temperature?.value, spo2=latest.oxygen_saturation?.value, bp=latest.blood_pressure_systolic?.value;
  if (hr>100&&temp>38&&spo2&&spo2<95) c.push('Elevated HR + fever + reduced SpO₂ — possible systemic infection or respiratory compromise.');
  if (hr>100&&bp&&bp<90) c.push('Tachycardia with low blood pressure — possible shock or dehydration. Urgent evaluation.');
  if (temp>38.5&&spo2&&spo2<93) c.push('High fever with significantly reduced oxygen saturation. Urgent care needed.');
  return c;
}

function detectDrift(obs) {
  const grouped={};
  obs.forEach(o=>{ if(o.value!==null){grouped[o.observation_type]=grouped[o.observation_type]||[];grouped[o.observation_type].push(o.value);}});
  const drifts=[];
  for(const [type,vals] of Object.entries(grouped)){
    if(vals.length<4) continue;
    const half=Math.floor(vals.length/2);
    const em=vals.slice(0,half).reduce((a,b)=>a+b,0)/half;
    const lm=vals.slice(half).reduce((a,b)=>a+b,0)/(vals.length-half);
    const pct=Math.abs((lm-em)/em)*100;
    if(pct>10) drifts.push({type,pct:pct.toFixed(1)});
  }
  return drifts;
}

// ══ SYMPTOM CHECKER ══
function initSymptoms() {
  populateSelects();
  renderSymptomChips();
  applyLanguage();
}

function renderSymptomChips() {
  const chips = document.getElementById('symChips');
  if (!chips) return;
  const list = t('symptoms') || LANG.en.symptoms;
  A.selectedSymptoms = [];
  chips.innerHTML = list.map(s=>`<button onclick="toggleSym(this,'${s}')">${s}</button>`).join('');
}

function toggleSym(btn, sym) {
  btn.classList.toggle('active');
  if (btn.classList.contains('active')) A.selectedSymptoms.push(sym);
  else A.selectedSymptoms = A.selectedSymptoms.filter(x=>x!==sym);
}

async function checkSymptoms() {
  const desc = document.getElementById('symDesc').value;
  const pain = document.getElementById('painSlider').value;
  const all  = [...A.selectedSymptoms, ...(desc?[desc]:[])];
  if (!all.length) { toast('Please describe or select symptoms','warning'); return; }

  const btn = document.getElementById('checkSympBtn');
  btn.disabled=true; btn.innerHTML='<span class="spinner"></span> Analysing…';
  await new Promise(r=>setTimeout(r,1000));

  const pid = document.getElementById('symPatSel').value;
  let knownData = {};
  if (pid) {
    try { const obs = await api.getObservations(pid); obs.forEach(o=>{if(o.value!==null&&!knownData[o.observation_type])knownData[o.observation_type]=o.value;}); } catch {}
    try { await api.startAssessment(pid); } catch {}
  }
  if (A.wearableData.heart_rate) knownData.heart_rate = A.wearableData.heart_rate;

  const q = all.join(' ').toLowerCase();
  const resp = buildFullResponse(all.join(', '), knownData, {pain_level: pain});

  document.getElementById('symResult').innerHTML = `
    <div class="sym-res-card">
      <div class="src-title">🩺 Analysis</div>
      <p style="font-size:13px;color:var(--gray-700);line-height:1.7">${resp.text}</p>
    </div>
    ${buildRiskOutput(resp.riskLevel)}
    <div class="sym-res-card">
      <div class="conf-block" style="border:none;padding:0">
        <div class="conf-row"><span>AI Confidence</span><span>${resp.confidence}%</span></div>
        <div class="conf-bar"><div class="conf-fill ${resp.confidence>=70?'cf-high':resp.confidence>=40?'cf-med':'cf-low'}" style="width:${resp.confidence}%"></div></div>
      </div>
      ${resp.uncertainty?`<div class="uncertainty-block mt-2"><div class="ub-t">⚠️ Limitations</div>${resp.uncertainty}</div>`:''}
    </div>`;

  btn.disabled=false; btn.innerHTML='🔍 Analyse Symptoms';
}

// ══ MONITORING ══
function initMonitoring() {
  populateSelects();
  document.getElementById('monContent').innerHTML='<div class="empty-state"><div class="ei">📈</div><h3>Select a patient</h3></div>';
}

async function loadMonitoring(pid) {
  if (!pid) return;
  document.getElementById('monContent').innerHTML='<div style="text-align:center;padding:30px"><span class="spinner" style="border-top-color:var(--green);border-color:var(--gray-200)"></span></div>';
  try {
    const [trends,analysis] = await Promise.all([api.trends(pid),api.analyze(pid)]);
    const entries = Object.entries(trends.trends||{});
    if (!entries.length) { document.getElementById('monContent').innerHTML='<div class="empty-state"><div class="ei">📈</div><h3>No data yet</h3><p>Record observations first</p></div>'; return; }
    document.getElementById('monContent').innerHTML = `
      <div style="padding:14px 16px;background:var(--green-pale);border-bottom:1px solid var(--green-light);font-size:13px;color:var(--green);font-weight:600">
        📊 ${analysis.summary || 'Heuristic analysis only. No clinical validation.'}
      </div>
      ${entries.map(([type,info])=>`
        <div class="mon-card">
          <div class="mc-top">
            <span class="mc-name">${ICONS[type]||'📊'} ${type.replace(/_/g,' ')}</span>
            ${info.trend_direction?`<span class="badge-trend ${info.trend_direction==='increasing'?'trend-up':info.trend_direction==='decreasing'?'trend-down':'trend-stable'}">${info.trend_direction==='increasing'?'📈':info.trend_direction==='decreasing'?'📉':'➡️'} ${info.trend_direction}</span>`:''}
          </div>
          <div class="mc-stats">
            <div class="mc-st"><div class="mc-v">${info.latest}</div><div class="mc-l">Latest</div></div>
            <div class="mc-st"><div class="mc-v">${info.mean}</div><div class="mc-l">Mean</div></div>
            <div class="mc-st"><div class="mc-v">${info.stdev||'—'}</div><div class="mc-l">Std Dev</div></div>
          </div>
        </div>`).join('')}
      <div style="padding:12px 16px;font-size:11px;color:var(--gray-400)">Research heuristics only. No trained model or clinical validation applied.</div>`;
  } catch(err) { toast(err.message,'error'); }
}

// ══ TIMELINE ══
function initTimeline() {
  populateSelects();
  document.getElementById('tlContent').innerHTML='<div class="empty-state"><div class="ei">🕐</div><h3>Select a patient</h3></div>';
}

async function loadTimeline(pid) {
  if (!pid) return;
  try {
    const [obs,assessments,allAlerts] = await Promise.all([api.getObservations(pid),api.patientAssessments(pid),api.listAlerts()]);
    const alerts = allAlerts.filter(a=>a.patient_id===pid);
    const events = [
      ...obs.map(o=>({date:new Date(o.recorded_at),type:'obs',icon:'🩺',title:`${ICONS[o.observation_type]||'📊'} ${o.observation_type.replace(/_/g,' ')}`,desc:`${o.value!==null?o.value+' '+(o.unit||''):o.value_text||'—'} · ${o.source||'manual'}`,cls:'tl-obs'})),
      ...assessments.map(a=>({date:new Date(a.started_at),type:'ass',icon:'📋',title:`Assessment — ${a.status}`,desc:a.summary||'Started',cls:'tl-ass'})),
      ...alerts.map(a=>({date:new Date(a.created_at),type:'alert',icon:'⚠️',title:`Alert: ${a.severity}`,desc:a.message,cls:'tl-alert'})),
    ].sort((a,b)=>b.date-a.date);
    document.getElementById('tlContent').innerHTML = events.length ? `<div class="tl-wrap">${events.map(ev=>`
      <div class="tl-item">
        <div class="tl-dot ${ev.cls}">${ev.icon}</div>
        <div class="tl-body"><div class="tl-title">${ev.title}</div><div class="tl-time">${ev.date.toLocaleString()}</div><div class="tl-desc">${ev.desc}</div></div>
      </div>`).join('')}</div>` :
      '<div class="empty-state"><div class="ei">🕐</div><h3>No history yet</h3></div>';
  } catch(err) { toast(err.message,'error'); }
}

// ══ WEARABLE ══
function renderWearablePage() {}
let watchSimRunning = false;

function toggleWatchSim() {
  if (watchSimRunning) {
    clearInterval(A.wearableTimer); A.wearableTimer=null; watchSimRunning=false;
    document.getElementById('wlcStatus').textContent='● Disconnected'; document.getElementById('wlcStatus').className='wlc-status';
    document.getElementById('watchSimBtn').textContent='▶ Start Simulation';
    toast('Watch simulation stopped','info');
  } else {
    watchSimRunning=true;
    document.getElementById('wlcStatus').textContent='● LIVE'; document.getElementById('wlcStatus').className='wlc-status live';
    document.getElementById('watchSimBtn').textContent='⏹ Stop Simulation';
    toast('Watch simulation started — vitals streaming','success');
    updateWatchVitals();
    A.wearableTimer = setInterval(updateWatchVitals, 3000);
  }
}

function updateWatchVitals() {
  const hr = Math.round(65 + Math.random()*20);
  const spo2 = (97 + Math.random()*2).toFixed(1);
  const steps = Math.round(Math.random()*300);
  const temp = (36.5 + Math.random()*0.6).toFixed(1);
  A.wearableData = { heart_rate:hr, oxygen_saturation:parseFloat(spo2), steps, temperature:parseFloat(temp) };
  document.getElementById('wv-hr').textContent    = `${hr} bpm`;
  document.getElementById('wv-spo2').textContent  = `${spo2}%`;
  document.getElementById('wv-steps').textContent = `${steps}`;
  document.getElementById('wv-temp').textContent  = `${temp}°C`;
  // Update home strip
  safeSet('watchTitle','⌚ Watch Connected — Live data streaming');
  safeSet('watchSub', `HR: ${hr}bpm · SpO₂: ${spo2}% · Steps: ${steps}`);
}

function showDeviceSetup(type) {
  const setups = {
    Fitbit:{title:'📱 Fitbit Setup',steps:['Visit dev.fitbit.com and register your app','Get OAuth2 access token','Open wearable/wearable_bridge.py','Set provider = FitbitProvider("your_token")','Set your PATIENT_ID and TOKEN','Run: python wearable/wearable_bridge.py']},
    GoogleFit:{title:'🟢 Google Fit / Wear OS',steps:['Create Google Cloud project','Enable Fitness API','Get OAuth2 token','Set provider = GoogleFitProvider("your_token")','Run: python wearable/wearable_bridge.py']},
    BLE:{title:'📿 Bluetooth Smartwatch',steps:['Install bleak: pip install bleak','Find your watch MAC address','Set provider = BLEWearableProvider("XX:XX:XX:XX:XX:XX")','Ensure Bluetooth is enabled','Run: python wearable/wearable_bridge.py']},
    Samsung:{title:'📳 Samsung Health',steps:['Requires Samsung Android SDK','Expose vitals via local HTTP endpoint','Set endpoint in SamsungHealthProvider','Run: python wearable/wearable_bridge.py']},
    Apple:{title:'🍎 Apple Watch / HealthKit',steps:['Requires iOS HealthKit permission','Build iOS bridge app that exposes local HTTP endpoint','Connect to HealthKit data sources','Forward readings to backend via wearable_bridge.py']},
  };
  const s = setups[type];
  if (!s) return;
  document.getElementById('deviceModalTitle').textContent = s.title;
  document.getElementById('deviceModalBody').innerHTML = `<ol style="padding-left:18px">${s.steps.map(step=>`<li style="margin-bottom:10px;font-size:13px;color:var(--gray-700)">${step}</li>`).join('')}</ol><div class="info-box">All integration code is in wearable/wearable_bridge.py — ready to use when you have a device.</div>`;
  openM('deviceModal');
}

// ══ SAFETY ══
async function loadSafety() {
  try {
    const alerts = await api.listAlerts();
    A.alerts = alerts;
    populateSelects();
    const unack = alerts.filter(a=>!a.acknowledged);
    document.getElementById('alertBadge').textContent = unack.length;
    document.getElementById('alertBadge').style.display = unack.length ? 'inline':'none';
    const el = document.getElementById('alertsList');
    if (!alerts.length) { el.innerHTML='<div class="empty-state" style="padding:20px"><div class="ei">🛡️</div><h3>No alerts</h3><p>All clear</p></div>'; return; }
    el.innerHTML = alerts.map(a=>`
      <div class="alert-card-mobile acm-${a.severity==='CRITICAL'?'crit':a.severity==='WARNING'?'warn':'info'}">
        <div class="acm-top"><span class="acm-icon">${a.severity==='CRITICAL'?'🚨':'⚠️'}</span><span class="acm-msg">${a.message}</span>${!a.acknowledged?`<button onclick="ackAlert('${a.id}')" style="background:var(--green);color:white;border:none;padding:4px 10px;border-radius:6px;font-size:11px;cursor:pointer">✓ Ack</button>`:'<span style="font-size:11px;color:var(--gray-400)">✓ Done</span>'}</div>
        <div class="acm-time">${new Date(a.created_at).toLocaleString()} · ${a.severity}</div>
      </div>`).join('');
  } catch(err) { toast(err.message,'error'); }
}

async function ackAlert(id) {
  try { await api.ackAlert(id); toast('Alert acknowledged','success'); loadSafety(); } catch(err) { toast(err.message,'error'); }
}

function addSafeRow() {
  const c = document.getElementById('safeFields');
  const row = document.createElement('div'); row.className='safe-row';
  row.innerHTML=`<input class="finput safe-k" placeholder="e.g. heart_rate" style="flex:1"><input class="finput safe-v" type="number" placeholder="value" style="width:90px"><button class="del-btn" onclick="this.parentElement.remove()">✕</button>`;
  c.appendChild(row);
}

async function runSafety() {
  const pid = document.getElementById('safePatSel').value;
  if (!pid) { toast('Select a patient','warning'); return; }
  const data={};
  document.querySelectorAll('.safe-row').forEach(row=>{const k=row.querySelector('.safe-k').value;const v=row.querySelector('.safe-v').value;if(k&&v)data[k]=parseFloat(v);});
  try {
    const r = await api.safetyCheck(pid,data);
    r.length===0 ? toast('✅ Safety check passed','success') : toast(`⚠️ ${r.length} alert(s) triggered!`,'warning');
    loadSafety();
  } catch(err) { toast(err.message,'error'); }
}

// ══ PROFILE ══
function renderProfile() {}

// ══ MODALS ══
function openM(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
document.addEventListener('click', e => { if (e.target.classList.contains('modal-bg')) e.target.classList.remove('open'); });

// ══ BOOT ══
document.addEventListener('DOMContentLoaded', () => {
  // Show splash for 1.5 seconds then show login
  function showLogin() {
    const splash = document.getElementById('splashScreen');
    const auth   = document.getElementById('authPage');
    if (splash) { splash.style.opacity = '0'; splash.style.transition = 'opacity 0.4s'; setTimeout(() => { splash.style.display = 'none'; }, 400); }
    const token    = localStorage.getItem('token');
    const username = localStorage.getItem('username');
    if (token && username) {
      A.token = token; A.user = username;
      document.getElementById('loginUser').value = username;
      const hint = document.createElement('p');
      hint.style.cssText = 'text-align:center;font-size:12px;color:#1a6b3c;margin-top:8px;font-weight:500';
      hint.textContent = `Welcome back, ${username}! Enter your password to continue.`;
      const lf = document.getElementById('loginForm');
      if (lf && !lf.querySelector('.welcome-hint')) { hint.className='welcome-hint'; lf.appendChild(hint); }
    }
    if (auth) auth.style.display = 'flex';
  }
  setTimeout(showLogin, 1500);
});
