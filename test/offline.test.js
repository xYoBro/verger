// The app that opens with no signal, in real Chrome: whatever a network does, the last good Verger is still there.
// A network can answer with its own sign-in page, stop answering, or cut a page short. None of these may replace the
// copy kept on the phone, and none may leave someone looking at a white screen.
//   CHROME=/path/to/chrome node test/offline.test.js
const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = process.env.PAGE_ROOT || path.join(__dirname, "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const SIGN_IN = "<!doctype html><html><head><title>Guest Wi-Fi</title></head><body><h1>Sign in to continue</h1></body></html>";
const PROMPT = 5000;   // the longest anyone waits before the kept app opens, in ms
let failed = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) failed++; };

// The site as GitHub Pages serves it, at Verger's own address and at a second one beside it (Sacristy carries a copy).
let mode = "good", edition = "one", worker = "", age = 0;
const server = http.createServer((req, res) => {
  const url = req.url.split("?")[0], m = /^(?:\/sacristy)?\/verger\/(.*)$/.exec(url), name = m ? m[1] || "index.html" : "";
  if (mode === "down") return req.socket.destroy();
  if (mode === "silent") return;                                   // connected, and nothing ever comes
  if (mode === "sign-in" || url === "/sign-in") return res.writeHead(200, { "Content-Type": "text/html" }).end(SIGN_IN);
  if (mode === "sent on") return res.writeHead(302, { Location: "/sign-in" }).end();
  if (mode === "gone") return res.writeHead(404, { "Content-Type": "text/html" }).end("<h1>404</h1>");
  const file = path.join(ROOT, name);
  if (url === "/blank") return res.writeHead(200, { "Content-Type": "text/html" }).end("<p>blank</p>");
  if (!m || !fs.existsSync(file)) return res.writeHead(404).end();
  let body = fs.readFileSync(file);
  if (name === "index.html") body = Buffer.from(body.toString().replace("<body>", `<body data-edition="${edition}">`));
  // "another version": at Verger's own address only, as when the two copies are a release apart
  if (name === "sw.js" && worker.startsWith("//")) { if (!url.startsWith("/sacristy")) body = Buffer.from(body.toString().replace(/verger-v\d+/, "verger-v999").replace(/VERSION = \d+/, "VERSION = 999")); }
  else if (name === "sw.js" && worker) body = Buffer.concat([body, Buffer.from("\n// " + worker)]);
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Content-Length": body.length, "Cache-Control": "max-age=" + age });
  if (mode === "stuck" && name === "index.html") return res.write(body.subarray(0, body.length >> 1));   // half of it, then nothing
  if (mode === "cut" && name === "index.html") return res.write(body.subarray(0, body.length >> 1), () => req.socket.destroy());
  res.end(body);
});

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const at = "http://127.0.0.1:" + server.address().port, browser = await chromium.launch({ executablePath: process.env.CHROME });
  const isApp = (page) => page.waitForFunction(() => document.title === "Verger" && document.querySelector("#app")?.innerText.trim(), null, { timeout: 2500 }).then(() => true, () => false);
  const edit = (page) => page.evaluate(() => document.body.dataset.edition).catch(() => "");
  // a phone that has opened Verger once with a good signal
  const phone = async (where = "/verger/") => {
    mode = "good"; edition = "one"; worker = ""; age = 0;
    const ctx = await browser.newContext(), page = await ctx.newPage(); page.setDefaultTimeout(15000);
    await page.goto(at + where); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => navigator.serviceWorker.controller);
    return { ctx, page };
  };
  const open = async (page, where = "/verger/") => { const t = Date.now(); await page.goto(at + where, { waitUntil: "domcontentloaded", timeout: 12000 }).catch(() => {}); return Date.now() - t; };

  for (const [m, said] of [["sign-in", "a sign-in page in Verger's place"], ["sent on", "being sent on to a sign-in page"], ["gone", "the site gone"], ["cut", "a page cut short"], ["silent", "a network that never answers"], ["stuck", "a page that stops half way"], ["down", "no network"]]) {
    const { ctx, page } = await phone(); mode = m;
    const took = await open(page), now = await isApp(page);
    ok(now && took < PROMPT, `${said}: Verger opens, and promptly (${now ? took + " ms" : "it didn't"})`);
    await page.waitForTimeout(300); mode = "down"; await open(page);
    ok(await isApp(page), `after ${said}, it still opens with no signal`);
    await ctx.close();
  }

  { // the network comes good again
    const { ctx, page } = await phone(); age = 600; await open(page); edition = "two"; await open(page);   // GitHub Pages lets a browser reuse a page for ten minutes
    ok(await edit(page) === "two", "with a good signal the newest Verger opens, not an old kept one");
    mode = "down"; await open(page); ok(await edit(page) === "two", "and it's the one kept"); age = 0;
    // slow, not dead: the kept one opens, and the new one is there next time
    mode = "silent"; edition = "three"; await open(page); ok(await edit(page) === "two", "on a bad signal the kept one opens");
    mode = "good"; await open(page); ok(await edit(page) === "three", "and the newer one once the signal is back");
    await ctx.close();
  }
  { // an update arrives while a network is putting its own page in the way of some of it
    const { ctx, page } = await phone(); worker = "a newer worker"; mode = "sign-in";
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update().catch(() => {}); }); await page.waitForTimeout(500);
    mode = "down"; await open(page); ok(await isApp(page), "an update tried behind a sign-in page changes nothing");
    await ctx.close();
  }
  { // a new version is taken up by a reload, but never under a cartridge that's being loaded
    const { ctx, page } = await phone(); await open(page); await isApp(page); worker = "a newer worker"; await page.evaluate(() => { window.same = true; document.querySelector("#busy").classList.remove("hidden"); navigator.serviceWorker.addEventListener("controllerchange", () => { window.changed = true; }); });
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); }); await page.waitForFunction(() => window.changed); await page.waitForTimeout(800);
    ok(await page.evaluate(() => window.same === true), "a new version waits while a cartridge is loading");
    await page.evaluate(() => document.querySelector("#busy").classList.add("hidden")); ok(await page.waitForFunction(() => !window.same && document.title === "Verger", null, { timeout: 9000 }).then(() => true, () => false), "and is taken up once it's in");
    await ctx.close();
  }
  { // Verger has two addresses on one site. Each keeps its own copy, whichever updates first.
    const { ctx, page } = await phone("/sacristy/verger/"); worker = "// another version"; await open(page);
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistrations()).filter((r) => r.active).length === 2); await page.waitForTimeout(500);
    mode = "down"; await open(page, "/sacristy/verger/"); ok(await isApp(page), "a copy at another address still opens after a different version is installed here");
    await open(page); ok(await isApp(page), "and so does this one");
    await ctx.close();
  }
  { // what older Vergers kept together is cleared only where it's this one's own
    mode = "good"; worker = ""; const ctx = await browser.newContext(), page = await ctx.newPage(); await page.goto(at + "/blank");
    await page.evaluate(async () => { const c = await caches.open("verger-v65"); for (const p of ["/verger/index.html", "/sacristy/verger/index.html"]) await c.put(p, new Response("kept " + p)); });
    await page.goto(at + "/verger/"); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(500);
    const left = await page.evaluate(async () => (await (await caches.open("verger-v65")).keys()).map((r) => new URL(r.url).pathname));
    ok(left.join() === "/sacristy/verger/index.html", "an older copy's page at the other address is left alone (" + left.join() + ")");
    await ctx.close();
  }
  { // a phone that never opened it before is told the truth: the network's own page, to sign in on
    mode = "good"; const { ctx, page } = await phone(); await page.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); });
    mode = "sign-in"; await open(page); ok(await page.title() === "Guest Wi-Fi", "with nothing kept yet, the network's own page shows, so it can be signed in to");
    await ctx.close();
  }
  { // what's checked for has to be there: a page without its mark would never be kept
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8"), mark = (/MARK = '([^']+)'/.exec(sw) || [])[1];
    ok(mark && html.includes(mark) && html.trimEnd().endsWith("</html>"), "index.html carries the mark sw.js looks for");
  }
  await browser.close(); server.closeAllConnections(); server.close();
  console.log(failed ? `RED: ${failed} failed` : "GREEN"); process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
