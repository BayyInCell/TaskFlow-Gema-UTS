/**
 * app.js v2 — Dashboard Logic
 * Fixed: shared config, safe JSON parse, network detection, robust error handling.
 */
'use strict';

const { API_BASE, STORAGE_KEYS: SK } = window.APP_CONFIG;

// ── State ──────────────────────────────────────────────────────
let allTasks       = [];
let deleteTargetId = null;

// ── Session ────────────────────────────────────────────────────
const getToken   = () => sessionStorage.getItem(SK.ACCESS_TOKEN);
const getRefresh = () => sessionStorage.getItem(SK.REFRESH_TOKEN);
const getUser    = () => { try { return JSON.parse(sessionStorage.getItem(SK.USER)); } catch(_){ return null; } };

function clearSession() {
  [SK.ACCESS_TOKEN, SK.REFRESH_TOKEN, SK.USER].forEach(k => sessionStorage.removeItem(k));
}

// ── Auth Guard ─────────────────────────────────────────────────
if (!getToken()) window.location.replace('index.html');

// ── Render User ────────────────────────────────────────────────
(function () {
  const user = getUser();
  if (!user) return;
  document.getElementById('user-av').textContent = user.username.slice(0, 2).toUpperCase();
  document.getElementById('user-nm').textContent = user.username;
  const h = new Date().getHours();
  const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  document.getElementById('page-title').innerHTML = `${greet}, <strong>${esc(user.username)}</strong>`;
})();

// ── Network Detection ──────────────────────────────────────────
window.addEventListener('offline', () => showToast('You are offline.', 'error'));
window.addEventListener('online',  () => { showToast('Back online!', 'success'); fetchTasks(); });

