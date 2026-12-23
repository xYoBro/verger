// Verger service worker: keeps the player itself working offline.
// Cartridges never pass through here; they live in the phone's own storage.
//
// The rule: only the real Verger, whole, is ever kept. A network's sign-in or block page, an error, a redirect or a
// page cut short never takes its place, and a network that goes quiet is waited for only so long (WAIT).
// Change VERSION whenever a file in SHELL changes: phones then take the new one up while they're open.
const VERSION = 66, WAIT = 3000, PAGE = "index.html", MARK = '<meta name="kept-app" content="verger">';
const SHELL = [PAGE, "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
// Two copies of Verger can share one web address (Sacristy carries its own). Each keeps and clears only its own cache.
const SCOPE = self.registration.scope, MINE = "verger " + new URL(SCOPE).pathname + " ", CACHE = MINE + VERSION;
const at = (name) => new URL(name, SCOPE).href;
const kept = async (name) => { try { return await (await caches.open(CACHE)).match(at(name)); } catch (e) { return undefined; } };
// The file from the site, asked for afresh, read to its end and known to be ours; kept before it's handed over.
async function fresh(name, must, signal) {
  const res = await fetch(at(name), { cache: "no-cache", redirect: "error", signal }), type = res.headers.get("content-type") || "";
  if (!res.ok) throw new Error("HTTP " + res.status);
  const body = name === PAGE ? await res.text() : await res.blob();
  if (name === PAGE ? !(body.includes(MARK) && body.trimEnd().endsWith("</html>")) : /text\/html/i.test(type)) throw new Error("Not Verger's: " + name);
  const good = new Response(body, { headers: { "Content-Type": type || "text/html; charset=utf-8" } });
  try { await (await caches.open(CACHE)).put(at(name), good.clone()); } catch (e) { if (must) throw e; }   // a full phone still opens it
  return good;
}
self.addEventListener("install", (e) => { e.waitUntil(Promise.all(SHELL.map((name) => fresh(name, true))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith(MINE) && k !== CACHE) await caches.delete(k);
      else if (/^verger-v\d+$/.test(k)) {   // from before each copy had its own: take out only what was this one's
        const old = await caches.open(k); let left = 0;
        for (const r of await old.keys()) if (r.url.startsWith(SCOPE)) await old.delete(r); else left++;
        if (!left) await caches.delete(k);
      }
    }
    await self.clients.claim();
  })());
});
let asking = null;
self.addEventListener("fetch", (e) => {
  const r = e.request, url = new URL(r.url), base = new URL(SCOPE);
  if (r.method !== "GET" || r.headers.has("range") || url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  const name = url.pathname.slice(base.pathname.length);
  if (r.mode === "navigate" ? name && name !== PAGE : name === PAGE || !SHELL.includes(name)) return;
  if (r.mode !== "navigate") { e.respondWith(kept(name).then((have) => have || fresh(name)).catch(() => fetch(r))); return; }
  if (asking) asking.abort();   // one that's still hanging from the last time would hold this one up
  const net = fresh(PAGE, false, (asking = new AbortController()).signal);
  e.waitUntil(net.catch(() => {}));   // a slow one goes on behind the kept copy, and is there the next time
  e.respondWith((async () => {
    const have = await kept(PAGE);
    if (!have) return net.catch(() => fetch(r));   // nothing kept yet: whatever the network says, its sign-in page included
    return Promise.race([net.catch(() => have), new Promise((done) => setTimeout(done, WAIT, have))]);
  })());
});
