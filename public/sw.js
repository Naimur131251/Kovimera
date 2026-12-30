/* Kovimera service worker — Phase 4 PWA.
 * Strategy:
 *  - App shell + static assets: cache-first (instant repeat opens).
 *  - Page navigations: network-first, fall back to cache, then /offline.html.
 *  - Concept/lesson GET API responses: stale-while-revalidate so opened
 *    lessons stay readable offline (cross-origin API included).
 *  - Everything else (POST, auth, feed mutations): network only.
 * Bump CACHE_VERSION on breaking shell changes; old caches are cleaned on
 * activate and the page offers a one-tap update (no stale trap).
 */
const CACHE_VERSION = "kovimera-v4";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const API_CACHE = `${CACHE_VERSION}-api`;
const SHELL_URLS = [
  "/",
  "/home",
  "/learn",
  "/offline.html",
  "/manifest.webmanifest",
  "/kovimera-icon.svg",
  "/kovimera-icon-192.png",
  "/kovimera-icon-512.png",
  "/kovimera-maskable-512.png",
  "/apple-touch-icon.png",
  "/favicon.ico",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      // Best effort: one failed URL must not block installation.
      Promise.allSettled(SHELL_URLS.map((url) => cache.add(url))),
    ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => !k.startsWith(CACHE_VERSION)).map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

// Page asks us to take over immediately when the user taps "Update".
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

const isLessonApi = (url) =>
  /\/api\/(concepts|compare)(\/|$)/.test(url.pathname);

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return; // mutations: network only
  const url = new URL(request.url);

  // Lesson/concept API: stale-while-revalidate (offline-readable lessons).
  if (isLessonApi(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(API_CACHE);
        const cached = await cache.match(request);
        const network = fetch(request)
          .then((res) => {
            if (res && res.ok) cache.put(request, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })(),
    );
    return;
  }

  if (url.origin !== self.location.origin) return; // other APIs: network

  // Navigations: network-first so deploys land immediately when online.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(request);
          const cache = await caches.open(SHELL_CACHE);
          if (res && res.ok) cache.put(request, res.clone());
          return res;
        } catch {
          const cached = await caches.match(request, { ignoreSearch: true });
          return cached || caches.match("/offline.html");
        }
      })(),
    );
    return;
  }

  // Static assets (JS/CSS/images/fonts): cache-first, fill on miss.
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const res = await fetch(request);
      if (res && res.ok) {
        const cache = await caches.open(SHELL_CACHE);
        cache.put(request, res.clone());
      }
      return res;
    })(),
  );
});

// ---- Web Push ---------------------------------------------------------------
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Kovimera";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "Keep your streak alive — one small lesson today.",
      icon: "/kovimera-icon-192.png",
      badge: "/kovimera-icon-192.png",
      data: { url: data.url || "/home" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/home";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const win of windows) {
        if (new URL(win.url).origin === self.location.origin) {
          await win.focus();
          if ("navigate" in win) win.navigate(target).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
