/* eslint-disable no-restricted-globals */
/**
 * Smart Orga — Service Worker (v3)
 *
 * Stratégies :
 * - Données dynamiques (/api/*, Supabase, requêtes non-GET) : RÉSEAU UNIQUEMENT (jamais de cache périmé ou factice)
 * - Navigation HTML : Réseau d'abord, puis page hors connexion /offline.html en cas de coupure
 * - Ressources statiques même origine (JS, CSS, images, icônes) : Stale-While-Revalidate
 * - Polices Google Fonts : Cache-First avec expiration logique via versionnement
 * - Architecture Push Notifications prête pour une activation future (aucun service payant actif)
 */

const SW_VERSION = 'v4';
const STATIC_CACHE = `smartorga-static-${SW_VERSION}`;
const RUNTIME_CACHE = `smartorga-runtime-${SW_VERSION}`;
const FONTS_CACHE = `smartorga-fonts-${SW_VERSION}`;
const MAX_RUNTIME_ENTRIES = 80;

const PRECACHE_URLS = [
  '/offline.html',
  '/manifest.json',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/favicon-32x32.png',
  '/assets/aistudio/_______Smart_Orga_____________2c42259f.png',
];

function isSupabaseOrApiRequest(url) {
  const host = url.hostname.toLowerCase();
  if (host.endsWith('.supabase.co') || host.endsWith('.supabase.in') || host.includes('supabase')) {
    return true;
  }
  if (url.pathname.startsWith('/api/')) {
    return true;
  }
  // Exclure le trafic interne Vite / HMR en développement
  if (
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/@fs') ||
    url.pathname.startsWith('/@react-refresh') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return true;
  }
  return false;
}

function isGoogleFontsRequest(url) {
  return (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  );
}

function isStaticAssetRequest(url) {
  if (url.origin !== self.location.origin) return false;
  return (
    /\.(?:js|mjs|css|png|jpg|jpeg|webp|avif|svg|gif|ico|woff|woff2|ttf|json)$/i.test(
      url.pathname
    ) ||
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/src/assets/')
  );
}

async function trimCache(cacheName, maxItems) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxItems) {
      const toDelete = keys.slice(0, keys.length - maxItems);
      await Promise.all(toDelete.map((req) => cache.delete(req)));
    }
  } catch {
    // Ignorer silencieusement les erreurs de quota / nettoyage
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((assetUrl) =>
            cache.add(new Request(assetUrl, { cache: 'reload' }))
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([STATIC_CACHE, RUNTIME_CACHE, FONTS_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('smartorga-') && !validCaches.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Ne jamais intercepter les requêtes non-GET (réservations, uploads, auth, etc.)
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Ignorer les protocoles non HTTP(S) (chrome-extension, etc.)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Règle absolue : données Supabase, API et outils dev toujours en direct réseau
  if (isSupabaseOrApiRequest(url)) return;

  // Navigation HTML : Réseau d'abord -> page hors connexion élégante
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(STATIC_CACHE);
        const offlinePage = await cache.match('/offline.html');
        if (offlinePage) return offlinePage;
        return new Response(
          '<!doctype html><html lang="fr"><meta charset="utf-8"><title>Hors connexion — Smart Orga</title><body style="font-family:system-ui,sans-serif;text-align:center;padding:3rem 1.5rem"><h1>Vous êtes hors connexion</h1><p>Reconnectez-vous à Internet pour consulter les voyages et tarifs en temps réel.</p></body></html>',
          {
            status: 503,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          }
        );
      })
    );
    return;
  }

  // Polices Google Fonts : Cache-First
  if (isGoogleFontsRequest(url)) {
    event.respondWith(
      caches.open(FONTS_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && (response.ok || response.type === 'opaque')) {
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          return new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  // Ne pas mettre en cache le Service Worker lui-même ni le manifeste en mode stale
  if (url.pathname === '/sw.js' || url.pathname === '/manifest.json') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(request);
        return cached || Response.error();
      })
    );
    return;
  }

  // Ressources statiques locales : Stale-While-Revalidate
  if (isStaticAssetRequest(url)) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const cached =
          (await cache.match(request)) ||
          (await caches.open(STATIC_CACHE).then((sc) => sc.match(request)));

        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              cache.put(request, response.clone());
              trimCache(RUNTIME_CACHE, MAX_RUNTIME_ENTRIES);
            }
            return response;
          })
          .catch(() => undefined);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }
        const networkResponse = await networkPromise;
        return networkResponse || Response.error();
      })
    );
  }
});

// Messages internes (mise à jour contrôlée du SW / vidage du cache statique)
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (data.type === 'CLEAR_RUNTIME_CACHE') {
    event.waitUntil(caches.delete(RUNTIME_CACHE));
  }
});

// =============================================================================
// ARCHITECTURE NOTIFICATIONS PUSH (prête pour activation future)
// Aucune notification n'est envoyée ni demandée tant qu'un backend Web Push
// (clés VAPID) n'est pas configuré.
// =============================================================================
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {
    title: 'Smart Orga',
    body: 'Nouvelle actualité sur vos voyages organisés.',
    url: '/',
    icon: '/pwa-192x192.png',
    badge: '/pwa-96x96.png',
    tag: 'smartorga-notification',
  };

  try {
    const parsed = event.data.json();
    if (parsed && typeof parsed === 'object') {
      payload = {
        ...payload,
        ...(typeof parsed.title === 'string' && parsed.title.trim()
          ? { title: parsed.title.trim() }
          : {}),
        ...(typeof parsed.body === 'string' && parsed.body.trim()
          ? { body: parsed.body.trim() }
          : {}),
        ...(typeof parsed.url === 'string' && parsed.url.startsWith('/')
          ? { url: parsed.url }
          : {}),
        ...(typeof parsed.tag === 'string' && parsed.tag.trim()
          ? { tag: parsed.tag.trim() }
          : {}),
      };
    }
  } catch {
    const text = event.data.text();
    if (text && text.trim()) payload.body = text.trim();
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon,
      badge: payload.badge,
      tag: payload.tag,
      data: { url: payload.url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    event.notification.data &&
    typeof event.notification.data.url === 'string' &&
    event.notification.data.url.startsWith('/')
      ? event.notification.data.url
      : '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl);
          }
          return undefined;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
