// Application entry point.
import { initI18n } from './core/i18n.js';
import { initUI } from './core/ui.js';
import { initAuth } from './core/auth.js';
import { initRouter } from './core/router.js';

async function boot() {
  initUI();
  await initI18n();
  await initAuth();
  initRouter();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
}

boot().catch(err => {
  console.error('Boot failed:', err);
  document.getElementById('login-view')?.classList.remove('hidden');
});
