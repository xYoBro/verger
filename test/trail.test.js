// Run: node test/trail.test.js <disc.zip> <width> [screenshot folder]
// Every stage of a disc, at a given phone width: labels clear of the line, inside the column, apart from each other.
const { chromium } = require("/opt/node-tools/node_modules/playwright-core");
const [, , DISC, W, SHOTS] = process.argv;
const URL0 = process.env.URL || "http://127.0.0.1:8767/";
(async () => {
  const b = await chromium.launch({ executablePath: "/tmp/cft/x/chrome-headless-shell-linux64/chrome-headless-shell" });
  const c = await b.newContext({ viewport: { width: +W, height: 900 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const pg = await c.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(String(e)));
  await pg.goto(URL0); await pg.waitForSelector(".wordmark");
  await pg.setInputFiles("#pickDisc", DISC); await pg.waitForSelector("h1.big");
  await pg.goto(URL0 + "#/steps"); await pg.waitForSelector(".stages"); await pg.waitForTimeout(200);
  const check = () => pg.evaluate(() => {
    const out = [];
    document.querySelectorAll(".stage").forEach((st, si) => {
      const tw = st.querySelector(".tw"), T = tw.getBoundingClientRect();
      const pts = [];
      tw.querySelectorAll("path").forEach((pa) => { const m = pa.getScreenCTM(), L = pa.getTotalLength(); for (let i = 0; i <= 60; i++) { const q = pa.getPointAtLength((L * i) / 60); pts.push([m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]); } });
      const labs = [...tw.querySelectorAll("a.lb")].map((a) => a.getBoundingClientRect());
      labs.forEach((r, li) => {
        const hit = pts.find(([x, y]) => x > r.left - 3 && x < r.right + 3 && y > r.top - 3 && y < r.bottom + 3);
        if (hit) out.push(`stage ${si + 1} label ${li}: line crosses label`);
        if (r.left < T.left - 1 || r.right > T.right + 1) out.push(`stage ${si + 1} label ${li}: outside column`);
        labs.forEach((o, oi) => { if (oi > li && !(o.left > r.right || o.right < r.left || o.top > r.bottom || o.bottom < r.top)) out.push(`stage ${si + 1} labels ${li}/${oi} overlap`); });
        tw.querySelectorAll("a.tn").forEach((n, ni) => { const q = n.getBoundingClientRect(), cx = (q.left + q.right) / 2, cy = (q.top + q.bottom) / 2; if (cx > r.left && cx < r.right && cy > r.top && cy < r.bottom) out.push(`stage ${si + 1} label ${li} covers node ${ni}`); });
      });
    });
    return { out, shapes: [...document.querySelectorAll(".tw svg")].map((s) => s.innerHTML.replace(/class="[^"]*"/g, "")), stages: document.querySelectorAll(".stage").length };
  });
  const a = await check();
  console.log(`${W}px: ${a.stages} stages, ${a.out.length ? a.out.join("; ") : "all labels clear"}`);
  const distinct = new Set(a.shapes.map((x) => x.replace(/[\d.]+/g, (m) => Math.round(+m / 20)))).size;
  console.log(`distinct shapes: ${new Set(a.shapes).size} of ${a.shapes.length}`);
  // persists: reload, and after a day is done
  await pg.reload(); await pg.waitForSelector(".stages");
  const b2 = await check();
  await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem("verger.v1")); const id = Object.keys(s.prog)[0] || null; return id; });
  await pg.evaluate(async () => {
    const s = JSON.parse(localStorage.getItem("verger.v1")); const d = s.current;
    const db = await new Promise((ok) => { const r = indexedDB.open("verger", 1); r.onsuccess = () => ok(r.result); });
    const rec = await new Promise((ok) => { const g = db.transaction("discs").objectStore("discs").get(d); g.onsuccess = () => ok(g.result); });
    s.prog[d] = s.prog[d] || { done: {}, pos: {} };
    rec.manifest.steps.slice(0, 4).forEach((x) => (s.prog[d].done[x.id] = "2026-12-09"));
    localStorage.setItem("verger.v1", JSON.stringify(s));
  });
  await pg.reload(); await pg.waitForSelector(".stages"); await pg.waitForTimeout(150);
  const c2 = await check();
  console.log("same after reload:", JSON.stringify(a.shapes) === JSON.stringify(b2.shapes), "| same after days done:", JSON.stringify(a.shapes) === JSON.stringify(c2.shapes), c2.out.length ? c2.out.join("; ") : "");
  if (SHOTS) {
    const n = await pg.$$eval(".stage", (x) => x.length);
    for (let k = 0; k < n; k++) {
      await pg.evaluate((k) => { const b = document.querySelector(".stages"); b.scrollLeft = k * b.clientWidth; window.scrollTo(0, 0); }, k);
      await pg.waitForTimeout(250);
      await pg.screenshot({ path: `${SHOTS}/stage-${W}-${k + 1}.png`, fullPage: true });
    }
  }
  console.log("errors:", errs.length ? errs : "none");
  if (a.out.length || c2.out.length || errs.length || JSON.stringify(a.shapes) !== JSON.stringify(c2.shapes)) process.exitCode = 1;
  await b.close();
})();
