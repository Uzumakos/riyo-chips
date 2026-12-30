// Riyo Admin service worker: lets the admin install as its own app.
// Network first, nothing about orders is cached; only the page shell is kept for a quick start.
const VERSION = "riyo-admin-v4";
const SHELL = ["./", "../css/style.css", "../config.js", "../js/core.js", "../js/i18n.js", "../js/api.js", "../js/admin.js",
  "../icons/admin-192.png", "../assets/logo.png", "../assets/logo-holiday.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("riyo-admin") && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(fetch(req).then((res) => { if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone())); return res; })
    .catch(() => caches.match(req, { ignoreSearch: true })));
});
