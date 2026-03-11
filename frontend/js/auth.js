/**
 * auth.js v2 — Login & Register
 * Uses shared APP_CONFIG. Fixed: no duplicate API_BASE, safe JSON parse.
 */
'use strict';

const { API_BASE, STORAGE_KEYS: SK } = window.APP_CONFIG;

// Redirect if already logged in
(function () {
  if (sessionStorage.getItem(SK.ACCESS_TOKEN)) {
    window.location.replace('dashboard.html');
  }

  // Show message passed from logout/session-expiry
  const msg = sessionStorage.getItem(SK.AUTH_MSG);
  if (msg) {
    sessionStorage.removeItem(SK.AUTH_MSG);
    setTimeout(() => showAlert(msg, 'error'), 100);
  }
})();

// ── DOM ──────────────────────────────────────────────────────
const alertEl = document.getElementById('auth-alert');
const alertTxt = document.getElementById('alert-text');

// ── Tab Switch ────────────────────────────────────────────────
function switchTab(tab) {
  hideAlert();
  const isLogin = tab === 'login';

  document.getElementById('form-login').classList.toggle('active', isLogin);
  document.getElementById('form-register').classList.toggle('active', !isLogin);
  document.getElementById('tab-login').classList.toggle('active', isLogin);
  document.getElementById('tab-register').classList.toggle('active', !isLogin);
  document.getElementById('tab-login').setAttribute('aria-selected', isLogin);
  document.getElementById('tab-register').setAttribute('aria-selected', !isLogin);

  const focusId = isLogin ? 'login-email' : 'reg-username';
  setTimeout(() => document.getElementById(focusId).focus(), 50);
}

// ── Alert ─────────────────────────────────────────────────────
function showAlert(msg, type = 'error') {
  alertEl.className = `alert alert-${type} show`;
  document.querySelector('#auth-alert .alert-icon').textContent = type === 'error' ? '⚠' : '✓';
  alertTxt.textContent = msg;
}

function hideAlert() {
  alertEl.classList.remove('show');
}

// ── Loading ───────────────────────────────────────────────────
function setLoading(btn, on) {
  btn.classList.toggle('loading', on);
  btn.disabled = on;
}

// ── Session Storage ───────────────────────────────────────────
function saveSession({ accessToken, refreshToken, user }) {
  sessionStorage.setItem(SK.ACCESS_TOKEN, accessToken);
  sessionStorage.setItem(SK.REFRESH_TOKEN, refreshToken);
  sessionStorage.setItem(SK.USER, JSON.stringify(user));
}

// ── API Call ──────────────────────────────────────────────────
async function apiPost(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data = null;
  try { data = await res.json(); } catch (_) { /* ignore */ }
  return { ok: res.ok, status: res.status, data };
}

// ── Toast ─────────────────────────────────────────────────────
function showToast(msg, type = 'info') {
  const c = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.innerHTML = `<div class="toast-dot"></div><span>${msg}</span>`;
  c.appendChild(t);
  setTimeout(() => {
    t.classList.add('out');
    t.addEventListener('animationend', () => t.remove(), { once: true });
  }, 3500);
}

// ── Validators ────────────────────────────────────────────────
const isValidEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

// ── Login Form ────────────────────────────────────────────────
document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const btn      = document.getElementById('btn-login');

  if (!email || !password) { showAlert('Email and password are required.'); return; }
  if (!isValidEmail(email)) { showAlert('Enter a valid email address.'); return; }

  setLoading(btn, true);
  try {
    const { ok, data } = await apiPost('/auth/login', { email, password });
    if (ok && data?.success) {
      saveSession(data);
      showAlert('Signed in! Redirecting…', 'success');
      setTimeout(() => window.location.replace('dashboard.html'), 750);
    } else {
      showAlert(data?.message || 'Login failed. Please try again.');
      setLoading(btn, false);
    }
  } catch (err) {
    showAlert('Cannot reach the server. Is the backend running?');
    setLoading(btn, false);
  }
});

// ── Register Form ─────────────────────────────────────────────
document.getElementById('form-register').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  const username = document.getElementById('reg-username').value.trim();
  const email    = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const confirm  = document.getElementById('reg-confirm').value;
  const btn      = document.getElementById('btn-register');

  if (!username || !email || !password || !confirm) { showAlert('All fields are required.'); return; }
  if (username.length < 3)  { showAlert('Username must be at least 3 characters.'); return; }
  if (!isValidEmail(email)) { showAlert('Enter a valid email address.'); return; }
  if (password.length < 6)  { showAlert('Password must be at least 6 characters.'); return; }
  if (password !== confirm)  { showAlert('Passwords do not match.'); return; }

  setLoading(btn, true);
  try {
    const { ok, data } = await apiPost('/auth/register', { username, email, password });
    if (ok && data?.success) {
      saveSession(data);
      showAlert('Account created! Redirecting…', 'success');
      setTimeout(() => window.location.replace('dashboard.html'), 800);
    } else {
      showAlert(data?.message || 'Registration failed.');
      setLoading(btn, false);
    }
  } catch (err) {
    showAlert('Cannot reach the server. Is the backend running?');
    setLoading(btn, false);
  }
});
