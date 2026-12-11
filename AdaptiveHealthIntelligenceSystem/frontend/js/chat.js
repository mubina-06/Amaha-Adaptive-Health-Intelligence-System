/* ═══════════════════════════════════════════════════
   Amaha — Persistent LLM Chat
   Full conversation memory across sessions via DB.
   RNN-inspired rolling compression on the backend.
═══════════════════════════════════════════════════ */

// ── State ──
let chatLang        = 'en';
let chatConvId      = String(Date.now());
let ttsEnabled      = false;
let voiceListening  = false;
let speechRec       = null;
let attachedImages  = [];  // Array to hold base64 images

// ── Language config ──
const LANG_CFG = {
  en: { name: 'English',    voice: 'en-US', placeholder: 'Ask me anything about your health…'           },
  hi: { name: 'हिंदी',      voice: 'hi-IN', placeholder: 'अपना स्वास्थ्य प्रश्न टाइप करें…'           },
  te: { name: 'తెలుగు',     voice: 'te-IN', placeholder: 'మీ ఆరోగ్య ప్రశ్న టైప్ చేయండి…'             },
  ur: { name: 'اردو',       voice: 'ur-PK', placeholder: 'اپنا صحت کا سوال ٹائپ کریں…'               },
  ar: { name: 'العربية',    voice: 'ar-SA', placeholder: 'اكتب سؤالك الصحي هنا…'                       },
  fr: { name: 'Français',   voice: 'fr-FR', placeholder: 'Posez votre question de santé…'               },
  sw: { name: 'Kiswahili',  voice: 'sw-KE', placeholder: 'Andika swali lako la afya hapa…'              },
};

const WELCOME = {
  en: "Hey! I'm Amaha, your personal health assistant. I remember everything you've told me across our conversations — your name, health concerns, vitals, and more. What's on your mind today?",
  hi: "नमस्ते! मैं अमाहा हूं। मुझे हमारी पिछली सभी बातचीत याद है। आज क्या जानना है?",
  te: "నమస్కారం! నేను అమాహా. మన మునుపటి సంభాషణలన్నీ నాకు గుర్తున్నాయి. ఈ రోజు ఏమి అడగాలనుకుంటున్నారు?",
  ur: "السلام علیکم! میں امہا ہوں۔ مجھے ہماری تمام پچھلی گفتگو یاد ہے۔ آج کیا جاننا ہے؟",
  ar: "مرحباً! أنا أماها، وأتذكر كل محادثاتنا السابقة. ماذا تريد اليوم؟",
  fr: "Bonjour! Je suis Amaha et je me souviens de toutes nos conversations. Qu'est-ce qui vous préoccupe aujourd'hui?",
  sw: "Habari! Mimi ni Amaha. Nakumbuka mazungumzo yetu yote ya awali. Unataka kujua nini leo?",
};

// ════════════ INIT ════════════
function initChat() {
  loadConversations();          // populate sidebar from DB
  if (window.speechSynthesis) window.speechSynthesis.getVoices();
}

// ════════════ LOAD PAST CONVERSATIONS FROM DB ════════════
async function loadConversations() {
  const ch = document.getElementById('chatHistory');
  if (!ch) return;
  try {
    const r = await apiChat('GET', '/api/chat/conversations');
    const list = r.conversations || [];
    if (!list.length) {
      startNewConversation();
      return;
    }
    ch.innerHTML = '';
    list.forEach((c, i) => {
      const el = document.createElement('div');
      el.className = 'chat-hist-item' + (i === 0 ? ' active' : '');
      el.dataset.cid = c.conversation_id;
      el.title = c.preview;
      el.innerHTML = `<span class="chi-preview">${c.preview.substring(0, 36)}…</span>
        <button class="chi-del" onclick="deleteConversation('${c.conversation_id}',event)" title="Delete">×</button>`;
      el.addEventListener('click', () => openConversation(c.conversation_id));
      ch.appendChild(el);
    });
    // Open the most recent conversation
    openConversation(list[0].conversation_id);
  } catch (e) {
    console.warn('Could not load conversations:', e);
    startNewConversation();
  }
}

