// Authentication: session, login screen, profile, role helpers.
import { sb, isConfigured } from './supabase-client.js';
import { t, applyI18n } from './i18n.js';
import { icon, toast } from './ui.js';

let session = null;
let profile = null;

export function isLogged() { return !!session && !!profile; }
export function isAdmin() { return profile?.role === 'admin'; }
export function getProfile() { return profile; }
export function getSession() { return session; }

export async function initAuth() {
  document.getElementById('btn-logout')?.addEventListener('click', logout);

  if (!isConfigured()) {
    renderLoginState();
    renderLogin({ mode: 'config' });
    return;
  }

  const { data } = await sb().auth.getSession();
  session = data?.session || null;
  if (session) {
    await loadProfile().catch(() => { profile = null; });
  }
  renderLoginState();

  sb().auth.onAuthStateChange((_event, s) => {
    session = s;
    if (!s) {
      profile = null;
      renderLoginState();
      renderLogin({ mode: 'signin' });
      document.dispatchEvent(new CustomEvent('nf:auth'));
    }
  });
}

async function loadProfile() {
  const { data, error } = await sb().from('profiles')
    .select('id, full_name, role, active, business_id')
    .eq('id', session.user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  profile = data;
  if (!profile || !profile.active) {
    await sb().auth.signOut();
    profile = null;
    session = null;
  }
  updateShellUser();
}

function updateShellUser() {
  const name = profile?.full_name || session?.user?.email || '—';
  document.getElementById('user-name').textContent = name;
  document.getElementById('user-role').textContent = t(profile?.role === 'admin' ? 'roles.admin' : 'roles.staff');
  document.getElementById('user-avatar').textContent =
    name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
}

// ---------- actions ----------
export async function login(email, password) {
  const { error } = await sb().auth.signInWithPassword({ email, password });
  if (error) throw error;
  session = (await sb().auth.getSession()).data.session;
  await loadProfile();
  renderLoginState();
  document.dispatchEvent(new CustomEvent('nf:auth'));
}

export async function signup(fullName, email, password) {
  const { data, error } = await sb().auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } }
  });
  if (error) throw error;
  if (data.session) {
    session = data.session;
    await loadProfile();
    renderLoginState();
    document.dispatchEvent(new CustomEvent('nf:auth'));
    toast(t('login.signup_ok'));
    return 'active';
  }
  toast(t('login.signup_pending'), 'info');
  return 'pending';
}

export async function logout() {
  if (!isConfigured()) return;
  await sb().auth.signOut();
  session = null;
  profile = null;
  renderLoginState();
  renderLogin({ mode: 'signin' });
  document.dispatchEvent(new CustomEvent('nf:auth'));
}

export async function resetPassword(email) {
  const { error } = await sb().auth.resetPasswordForEmail(email);
  if (error) throw error;
  toast(t('login.reset_sent'), 'info');
}

// ---------- view switching ----------
function renderLoginState() {
  const logged = isLogged();
  document.getElementById('login-view').classList.toggle('hidden', logged);
  document.getElementById('app-shell').classList.toggle('hidden', !logged);
  if (logged) {
    document.getElementById('login-view').innerHTML = '';
    updateShellUser();
    applyI18n(document);
  }
}

