// Verger service worker: keeps the player itself working offline.
// Cartridges never pass through here; they live in the phone's own storage.
const CACHE = "verger-v64";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("verger-v") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || r.headers.has("range") || new URL(r.url).origin !== location.origin) return;
  const scope = self.registration.scope, url = new URL(r.url);
  if (!r.url.startsWith(scope)) return;
  if (r.mode === "navigate") {
    const rel = url.pathname.slice(new URL(scope).pathname.length);
    if (rel && rel !== "index.html") return;
    // Only a good page replaces the kept one: if the site ever goes away (404, error page),
    // the installed app keeps opening the player it already has.
    e.respondWith(fetch(r).then((res) => {
      if (!res.ok) return caches.match("index.html").then((hit) => hit || res);
      const c = res.clone(); return caches.open(CACHE).then(x => x.put("index.html", c)).catch(() => {}).then(() => res);
    }).catch(() => caches.match("index.html")));
    return;
  }
  e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => {
    if (res.ok && !r.url.includes("/samples/")) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); }
    return res;
  })));
});
