// Run: npm i jsdom fake-indexeddb, then node test/shelf.test.js index.html
// The Cartridges list in a plain DOM (no browser): order, what each row says, switching, Edit.
require("fake-indexeddb/auto");
const { JSDOM } = require("jsdom"), fs = require("fs");
const html = fs.readFileSync(process.argv[2], "utf8");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const mk = (id, title, n, extra = {}) => ({ verger: 1, id, title, words: { step: "Day", steps: "Days", group: "Stage", library: "Notes", libraryTitle: "" }, groups: [], library: [], pace: "free",
  steps: Array.from({ length: n }, (_, i) => ({ id: `${id}-${i + 1}`, title: `Title ${i + 1}`, label: `Day ${i + 1}`, audio: `audio/${i + 1}.mp3` })), ...extra });
(async () => {
  const td = new Date(), t = `${td.getFullYear()}-${String(td.getMonth() + 1).padStart(2, "0")}-${String(td.getDate()).padStart(2, "0")}`;
  const discs = [mk("a", "Alpha", 3), mk("b", "Bible year", 5, { pace: "daily" }), mk("c", "Course", 2), mk("z", "Zebra book", 2), mk("f", "Finished one", 1)];
  const S = { current: "c", prog: { a: { done: { "a-1": "2026-12-01" }, pos: {} }, b: { done: { "b-1": t }, pos: {} }, c: { done: { "c-1": "2026-12-02" }, pos: {} }, f: { done: { "f-1": "2026-12-03" }, pos: {} } }, durs: {}, used: { a: 100, b: 200, c: 50 } };
  const dom = new JSDOM(html.replace(/<script[^>]*src=[^>]*><\/script>/g, ""), { url: "https://x.test/", runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  w.indexedDB = indexedDB; w.IDBKeyRange = IDBKeyRange; w.localStorage.setItem("verger.v1", JSON.stringify(S));
  w.matchMedia = () => ({ matches: false, addEventListener() {} }); w.HTMLMediaElement.prototype.load = () => {}; w.HTMLMediaElement.prototype.pause = () => {};
  await new Promise((res) => { const r = indexedDB.open("verger", 1); r.onupgradeneeded = () => { r.result.createObjectStore("discs"); r.result.createObjectStore("media"); }; r.onsuccess = () => { const tx = r.result.transaction("discs", "readwrite"); for (const m of discs) tx.objectStore("discs").put({ manifest: m }, m.id); tx.oncomplete = () => { r.result.close(); res(); }; }; });
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
  w.eval(code);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await wait(300);
  const $ = (s) => w.document.querySelector(s);
  ok(!!$(".switch") && /Course/.test($(".switch").textContent), "Today links to Cartridges by the cartridge's title: " + ($(".switch") || {}).textContent);
  w.location.hash = "#/shelf"; await wait(200);
  const rows = [...w.document.querySelectorAll("#app .row")].map((r) => r.textContent.replace(/\s+/g, " ").trim());
  console.log(rows.join("\n"));
  ok(/^Course/.test(rows[0]) && /Current/.test(rows[0]), "the disc in use first");
  ok(/^Bible year.*Next: Day 2 · Title 2, opens tomorrow/.test(rows[1]), "then started discs by last use, a daily one saying tomorrow");
  ok(/^Alpha.*Next: Day 2/.test(rows[2]), "Alpha next");
  ok(/^Zebra book.*Begins with Day 1/.test(rows[3]), "then not begun");
  ok(/^Finished one.*Finished/.test(rows[4]), "finished last");
  ok(/Recordings for Course.*0 of 2/.test(rows[5] || ""), "recordings row only while missing");
  ok(!/Also opens a place file/.test($("#app").textContent) && /About this cartridge/.test($("#app").textContent), "move link, no extra note");
  w.document.querySelectorAll("#app .row")[2].click(); await wait(300);
  ok(JSON.parse(w.localStorage.getItem("verger.v1")).current === "a", "tapping a row switches to that cartridge");
  w.location.hash = "#/shelf"; await wait(200);
  ok(/^Alpha/.test($("#app .row").textContent.trim()), "and it moves to the top");
  $('[data-act="edit"]').click(); await wait(100);
  ok(w.document.querySelectorAll("#app .rm").length === 5 && !/Recordings for/.test($("#app").textContent), "Edit shows Remove on every disc");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