async function openConversation(convId) {
  chatConvId = convId;

  // Highlight in sidebar
  document.querySelectorAll('.chat-hist-item').forEach(el => {
    el.classList.toggle('active', el.dataset.cid === convId);
  });

  // Load messages from DB
  const msgs = document.getElementById('chatMessages');
  if (!msgs) return;
  msgs.innerHTML = '';

  try {
    const r = await apiChat('GET', `/api/chat/history/${convId}`);
    const history = r.messages || [];

    if (!history.length) {
      renderWelcome();
      return;
    }

    // Show memory summary banner if present
    if (r.memory_summary) {
      const banner = document.createElement('div');
      banner.className = 'memory-banner';
      banner.innerHTML = `<span>🧠</span> <em>Earlier context summarised in memory</em>`;
      msgs.appendChild(banner);
    }

    // Render stored messages
    history.forEach(m => {
      const images = m.images && m.images.length > 0 ? m.images : [];
      if (m.role === 'user') appendUserBubble(m.content, false, images);
      else if (m.role === 'assistant') appendAIBubble(m.content, false);
    });

    msgs.scrollTop = msgs.scrollHeight;
  } catch (e) {
    renderWelcome();
  }

  // Show quick chips only on empty conversations
  const chips = document.getElementById('quickChips');
  if (chips) chips.style.display = 'none';
}

function startNewConversation() {
  chatConvId = String(Date.now());
  const msgs = document.getElementById('chatMessages');
  if (msgs) msgs.innerHTML = '';
  renderWelcome();

  // Add to history list
  const ch = document.getElementById('chatHistory');
  if (ch) {
    ch.querySelectorAll('.chat-hist-item').forEach(x => x.classList.remove('active'));
    const el = document.createElement('div');
    el.className = 'chat-hist-item active';
    el.dataset.cid = chatConvId;
    el.innerHTML = `<span class="chi-preview">New conversation</span>
      <button class="chi-del" onclick="deleteConversation('${chatConvId}',event)" title="Delete">×</button>`;
    el.addEventListener('click', () => openConversation(chatConvId));
    ch.prepend(el);
  }

  const chips = document.getElementById('quickChips');
  if (chips) chips.style.display = 'flex';
}

function newChat() {
  startNewConversation();
}

async function deleteConversation(convId, e) {
  e.stopPropagation();
  try {
    await apiChat('DELETE', `/api/chat/conversations/${convId}`);
    const el = document.querySelector(`.chat-hist-item[data-cid="${convId}"]`);
    if (el) el.remove();
    if (chatConvId === convId) startNewConversation();
    toast('Conversation deleted', 'info');
  } catch (err) {
    toast('Could not delete conversation', 'error');
  }
}

function renderWelcome() {
  const msgs = document.getElementById('chatMessages');
  if (!msgs) return;
  const text = WELCOME[chatLang] || WELCOME.en;
  appendAIBubble(text, false);
  const chips = document.getElementById('quickChips');
  if (chips) chips.style.display = 'flex';
}

// ════════════ SEND MESSAGE ════════════
function sendQuick(text) {
  document.getElementById('chatInput').value = text;
  sendMessage();
}

function chatKeyDown(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
}

function autoResizeTA(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 140) + 'px';
}

