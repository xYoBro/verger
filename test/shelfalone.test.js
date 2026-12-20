// Run: npm i jsdom fake-indexeddb, then node test/shelfalone.test.js index.html
// A cartridge that is a shelf alone (no steps, a collection): it loads, opens on its shelf with no Today or Days,
// shows each item's date, and says on Cartridges where it begins or carries on (never "Finished").
require("fake-indexeddb/auto");
const { JSDOM } = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, "..", "index.html"), "utf8");
const C = require("../tools/check.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const T = (id, title, seconds) => ({ id, src: `audio/${id}.mp3`, title, seconds });
const shelf = { verger: 1, id: "home-life", title: "Home life", pace: "free", shelf: "Family",
  tracks: [T("r-0001", "First snow", 61), T("r-0002", "Grace before dinner", 30), T("r-0003", "A bedtime story", 300)],
  collection: { word: "Recordings", title: "", unit: "recording", units: "recordings", sections: [
    { title: "2026", items: [{ id: "i-r-0001", title: "First snow", date: "2026-12-10", tracks: ["r-0001"] }, { id: "i-r-0002", title: "Grace before dinner", date: "2026-12", tracks: ["r-0002"] }] },
    { title: "2025", items: [{ id: "i-r-0003", title: "A bedtime story", date: "2025", tracks: ["r-0003"] }] }] } };
const course = { verger: 1, id: "c", title: "A Course", words: { step: "Day", steps: "Days", group: "Stage", library: "Notes", libraryTitle: "" }, groups: [], library: [], pace: "free",
  steps: [{ id: "c-1", title: "One", label: "Day 1", audio: "audio/1.mp3" }] };

// the check: a shelf alone passes, no steps and no shelf still fails, a date written oddly is worth a warning
ok(C.check(shelf).errors.length === 0, "a shelf alone passes the check: " + C.check(shelf).errors.join(" "));
ok(/no steps/.test(C.check({ verger: 1, id: "x", title: "X" }).errors.join(" ")), "no steps and no shelf still fails");
ok(/no steps/.test(C.check({ verger: 1, id: "x", title: "X", steps: [], collection: { sections: [{ items: [] }] } }).errors.join(" ")), "an empty shelf with no steps still fails");
ok(/date "Dec 10"/.test(C.check(Object.assign(JSON.parse(JSON.stringify(shelf)), { collection: { ...shelf.collection, sections: [{ title: "x", items: [{ id: "a", title: "A", date: "Dec 10", tracks: ["r-0001"] }] }] } })).warnings.join(" ")), "an odd date is worth a warning");

(async () => {
  async function phone(discs, S) {
    const dom = new JSDOM(html.replace(/<script[^>]*src=[^>]*><\/script>/g, ""), { url: "https://x.test/", runScripts: "outside-only", pretendToBeVisual: true });
    const w = dom.window;
    w.indexedDB = new (require("fake-indexeddb/lib/FDBFactory"))(); w.IDBKeyRange = IDBKeyRange; w.localStorage.setItem("verger.v1", JSON.stringify(S));
    w.matchMedia = () => ({ matches: false, addEventListener() {} }); w.HTMLMediaElement.prototype.load = () => {}; w.HTMLMediaElement.prototype.pause = () => {};
    await new Promise((res) => { const r = w.indexedDB.open("verger", 1); r.onupgradeneeded = () => { r.result.createObjectStore("discs"); r.result.createObjectStore("media"); }; r.onsuccess = () => { const tx = r.result.transaction("discs", "readwrite"); for (const m of discs) tx.objectStore("discs").put({ manifest: m }, m.id); tx.oncomplete = () => { r.result.close(); res(); }; }; });
    w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n"));
    await wait(300);
    return w;
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const text = (w, s) => (w.document.querySelector(s) || {}).textContent || "";
  const manifest = (m) => { const f = new Function(html.match(/\nfunction checkManifest\(m\) \{[\s\S]*?\n  return m;\n\}/)[0] + "\nreturn checkManifest;")(); return f(JSON.parse(JSON.stringify(m))); };

  // alone on the phone
  let w = await phone([manifest(shelf)], { current: "home-life", prog: {}, durs: {} });
  const tabs = [...w.document.querySelectorAll("#tabs a span")].map((x) => x.textContent);
  ok(tabs.join(",") === "Recordings,Cartridges", "tabs are the shelf and Cartridges, no Today or Days: " + tabs.join(", "));
  ok(/Recordings/.test(text(w, "#app h1.big")) && /Home life/.test(text(w, "#app .eyebrow")), "it opens on its shelf, under its name");
  ok(/Start here/.test(text(w, "#app")) && /First snow/.test(text(w, ".contcard")), "Start here is the first item");
  w.document.querySelector('[data-act="allitems"]').click(); await wait(80);
  ok(w.document.activeElement.matches('[data-act="allitems"]'), "disclosure retains focus after expansion");
  w.location.hash = "#/c/i-r-0002"; await wait(120);
  ok(w.document.activeElement.matches("h2.page-title"), "detail heading receives focus");
  w.location.hash = "#/"; await wait(120);
  ok(w.document.activeElement.hash === "#/c/i-r-0002", "return to the same archive recording");
  const rows = [...w.document.querySelectorAll("#app a.row")].map((r) => r.textContent.replace(/\s+/g, " ").trim());
  console.log(rows.join("\n"));
  ok(/First snow.*December 10, 2026/.test(rows[0]) && /Grace before dinner.*December 2026/.test(rows[1]) && /A bedtime story.*2025/.test(rows[2]), "each item shows its date in words");
  w.location.hash = "#/c/i-r-0001"; await wait(120);
  ok(/December 10, 2026/.test(text(w, "#app .eyebrow")) && /First snow/.test(text(w, "#app h2")), "the item's page shows its date");
  for (const h of ["#/steps", "#/step/0", "#/nowhere"]) { w.location.hash = h; await wait(80); ok(/Recordings/.test(text(w, "#app h1.big")), `${h} shows the shelf, not an empty path`); }
  w.location.hash = "#/shelf"; await wait(120);
  ok(/Home life.*Begins with First snow/.test(text(w, "#app .row").replace(/\s+/g, " ")), "Cartridges says where it begins: " + text(w, "#app .row").replace(/\s+/g, " ").trim());

  // beside a course, after a recording was played: its name leads back to Cartridges, and the row says Continue
  w = await phone([manifest(course), manifest(shelf)], { current: "home-life", prog: { "home-life": { done: {}, pos: {}, c: { at: { "i-r-0002": { k: 0, t: 4, at: 1 } }, heard: { "r-0001": 1 }, last: "i-r-0002" } } }, durs: {} });
  ok(/Home life/.test(text(w, "#app .switch")), "with other cartridges, its name leads to Cartridges");
  ok(/Continue/.test(text(w, ".contcard")) && /Grace before dinner/.test(text(w, ".contcard")), "Continue where it was left");
  w.location.hash = "#/shelf"; await wait(120);
  const all = [...w.document.querySelectorAll("#app .row")].map((r) => r.textContent.replace(/\s+/g, " ").trim());
  ok(all.some((r) => /^Home life.*Continue: Grace before dinner/.test(r)), "Cartridges says Continue, never Finished: " + all.join(" | "));
  ok(all.some((r) => /^A Course.*Begins with Day 1/.test(r)), "the course is described as before");

  // a long shelf (more than 12 items in two or more named sections) folds each section to one row with its count,
  // doors or not; Start here stays on top and Choose another goes, since the folded rows fit one screen
  const long = JSON.parse(JSON.stringify(shelf)); long.id = "game-nights"; long.title = "Game nights"; long.tracks = []; long.collection.sections = [];
  for (const [t, n] of [["The Sunken Keep", 8], ["Ashfall", 6]]) {
    const sec = { title: t, items: [] }; long.collection.sections.push(sec);
    for (let i = 1; i <= n; i++) { const id = `g-${t.length}-${i}`; long.tracks.push(T(id, `${t}, session ${i}`, 600)); sec.items.push({ id: "i-" + id, title: `Session ${i}`, tracks: [id] }); }
  }
  ok(C.check(long).errors.length === 0, "the long shelf passes the check");
  w = await phone([manifest(long)], { current: "game-nights", prog: {}, durs: {} });
  let grp = [...w.document.querySelectorAll('#app [data-act="grp"]')].map((r) => r.textContent.replace(/\s+/g, " ").trim());
  ok(grp.length === 2 && /The Sunken Keep ?8 recordings/.test(grp[0]) && /Ashfall ?6 recordings/.test(grp[1]), "a long shelf folds, each section one row with its count: " + grp.join(" | "));
  ok(/Start here/.test(text(w, ".contcard")) && /Session 1/.test(text(w, ".contcard")), "Start here stays on top of a folded shelf");
  ok(!w.document.querySelector('[data-act="allitems"]') && !w.document.querySelector("#app a.row"), "no Choose another, and no item shows until a section is opened");
  w.document.querySelector('#app [data-act="grp"][data-k="1"]').click(); await wait(80);
  ok(w.document.querySelectorAll("#app .grpitems a.row").length === 6 && w.document.querySelector('[data-k="1"]').getAttribute("aria-expanded") === "true", "a press opens that section's items");
  // the short shelf above (3 items) stays one plain list behind Choose another
  w = await phone([manifest(shelf)], { current: "home-life", prog: {}, durs: {} });
  ok(!w.document.querySelector('[data-act="grp"]') && w.document.querySelector('[data-act="allitems"]'), "a short shelf doesn't fold");
  // exactly 12 items is still short; one named section of 20 stays open too (nothing to fold between)
  const twelve = JSON.parse(JSON.stringify(long)); twelve.collection.sections[0].items.splice(6); twelve.id = "twelve";
  w = await phone([manifest(twelve)], { current: "twelve", prog: {}, durs: {} });
  ok(!w.document.querySelector('[data-act="grp"]'), "12 items stays open");
  const one = JSON.parse(JSON.stringify(long)); one.id = "one"; one.collection.sections = [{ title: "All", items: long.collection.sections.flatMap((x) => x.items) }];
  w = await phone([manifest(one)], { current: "one", prog: {}, durs: {} });
  ok(!w.document.querySelector('[data-act="grp"]'), "one section of 14 stays open");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
