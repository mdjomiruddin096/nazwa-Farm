// Nazwa Farm service worker.
// Caches ONLY the static app shell and CDN libraries.
// NEVER caches Supabase API traffic — financial data must always be live.
const VERSION = 'nf-shell-v1';
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './assets/logo.svg',
  './css/app.css',
  './js/config.js',
  './js/main.js',
  './js/core/i18n.js',
  './js/core/ui.js',
  './js/core/nav.js',
  './js/core/router.js',
  './js/core/auth.js',
  './js/core/api.js',
  './js/core/format.js',
  './js/core/dates.js',
  './js/core/supabase-client.js',
  './js/i18n/en.js',
  './js/i18n/bn.js',
  './js/modules/dashboard.js'
];

const CDN_HOSTS = [
  'cdn.tailwindcss.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdn.jsdelivr.net',
  'cdnjs.cloudflare.com'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.allSettled(CORE.map(u => cache.add(new Request(u, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) (await caches.open(VERSION)).put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request) {
  const cached = await caches.match(request);
  const fetchPromise = fetch(request).then(res => {
    if (res.ok) caches.open(VERSION).then(c => c.put(request, res.clone()));
    return res;
  }).catch(() => undefined);
  return cached || fetchPromise;
}

async function networkFirstNavigate(request) {
  try {
    return await fetch(request);
  } catch {
    return (await caches.match('./index.html')) ||
           (await caches.match('./')) ||
           new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Financial API: always network, never cached.
  if (url.hostname.includes('supabase')) return;

  if (CDN_HOSTS.some(h => url.hostname.endsWith(h))) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (url.origin === self.location.origin) {
    if (request.mode === 'navigate') {
      event.respondWith(networkFirstNavigate(request));
    } else {
      event.respondWith(staleWhileRevalidate(request));
    }
  }
});