async function sendMessage() {
  const input   = document.getElementById('chatInput');
  const sendBtn = document.getElementById('chatSendBtn');
  const text    = input.value.trim();
  if (!text && attachedImages.length === 0) return;

  input.value = '';
  input.style.height = 'auto';

  const chips = document.getElementById('quickChips');
  if (chips) chips.style.display = 'none';

  appendUserBubble(text || "[Image]", true, attachedImages);
  updateSidebarPreview(chatConvId, text || "[Image]");

  // Clear attached images after sending
  const imagesToSend = [...attachedImages];
  attachedImages = [];
  updateImagePreview();

  sendBtn.disabled = true;
  setStatus('✍️ Typing…');

  const typingId = 'typing-' + Date.now();
  showTyping(typingId);

  // Get the currently selected patient id (if any)
  const patientSel = document.getElementById('vitPatSel');
  const patientId  = (patientSel && patientSel.value) || null;

  try {
    const response = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'bypass-tunnel-reminder': 'true',
        'Authorization': 'Bearer ' + (localStorage.getItem('token') || ''),
      },
      body: JSON.stringify({
        conversation_id: chatConvId,
        messages: [{ role: 'user', content: text || "[Image]" }],
        language: chatLang,
        patient_id: patientId,
        images: imagesToSend.length > 0 ? imagesToSend : null,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      let msg = `Server error ${response.status}`;
      if (err.detail) {
        if (typeof err.detail === 'string') {
          msg = err.detail;
        } else if (Array.isArray(err.detail)) {
          msg = err.detail.map(e => e.msg || JSON.stringify(e)).join('; ');
        } else {
          msg = JSON.stringify(err.detail);
        }
      }
      // Auto-logout on expired token
      if (response.status === 401) {
        localStorage.clear();
        document.getElementById('authPage').style.display  = 'flex';
        document.getElementById('appLayout').style.display = 'none';
        throw new Error('Session expired — please sign in again.');
      }
      throw new Error(msg);
    }

    removeTyping(typingId);
    const fullText = await streamIntoBubble(response);

    if (ttsEnabled && fullText) speakText(fullText.substring(0, 500));

  } catch (err) {
    removeTyping(typingId);
    appendAIBubble(`Sorry, I ran into an issue: ${err.message}`, false);
  }

  sendBtn.disabled = false;
  setStatus('● Online — Ready to help');
}

// ════════════ STREAMING RENDER ════════════
async function streamIntoBubble(response) {
  const msgs = document.getElementById('chatMessages');

  const row    = document.createElement('div');
  row.className = 'msg-row msg-ai';
  const avatar  = document.createElement('div');
  avatar.className = 'msg-avatar'; avatar.textContent = '🤖';
  const bubble  = document.createElement('div');
  bubble.className = 'msg-bubble msg-bubble-ai';
  const content = document.createElement('div');
  content.className = 'msg-content';
  bubble.appendChild(content);
  row.appendChild(avatar); row.appendChild(bubble);
  msgs.appendChild(row);
  msgs.scrollTop = msgs.scrollHeight;

  const reader  = response.body.getReader();
  const decoder = new TextDecoder();
  let fullText  = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    fullText += chunk;
    content.innerHTML = renderMarkdown(fullText) + '<span class="cursor-blink">▌</span>';
    msgs.scrollTop = msgs.scrollHeight;
  }

  content.innerHTML = renderMarkdown(fullText);
  const time = document.createElement('div');
  time.className = 'msg-time';
  time.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  bubble.appendChild(time);
  msgs.scrollTop = msgs.scrollHeight;
  return fullText;
}