export function renderLogin(opts = {}) {
  const root = document.getElementById('login-view');
  if (root.classList.contains('hidden')) return;
  const mode = opts.mode || 'signin';
  root.innerHTML = `
    <div class="w-full max-w-sm">
      <div class="flex flex-col items-center mb-6">
        <img src="assets/logo.svg" alt="Nazwa Farm" class="w-16 h-16 rounded-2xl mb-3" />
        <h1 class="text-xl font-semibold text-primary-dark" data-i18n="login.title">${t('login.title')}</h1>
        <p class="text-sm text-gray-500 mt-1" data-i18n="login.subtitle">${t('login.subtitle')}</p>
      </div>
      <div class="nf-card p-6" id="login-card"></div>
      <p class="text-center text-[11px] text-gray-400 mt-4">Nazwa Farm · nazwafarm.com</p>
    </div>`;

  const card = root.querySelector('#login-card');
  if (mode === 'config') {
    card.innerHTML = `
      <div class="flex items-start gap-3 rounded-lg bg-amber-50 border border-amber-200 p-3">
        <span class="text-amber-600 mt-0.5">${icon('alert')}</span>
        <p class="text-sm text-amber-800 leading-relaxed">${t('login.need_config')}</p>
      </div>`;
    return;
  }

  const signingUp = mode === 'signup';
  card.innerHTML = `
    <form id="login-form" class="space-y-4" novalidate>
      ${signingUp ? `
      <div>
        <label class="nf-label" for="lf-name" data-i18n="login.name">${t('login.name')}</label>
        <input id="lf-name" name="full_name" type="text" class="nf-input" autocomplete="name" />
      </div>` : ''}
      <div>
        <label class="nf-label" for="lf-email" data-i18n="login.email">${t('login.email')}</label>
        <input id="lf-email" name="email" type="email" class="nf-input" autocomplete="email" required />
      </div>
      <div>
        <label class="nf-label" for="lf-pass" data-i18n="login.password">${t('login.password')}</label>
        <input id="lf-pass" name="password" type="password" class="nf-input" autocomplete="current-password" required />
      </div>
      <p id="login-error" class="hidden text-sm text-red-600"></p>
      <button id="login-submit" type="submit" class="nf-btn-primary w-full">
        ${t(signingUp ? 'login.sign_up' : 'login.sign_in')}
      </button>
    </form>
    <div class="mt-4 flex items-center justify-between text-xs">
      <button id="login-toggle" class="text-primary hover:underline">
        ${signingUp ? t('login.have_account') : t('login.no_account')}
      </button>
      ${signingUp ? '' : `<button id="login-forgot" class="text-gray-500 hover:text-primary hover:underline">${t('login.forgot')}</button>`}
    </div>
    ${signingUp ? `<p class="mt-4 text-[11px] text-gray-500 leading-relaxed">${t('login.first_user_note')}</p>` : ''}`;

  const form = card.querySelector('#login-form');
  const errEl = card.querySelector('#login-error');
  const btn = card.querySelector('#login-submit');
  const setError = msg => { errEl.textContent = msg; errEl.classList.toggle('hidden', !msg); };

  card.querySelector('#login-toggle').addEventListener('click', () =>
    renderLogin({ mode: signingUp ? 'signin' : 'signup' }));
  card.querySelector('#login-forgot')?.addEventListener('click', async () => {
    const email = form.email.value.trim();
    if (!email) { setError(t('login.email')); return; }
    try { await resetPassword(email); setError(''); } catch { setError(t('common.error_generic')); }
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    setError('');
    const email = form.email.value.trim();
    const password = form.password.value;
    if (!email || !password) { setError(t('common.required')); return; }
    btn.disabled = true;
    btn.textContent = t(signingUp ? 'login.signing_up' : 'login.signing_in');
    try {
      if (signingUp) {
        const res = await signup(form.full_name?.value?.trim() || '', email, password);
        if (res === 'pending') { renderLogin({ mode: 'signin' }); return; }
      } else {
        await login(email, password);
      }
    } catch (err) {
      const msg = String(err?.message || '');
      if (msg.includes('Invalid login credentials')) setError(t('login.invalid_creds'));
      else if (msg.includes('Email not confirmed')) setError('Please confirm your email first.');
      else if (msg.includes('User already registered')) setError('This email is already registered.');
      else if (msg.includes('Password should be at least')) setError('Password must be at least 6 characters.');
      else setError(t('common.error_generic'));
    } finally {
      btn.disabled = false;
      btn.textContent = t(signingUp ? 'login.sign_up' : 'login.sign_in');
    }
  });
}
