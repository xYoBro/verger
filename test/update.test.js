// A newer copy of a cartridge, loaded over the one on the phone, and the phone's Back with the player open. In real Chrome.
// What was finished stays finished, whatever changed; the daily lock holds; only a paused moment in a recording that was
// replaced starts over. Back puts the player away and leaves one screen for one press.
//   node test/update.test.js        (PLAYWRIGHT and CHROME point at playwright-core and a Chrome; it serves itself)
const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
const http = require("http"), fs = require("fs"), path = require("path"), F = require("./fixtures.js");
const ROOT = process.env.PAGE_ROOT || path.join(__dirname, "..");
let bad = 0; const ok = (c, name, got) => { if (!c) bad++; console.log(`${c ? "PASS" : "FAIL"} ${name}${c || got === undefined ? "" : ": " + JSON.stringify(got)}`); };
const TYPES = { html: "text/html", js: "text/javascript", png: "image/png", webmanifest: "application/manifest+json" };
// The plan as a zip. news: recordings read again; again: the same reading, finished again; edit: anything else done to its manifest.
function planZip(news = [], edit = () => {}, again = []) {
  const m = structuredClone(F.plan), files = {};
  for (const t of m.tracks) { const w = F.wav(t.seconds + (news.includes(t.id) ? 1 : 0)); if (again.includes(t.id)) for (let i = 900; i < 1200; i++) w[i] = 110 + (i % 40); files[t.src] = w; }
  edit(m); files["verger.json"] = JSON.stringify(m); return F.zip(files);
}
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, q.url.split(/[?#]/)[0].replace(/\/$/, "/index.html")); fs.readFile(f, (e, d) => { if (e) return r.writeHead(404).end(); r.setHeader("Content-Type", TYPES[f.split(".").pop()] || "application/octet-stream"); r.end(d); }); });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(9000); page.on("pageerror", (e) => errors.push(e.message));
  try {
    const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv"); };
    let pick = "#pickDisc"; const load = async (buffer) => { await page.evaluate(() => (document.querySelector("#toast").textContent = "")); await page.setInputFiles(pick, { name: "plan.verger.zip", mimeType: "application/zip", buffer }); await page.waitForFunction(() => /loaded/.test(document.querySelector("#toast").textContent)); };
    const prog = () => page.evaluate(() => JSON.parse(localStorage["verger.v1"]).prog["fixture-plan"]);
    const text = () => page.evaluate(() => document.querySelector("#app").innerText);
    const set = async (p) => { await page.evaluate((p) => { const s = JSON.parse(localStorage["verger.v1"]); s.prog["fixture-plan"] = p; localStorage["verger.v1"] = JSON.stringify(s); }, p); await page.reload(); await page.waitForSelector("#app > *"); };
    await page.goto(url); await load(planZip());
    // yesterday Day 1, today Day 2; in the middle of a book, with one chapter of it heard
    const place = { done: { "d-001": day(-1), "d-002": day(0) }, pos: { "d-003": 2 }, c: { at: { "b-1": { k: 1, t: 3, at: 5 }, "b-2": { k: 0, t: 2, at: 6 } }, heard: { "r-01-1": day(-1) }, last: "b-1" } };
    await set(place);
    ok(/tomorrow/i.test(await text()), "before: Day 3 opens tomorrow");
    // every recording read again but one, new words, a new title, Book Two renamed
    await load(planZip(["r-01-1", "r-01-2", "r-01-3", "r-02-2"], (m) => { m.title = "A Reading Plan, second reading"; m.steps[0].title = "Start here"; m.collection.sections[0].items[1].title = "The second book"; }, ["r-02-1"]));
    let now = await prog();
    ok(JSON.stringify(now.done) === JSON.stringify(place.done), "every day done stays done when its recordings are replaced", now.done);
    await page.goto(url + "#/"); ok(/tomorrow/i.test(await text()), "and tomorrow's day stays locked until tomorrow");
    ok(!now.pos["d-003"], "a paused day with a new recording starts from its beginning", now.pos);
    ok(now.c.heard["r-01-1"], "a chapter heard stays heard");
    ok(now.c.at["b-1"].k === 1 && now.c.at["b-1"].t === 0, "a book paused in a replaced chapter carries on from that chapter's beginning", now.c.at["b-1"]);
    ok(now.c.at["b-2"].t === 2, "and one paused in a reading that was only finished again keeps the very moment", now.c.at["b-2"]);
    // a day added before the end and one taken out: ids hold the place, not the order
    await load(planZip([], (m) => { m.steps.splice(1, 0, { id: "d-new", label: "Extra", title: "An extra reading", tracks: ["r-01-3"] }); }));
    now = await prog(); ok(now.done["d-001"] && now.done["d-002"], "a day added in the middle leaves the finished ones finished", now.done);
    await page.goto(url + "#/"); let t = await text(); ok(/Day 3/.test(t) && /tomorrow/i.test(t) && /Added since · An extra reading/.test(t), "the next day is still Day 3, tomorrow, and the added one is a line under it", t.slice(0, 200));
    await page.click("text=Added since"); ok(await page.waitForSelector('[data-act="play"]', { timeout: 5000 }).then(() => true, () => false), "which opens now");
    // today's day taken out of the cartridge: tomorrow's still waits
    await load(planZip([], (m) => { m.steps.splice(1, 1); })); ok(/tomorrow/i.test(await text()), "taking out the day finished today doesn't open tomorrow's");
    await load(planZip()); ok((await prog()).done["d-002"], "and it's still finished when it comes back");

    // a finished day moved to the end: the days between are still to come, one at a time
    await set({ done: { "d-001": day(-2), "d-002": day(-1) }, pos: {} });
    await load(planZip([], (m) => { m.steps.push(...m.steps.splice(1, 1)); })); await page.goto(url + "#/"); t = await text();
    ok(!/All done/i.test(t) && /Day 3/.test(t) && !/opens tomorrow/i.test(t.split("Day 3")[0]) && await page.isVisible('#app [data-act="play"]'), "a finished day moved to the end doesn't skip the ones between", t.slice(0, 200));
    await load(planZip());

    // ---------- what plays after an update is the update ----------
    await set({ done: {}, pos: {} }); await page.click('#app [data-act="play"]'); await page.waitForFunction(() => document.querySelector("#audio").currentTime > 0.4); await page.click('[data-act="close"]');
    await load(planZip(["r-01-1"])); ok(!(await prog()).pos["d-001"], "a new reading of the day clears the paused moment");
    await page.click('#app [data-act="play"]'); await page.waitForFunction(() => document.querySelector("#audio").duration > 0); const len = await page.evaluate(() => document.querySelector("#audio").duration);
    ok(Math.abs(len - 7) < 0.1, "and Play plays the new one", len); await page.click('[data-act="close"]');

    // ---------- a cartridge installed before Verger kept a map of its recordings ----------
    const forget = () => page.evaluate(() => new Promise((ok) => { const q = indexedDB.open("verger"); q.onsuccess = () => { const st = q.result.transaction("discs", "readwrite").objectStore("discs"), g = st.get("fixture-plan"); g.onsuccess = () => { delete g.result.listeningMap; st.put(g.result, "fixture-plan").onsuccess = () => { q.result.close(); ok(); }; }; }; }));
    await load(planZip()); await forget(); await set({ done: { "d-001": day(-1) }, pos: { "d-002": 2, "d-003": 9 } });
    await load(planZip(["r-01-3"])); now = await prog(); ok(now.done["d-001"] && !now.pos["d-002"] && now.pos["d-003"] === 9, "one from before the map keeps what's finished and only the moments still true", now);

    // ---------- installed on the phone, then read straight from a ZIP, and back ----------
    const direct = async (buffer, name) => { await page.goto(url + "#/shelf"); await page.setInputFiles("#pickFile", { name, mimeType: "application/zip", buffer }); await page.waitForFunction(() => /^@zip-/.test(JSON.parse(localStorage["verger.v1"]).current)); await page.waitForTimeout(300); };
    const cur = () => page.evaluate(() => { const s = JSON.parse(localStorage["verger.v1"]); return s.prog[s.current]; });
    await load(planZip()); await set({ done: { "d-001": day(-2), "d-002": day(0) }, pos: {} });
    await direct(planZip(["r-01-1"]), "direct.verger.zip"); now = await cur(); ok(now && now.done["d-001"] && now.done["d-002"], "a copy read straight from its ZIP starts from the installed one's place", now);
    await page.goto(url + "#/"); ok(/tomorrow/i.test(await text()), "with tomorrow's day still locked");
    await page.evaluate(([d]) => { const s = JSON.parse(localStorage["verger.v1"]); s.prog[s.current].done["d-003"] = d; s.used = s.used || {}; s.used[s.current] = Date.now() + 1000; localStorage["verger.v1"] = JSON.stringify(s); }, [day(0)]);
    await page.reload(); await page.waitForSelector("#app > *"); await page.goto(url + "#/shelf"); pick = "#pickOffline"; await load(planZip()); now = await prog(); ok(now.done["d-003"] && now.done["d-001"], "and installing again takes the newer place from the ZIP", now);

    // days with a title and no label
    // days with a title and no label of their own are named by their number, everywhere
    await load(planZip([], (m) => m.steps.forEach((x) => delete x.label))); await set({ done: { "d-001": day(0) }, pos: {} });
    ok(/Day 1 done/.test(await text()) && !/undefined/.test(await page.evaluate(() => document.querySelector("#app").outerHTML + document.querySelector("#tabs").outerHTML)), "a day with no label is Day 1, not blank", (await text()).slice(0, 80));

    // ---------- the phone's Back, with the player open ----------
    await load(planZip()); await set({ done: {}, pos: {} });
    const hidden = () => page.evaluate(() => document.querySelector("#player").classList.contains("hidden")), hash = () => page.evaluate(() => location.hash || "#/"), paused = () => page.evaluate(() => document.querySelector("#audio").paused);
    const go = async (h) => { await page.evaluate((x) => (location.hash = x), h); await page.waitForTimeout(150); };
    const play = async () => { await page.click('#app [data-act="play"]'); await page.waitForFunction(() => !document.querySelector("#player").classList.contains("hidden") && !document.querySelector("#audio").paused); };
    await go("#/steps"); await go("#/step/0"); await play(); await page.waitForTimeout(1200); await page.goBack(); await page.waitForTimeout(200);
    ok(await hidden() && await paused() && (await hash()) === "#/step/0", "Back puts the player away, stops it, and stays on the day", await hash());
    ok((await prog()).pos["d-001"] > 0.5, "and keeps the place in it", (await prog()).pos);
    await page.goBack(); await page.waitForTimeout(200); ok((await hash()) === "#/steps", "Back once more goes to the screen before", await hash());
    await page.goForward(); await page.waitForTimeout(200); ok((await hash()) === "#/step/0" && await hidden(), "Forward goes to the day, with the player still away");
    await play(); await page.click('[data-act="close"]'); await page.waitForTimeout(200); ok(await hidden() && (await hash()) === "#/step/0", "✕ closes it the same way");
    await page.goBack(); await page.waitForTimeout(200); ok((await hash()) === "#/steps", "and leaves no extra press behind", await hash());
    await go("#/step/0"); await play(); await page.reload(); await page.waitForSelector("#app > *"); await page.waitForTimeout(300);
    ok(await hidden() && (await hash()) === "#/step/0", "opened again mid-recording, it opens on the day"); await page.goBack(); await page.waitForTimeout(200); ok((await hash()) === "#/steps", "and one Back leaves it", await hash());
    // played to the end: Afterwards, and Back from there is the day
    await go("#/step/0"); await play(); await page.evaluate(() => { document.querySelector("#audio").currentTime = 1e6; }); await page.waitForTimeout(600);
    for (let k = 0; k < 3 && !(await hidden()); k++) { await page.evaluate(() => { const a = document.querySelector("#audio"); a.currentTime = Math.max(0, a.duration - 0.2); a.play().catch(() => {}); }); await page.waitForTimeout(900); }
    ok(await hidden() && (await hash()) === "#/p/0/after", "at the end it goes on to Afterwards", await hash());
    await page.goBack(); await page.waitForTimeout(200); ok((await hash()) === "#/step/0" && await hidden(), "and Back from there is the day", await hash());
    await page.goBack(); await page.waitForTimeout(200); ok((await hash()) === "#/steps", "then the screen before it", await hash());
    ok(!errors.length, "no page errors", errors);
  } catch (e) { bad++; console.log("FAIL " + e.stack); } finally { await browser.close(); srv.close(); }
  process.exit(bad ? 1 : 0);
})();