// ── Authenticated Fetch (with auto token refresh) ──────────────
async function authFetch(url, opts = {}) {
  if (!navigator.onLine) { showToast('No internet connection.', 'error'); return null; }

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${getToken()}`,
    ...(opts.headers || {}),
  };

  let res = await fetch(url, { ...opts, headers });

  if (res.status === 401) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      headers['Authorization'] = `Bearer ${getToken()}`;
      res = await fetch(url, { ...opts, headers });
    } else {
      clearSession();
      sessionStorage.setItem(SK.AUTH_MSG, 'Session expired. Please sign in again.');
      window.location.replace('index.html');
      return null;
    }
  }

  return res;
}

async function tryRefresh() {
  const rt = getRefresh();
  if (!rt) return false;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rt }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.accessToken) {
        sessionStorage.setItem(SK.ACCESS_TOKEN, data.accessToken);
        return true;
      }
    }
  } catch (_) {}
  return false;
}

// ── Safe JSON Parse ─────────────────────────────────────────────
async function safeJson(res) {
  try { return await res.json(); } catch (_) { return null; }
}

// ── Toast ───────────────────────────────────────────────────────
function showToast(msg, type = 'info') {
  const c = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.innerHTML = `<div class="toast-dot"></div><span>${esc(msg)}</span>`;
  c.appendChild(t);
  setTimeout(() => {
    t.classList.add('out');
    t.addEventListener('animationend', () => t.remove(), { once: true });
  }, 3500);
}

function esc(s) {
  return String(s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Fetch Tasks ─────────────────────────────────────────────────
async function fetchTasks() {
  try {
    const res = await authFetch(`${API_BASE}/tasks`);
    if (!res) return;
    const data = await safeJson(res);
    if (data?.success) {
      allTasks = data.tasks;
      updateStats(allTasks);
      renderTasks();
    } else {
      showToast(data?.message || 'Failed to load tasks.', 'error');
    }
  } catch (_) {
    showToast('Network error loading tasks.', 'error');
  }
}

// ── Stats ───────────────────────────────────────────────────────
function animateCount(el, target) {
  const start = parseInt(el.textContent) || 0;
  if (start === target) return;
  const dur = 400, steps = 20, inc = (target - start) / steps;
  let i = 0;
  const iv = setInterval(() => {
    i++;
    el.textContent = Math.round(start + inc * i);
    if (i >= steps) { clearInterval(iv); el.textContent = target; }
  }, dur / steps);
}

function updateStats(tasks) {
  animateCount(document.getElementById('s-total'), tasks.length);
  animateCount(document.getElementById('s-pend'),  tasks.filter(t => t.status === 'pending').length);
  animateCount(document.getElementById('s-prog'),  tasks.filter(t => t.status === 'in-progress').length);
  animateCount(document.getElementById('s-done'),  tasks.filter(t => t.status === 'completed').length);
}

// ── Render Tasks ────────────────────────────────────────────────
function renderTasks() {
  const grid  = document.getElementById('tasks-grid');
  const q     = document.getElementById('search-input').value.trim().toLowerCase();
  const fSt   = document.getElementById('f-status').value;
  const fPr   = document.getElementById('f-priority').value;

  const filtered = allTasks.filter(t => {
    const mQ  = !q || t.title.toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q);
    const mSt = !fSt || t.status === fSt;
    const mPr = !fPr || t.priority === fPr;
    return mQ && mSt && mPr;
  });

  grid.innerHTML = '';

  if (!filtered.length) {
    grid.innerHTML = `
      <div class="empty-state" role="status">
        <div class="empty-visual" aria-hidden="true">${q || fSt || fPr ? '🔍' : '🗂️'}</div>
        <h3>${q || fSt || fPr ? 'No tasks match' : 'No tasks yet'}</h3>
        <p>${q || fSt || fPr ? 'Try clearing your filters or search term.' : 'Click "New Task" to add your first task.'}</p>
      </div>`;
    return;
  }

  filtered.forEach((task, i) => {
    const card = buildCard(task, i);
    grid.appendChild(card);
  });
}

// ── Build Card ──────────────────────────────────────────────────
function buildCard(task, i) {
  const el = document.createElement('div');
  el.className = `task-card priority-${task.priority} status-${task.status}`;
  el.setAttribute('role', 'listitem');
  el.style.animationDelay = `${Math.min(i * 0.045, 0.28)}s`;

  const statusMap = {
    'pending':     { cls: 'badge-pending',  lbl: '⏳ Pending'     },
    'in-progress': { cls: 'badge-progress', lbl: '⚡ In Progress' },
    'completed':   { cls: 'badge-done',     lbl: '✅ Done'        },
  };
  const priMap = {
    'high':   { cls: 'badge-high',   lbl: '● High'   },
    'medium': { cls: 'badge-medium', lbl: '● Medium' },
    'low':    { cls: 'badge-low',    lbl: '● Low'    },
  };

  const st = statusMap[task.status] || statusMap['pending'];
  const pr = priMap[task.priority]  || priMap['medium'];

  let dueHtml = '';
  if (task.dueDate) {
    const due  = new Date(task.dueDate + 'T00:00:00');
    const now  = new Date(); now.setHours(0,0,0,0);
    const diff = Math.round((due - now) / 86400000);
    let cls = 'task-due';
    let txt = formatDate(task.dueDate);
    if (task.status !== 'completed') {
      if (diff < 0)      { cls += ' overdue'; txt = `Overdue · ${txt}`; }
      else if (diff === 0) { cls += ' today'; txt = 'Today'; }
      else if (diff === 1) { txt = 'Tomorrow'; }
    }
    dueHtml = `<span class="${cls}">📅 ${esc(txt)}</span>`;
  }

  el.innerHTML = `
    <div class="card-inner">
      <div class="card-head">
        <h3 class="task-title">${esc(task.title)}</h3>
        <div class="card-actions" role="group">
          <button class="btn-act btn-act-edit" onclick="openEdit('${task.id}')" aria-label="Edit">✏</button>
          <button class="btn-act btn-act-del"  onclick="openDel('${task.id}')"  aria-label="Delete">⌫</button>
        </div>
      </div>
      ${task.description ? `<p class="task-desc">${esc(task.description)}</p>` : ''}
      <div class="card-foot">
        <span class="badge ${st.cls}">${st.lbl}</span>
        <span class="badge ${pr.cls}">${pr.lbl}</span>
        ${dueHtml}
      </div>
    </div>`;

  return el;
}

function formatDate(d) {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ── Modal — Open/Close ──────────────────────────────────────────
function openModal(id)  { document.getElementById(id).classList.add('open');    document.body.style.overflow = 'hidden'; }
function closeModal(id) { document.getElementById(id).classList.remove('open'); document.body.style.overflow = '';       }

['modal-task', 'modal-delete'].forEach(id => {
  document.getElementById(id).addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal(id);
  });
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal('modal-task'); closeModal('modal-delete'); }
});

// ── Modal — Create ──────────────────────────────────────────────
function openCreate() {
  document.getElementById('task-id').value  = '';
  document.getElementById('t-title').value  = '';
  document.getElementById('t-desc').value   = '';
  document.getElementById('t-status').value    = 'pending';
  document.getElementById('t-priority').value  = 'medium';
  document.getElementById('t-due').value    = '';
  document.getElementById('cc-title').textContent = '0 / 100';
  document.getElementById('cc-desc').textContent  = '0 / 500';
  document.getElementById('modal-ttl-txt').textContent = 'New Task';
  document.getElementById('modal-icon').textContent    = '📝';
  document.getElementById('btn-save-task').innerHTML   = '<span>↗</span> Save Task';
  openModal('modal-task');
  setTimeout(() => document.getElementById('t-title').focus(), 120);
}

// ── Modal — Edit ────────────────────────────────────────────────
function openEdit(id) {
  const task = allTasks.find(t => t.id === id);
  if (!task) return;
  document.getElementById('task-id').value       = task.id;
  document.getElementById('t-title').value       = task.title;
  document.getElementById('t-desc').value        = task.description || '';
  document.getElementById('t-status').value      = task.status;
  document.getElementById('t-priority').value    = task.priority;
  document.getElementById('t-due').value         = task.dueDate || '';
  document.getElementById('cc-title').textContent = `${task.title.length} / 100`;
  document.getElementById('cc-desc').textContent  = `${(task.description||'').length} / 500`;
  document.getElementById('modal-ttl-txt').textContent = 'Edit Task';
  document.getElementById('modal-icon').textContent    = '✏';
  document.getElementById('btn-save-task').innerHTML   = '<span>✓</span> Update Task';
  openModal('modal-task');
  setTimeout(() => document.getElementById('t-title').focus(), 120);
}

// ── Modal — Delete ──────────────────────────────────────────────
function openDel(id) { deleteTargetId = id; openModal('modal-delete'); }

// ── Char Counters ───────────────────────────────────────────────
document.getElementById('t-title').addEventListener('input', function () {
  const n = this.value.length;
  const el = document.getElementById('cc-title');
  el.textContent = `${n} / 100`;
  el.className = `char-c${n > 90 ? ' warn' : ''}`;
});

document.getElementById('t-desc').addEventListener('input', function () {
  const n = this.value.length;
  const el = document.getElementById('cc-desc');
  el.textContent = `${n} / 500`;
  el.className = `char-c${n > 450 ? ' warn' : ''}`;
});

// ── Save Task ───────────────────────────────────────────────────
document.getElementById('task-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const id    = document.getElementById('task-id').value;
  const title = document.getElementById('t-title').value.trim();
  const desc  = document.getElementById('t-desc').value.trim();
  const st    = document.getElementById('t-status').value;
  const pr    = document.getElementById('t-priority').value;
  const due   = document.getElementById('t-due').value || null;
  const btn   = document.getElementById('btn-save-task');

  if (!title) { showToast('Title is required.', 'error'); document.getElementById('t-title').focus(); return; }

  btn.classList.add('loading'); btn.disabled = true;

  const isEdit = Boolean(id);
  try {
    const res = await authFetch(
      isEdit ? `${API_BASE}/tasks/${id}` : `${API_BASE}/tasks`,
      { method: isEdit ? 'PUT' : 'POST', body: JSON.stringify({ title, description: desc, status: st, priority: pr, dueDate: due }) }
    );
    if (!res) return;
    const data = await safeJson(res);
    if (data?.success) {
      allTasks = isEdit ? allTasks.map(t => t.id === id ? data.task : t) : [data.task, ...allTasks];
      updateStats(allTasks);
      renderTasks();
      closeModal('modal-task');
      showToast(isEdit ? 'Task updated!' : 'Task created!', 'success');
    } else {
      showToast(data?.message || 'Failed to save task.', 'error');
    }
  } catch (_) {
    showToast('Network error. Please try again.', 'error');
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
});

// ── Delete Task ─────────────────────────────────────────────────
document.getElementById('btn-do-delete').addEventListener('click', async () => {
  if (!deleteTargetId) return;
  const btn = document.getElementById('btn-do-delete');
  btn.textContent = 'Deleting…'; btn.disabled = true;

  try {
    const res = await authFetch(`${API_BASE}/tasks/${deleteTargetId}`, { method: 'DELETE' });
    if (!res) return;
    const data = await safeJson(res);
    if (data?.success) {
      allTasks = allTasks.filter(t => t.id !== deleteTargetId);
      updateStats(allTasks);
      renderTasks();
      showToast('Task deleted.', 'info');
    } else {
      showToast(data?.message || 'Failed to delete.', 'error');
    }
  } catch (_) {
    showToast('Network error.', 'error');
  } finally {
    btn.textContent = 'Delete'; btn.disabled = false;
    deleteTargetId = null;
    closeModal('modal-delete');
  }
});

// ── Logout ──────────────────────────────────────────────────────
document.getElementById('btn-logout').addEventListener('click', async () => {
  const rt = getRefresh();
  try {
    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rt }),
    });
  } catch (_) {}
  clearSession();
  window.location.replace('index.html');
});

// ── Search & Filters ────────────────────────────────────────────
let debounce;
document.getElementById('search-input').addEventListener('input', () => {
  clearTimeout(debounce);
  debounce = setTimeout(renderTasks, 200);
});
document.getElementById('f-status').addEventListener('change',   renderTasks);
document.getElementById('f-priority').addEventListener('change', renderTasks);

// ── Button Bindings ─────────────────────────────────────────────
document.getElementById('btn-add').addEventListener('click', openCreate);
document.getElementById('btn-close-modal').addEventListener('click', () => closeModal('modal-task'));
document.getElementById('btn-cancel-task').addEventListener('click', () => closeModal('modal-task'));
document.getElementById('btn-cancel-del').addEventListener('click',  () => closeModal('modal-delete'));

// ── Expose for inline handlers ──────────────────────────────────
window.openEdit = openEdit;
window.openDel  = openDel;

// ── Init ────────────────────────────────────────────────────────
fetchTasks();
