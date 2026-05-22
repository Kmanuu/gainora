// ============================================================================
// sw.js — Service Worker mínimo de Gainora (PWA A1, Adriana)
// ============================================================================
// Objetivo: hacer la app instalable y dar caching de assets estáticos para
// los primeros segundos de carga repetida. NO cacheamos llamadas a la API
// para evitar mostrar números fiscales obsoletos — Elena lo prohíbe.
//
// Estrategias:
//   - Assets versionados de Vite (con hash): cache-first (puede invalidarse
//     pero los assets nuevos llegan con hash distinto).
//   - HTML / navegación: network-first con fallback a cache si offline.
//   - Llamadas /api/**: passthrough (network-only).
//
// Versión: bumpear CACHE_VERSION en cada release para invalidar.
// ============================================================================

const CACHE_VERSION = 'gainora-v1';
const STATIC_CACHE = `${CACHE_VERSION}-static`;

self.addEventListener('install', (event) => {
  // Skip waiting: la nueva versión toma control en cuanto se descarga.
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        cache.addAll(['/', '/favicon.svg', '/icon-192.svg', '/icon-512.svg', '/manifest.json']),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('gainora-') && !k.startsWith(CACHE_VERSION))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Solo GET cacheable.
  if (req.method !== 'GET') return;

  // Las llamadas a la API son SIEMPRE network — no queremos mostrar
  // datos fiscales obsoletos.
  if (url.pathname.startsWith('/api/')) return;

  // Assets versionados de Vite (/assets/...): cache-first con actualización
  // en background si llega versión nueva.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(req, clone));
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
    return;
  }

  // Navegación HTML: network-first, fallback al index cacheado si offline.
  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('/'))),
    );
    return;
  }

  // Resto: cache-first con fallback a red.
  event.respondWith(caches.match(req).then((cached) => cached || fetch(req)));
});
