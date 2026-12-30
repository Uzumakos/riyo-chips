// Riyo chips service worker: app shell cached for fast, offline-friendly loading.
// Bump VERSION whenever you deploy changes so phones pick up the new files.
const VERSION = "riyo-v1.5.0";
const SHELL = [
  "./", "index.html", "config.js", "manifest.webmanifest",
  "css/style.css", "js/core.js", "js/i18n.js", "js/hands.js", "js/api.js", "js/app.js",
  "assets/logo.png", "assets/logo-holiday.png", "assets/pack.png", "assets/hand-man.webp", "assets/hand-woman.webp", "assets/product-1-sq.jpg", "assets/product-2-sq.jpg", "assets/pay-moncash.png", "assets/pay-natcash.png",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png", "icons/favicon.png"
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Never cache the Google Apps Script API: orders and prices must be live.
  if (url.hostname.endsWith("script.google.com") || url.hostname.endsWith("googleusercontent.com")) return;
  // The admin is a separate app: never serve or cache it from the customer app.
  if (url.origin === location.origin && (url.pathname.includes("/admin") || url.pathname.endsWith("/js/admin.js"))) return;
  if (url.origin === location.origin) {
    // stale-while-revalidate for our own files
    e.respondWith(caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => cached);
      return cached || network;
    }));
  } else if (url.hostname.includes("fonts.g")) {
    e.respondWith(caches.open(VERSION + "-fonts").then(async (cache) => {
      const cached = await cache.match(req);
      if (cached) return cached;
      const res = await fetch(req); cache.put(req, res.clone()); return res;
    }));
  }
});