// ════════════ MARKDOWN ════════════
function renderMarkdown(text) {
  if (!text) return '';
  return text
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/```[\s\S]*?```/g, m => `<pre><code>${m.slice(3,-3).trim()}</code></pre>`)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^### (.+)$/gm,'<h4>$1</h4>')
    .replace(/^## (.+)$/gm, '<h3>$1</h3>')
    .replace(/^# (.+)$/gm,  '<h2>$1</h2>')
    .replace(/^[•\-\*] (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>')
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br>')
    .replace(/^(.+)$/, '<p>$1</p>');
}

// ════════════ BUBBLE HELPERS ════════════
function appendUserBubble(text, addTime = true, images = []) {
  const msgs = document.getElementById('chatMessages');
  const username = (window.S && S.user) ? S.user[0].toUpperCase() : 'U';
  const div = document.createElement('div');
  div.className = 'msg-row msg-user';
  
  let imageHtml = '';
  if (images && images.length > 0) {
    imageHtml = '<div class="msg-images">';
    images.forEach(img => {
      imageHtml += `<img src="${img}" class="msg-image" onclick="openImageModal('${img}')" />`;
    });
    imageHtml += '</div>';
  }
  
  div.innerHTML = `
    <div class="msg-avatar user-avatar">${username}</div>
    <div class="msg-bubble msg-bubble-user">
      ${imageHtml}
      ${text ? `<div class="msg-content">${escHtml(text)}</div>` : ''}
      ${addTime ? `<div class="msg-time">${new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</div>` : ''}
    </div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function appendAIBubble(text, addTime = true) {
  const msgs = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = 'msg-row msg-ai';
  div.innerHTML = `
    <div class="msg-avatar">🤖</div>
    <div class="msg-bubble msg-bubble-ai">
      <div class="msg-content">${renderMarkdown(text)}</div>
      ${addTime ? `<div class="msg-time">${new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</div>` : ''}
    </div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function showTyping(id) {
  const msgs = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = 'msg-row msg-ai'; div.id = id;
  div.innerHTML = `<div class="msg-avatar">🤖</div>
    <div class="msg-bubble msg-bubble-ai">
      <div class="typing-dots">
        <div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>
      </div>
    </div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function removeTyping(id) { document.getElementById(id)?.remove(); }

function setStatus(text) {
  const el = document.getElementById('chatStatus');
  if (el) el.textContent = text;
}

function updateSidebarPreview(convId, text) {
  const el = document.querySelector(`.chat-hist-item[data-cid="${convId}"] .chi-preview`);
  if (el) el.textContent = text.substring(0, 36) + '…';
}

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ════════════ LANGUAGE ════════════
function setChatLang(lang) {
  chatLang = lang;
  const cfg = LANG_CFG[lang] || LANG_CFG.en;
  setStatus(`● Online — Responding in ${cfg.name}`);
  const input = document.getElementById('chatInput');
  if (input) input.placeholder = cfg.placeholder;
  toast(`Language: ${cfg.name}`, 'success');
}

// ════════════ CLEAR ════════════
function clearChat() { newChat(); toast('New chat started', 'info'); }

// ════════════ TTS ════════════
function toggleTTS() {
  ttsEnabled = !ttsEnabled;
  document.getElementById('ttsBtn')?.classList.toggle('active', ttsEnabled);
  if (!ttsEnabled) window.speechSynthesis?.cancel();
  toast(ttsEnabled ? '🔊 Voice responses ON' : '🔇 Voice responses OFF', 'info');
}

function speakText(text) {
  if (!window.speechSynthesis || !text) return;
  const plain = text.replace(/<[^>]*>/g,'').replace(/[#*`]/g,'');
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(plain);
  const cfg = LANG_CFG[chatLang] || LANG_CFG.en;
  utter.lang = cfg.voice; utter.rate = 0.95; utter.pitch = 1.0;
  const voices = window.speechSynthesis.getVoices();
  const match = voices.find(v => v.lang.startsWith(cfg.voice.split('-')[0]));
  if (match) utter.voice = match;
  window.speechSynthesis.speak(utter);
}

// ════════════ VOICE INPUT ════════════
function toggleVoice() { voiceListening ? stopVoice() : startVoice(); }

function startVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Speech recognition requires Chrome or Edge', 'error'); return; }
  const cfg = LANG_CFG[chatLang] || LANG_CFG.en;
  speechRec = new SR();
  speechRec.lang = cfg.voice;
  speechRec.continuous = false;
  speechRec.interimResults = true;
  voiceListening = true;
  document.getElementById('voiceBtn')?.classList.add('listening');
  showVoiceBar(true);
  const input = document.getElementById('chatInput');
  speechRec.onresult = e => {
    let t = '';
    for (let i = e.resultIndex; i < e.results.length; i++) t += e.results[i][0].transcript;
    if (input) { input.value = t; autoResizeTA(input); }
  };
  speechRec.onend = () => {
    voiceListening = false;
    document.getElementById('voiceBtn')?.classList.remove('listening');
    showVoiceBar(false);
    if (input?.value.trim()) setTimeout(() => sendMessage(), 300);
  };
  speechRec.onerror = e => {
    voiceListening = false;
    document.getElementById('voiceBtn')?.classList.remove('listening');
    showVoiceBar(false);
    if (e.error !== 'aborted') toast('Voice error: ' + e.error, 'error');
  };
  speechRec.start();
}

function stopVoice() {
  speechRec?.stop(); speechRec = null; voiceListening = false;
  document.getElementById('voiceBtn')?.classList.remove('listening');
  showVoiceBar(false);
}

function showVoiceBar(show) {
  const area = document.querySelector('.chat-input-area');
  if (!area) return;
  let bar = document.getElementById('voiceBar');
  if (show && !bar) {
    bar = document.createElement('div');
    bar.id = 'voiceBar'; bar.className = 'voice-status-bar';
    bar.innerHTML = `<div class="voice-wave"><span></span><span></span><span></span><span></span><span></span></div>
      <span>Listening… speak now</span>
      <button onclick="stopVoice()" style="margin-left:auto;border:none;background:none;cursor:pointer;color:inherit;font-size:12px;font-family:inherit">Stop ✕</button>`;
    area.prepend(bar);
  } else if (!show && bar) { bar.remove(); }
}

// ════════════ API HELPER (authenticated) ════════════
async function apiChat(method, path, body = null) {
  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'bypass-tunnel-reminder': 'true',
      'Authorization': 'Bearer ' + (localStorage.getItem('token') || ''),
    },
  };
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(path, opts);
  if (r.status === 204) return null;
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail || `HTTP ${r.status}`);
  return data;
}

// ════════════ IMAGE UPLOAD & PREVIEW ════════════
function triggerImageUpload() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.multiple = true;
  input.onchange = handleImageSelection;
  input.click();
}

async function handleImageSelection(e) {
  const files = Array.from(e.target.files);
  if (!files.length) return;

  for (const file of files) {
    if (!file.type.startsWith('image/')) {
      toast('Only image files are allowed', 'error');
      continue;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast('Image too large (max 10MB)', 'error');
      continue;
    }

    // Convert to base64
    try {
      const base64 = await fileToBase64(file);
      attachedImages.push(base64);
      updateImagePreview();
      toast('Image attached', 'success');
    } catch (err) {
      toast('Failed to process image', 'error');
    }
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function updateImagePreview() {
  const container = document.getElementById('imagePreviewContainer');
  if (!container) return;

  if (attachedImages.length === 0) {
    container.style.display = 'none';
    container.innerHTML = '';
    return;
  }

  container.style.display = 'flex';
  container.innerHTML = attachedImages.map((img, idx) => `
    <div class="image-preview-item">
      <img src="${img}" />
      <button class="image-remove-btn" onclick="removeAttachedImage(${idx})">×</button>
    </div>
  `).join('');
}

function removeAttachedImage(idx) {
  attachedImages.splice(idx, 1);
  updateImagePreview();
  toast('Image removed', 'info');
}

function openImageModal(src) {
  const modal = document.createElement('div');
  modal.className = 'image-modal';
  modal.innerHTML = `
    <div class="image-modal-backdrop" onclick="this.parentElement.remove()"></div>
    <div class="image-modal-content">
      <button class="image-modal-close" onclick="this.closest('.image-modal').remove()">×</button>
      <img src="${src}" />
    </div>
  `;
  document.body.appendChild(modal);
}

function handlePaste(e) {
  const items = e.clipboardData?.items;
  if (!items) return;

  for (const item of items) {
    if (item.type.startsWith('image/')) {
      e.preventDefault();
      const file = item.getAsFile();
      if (file) {
        fileToBase64(file).then(base64 => {
          attachedImages.push(base64);
          updateImagePreview();
          toast('Image pasted', 'success');
        }).catch(() => {
          toast('Failed to paste image', 'error');
        });
      }
    }
  }
}

// Add paste listener to chat input
document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('chatInput');
  if (input) {
    input.addEventListener('paste', handlePaste);
  }
});
