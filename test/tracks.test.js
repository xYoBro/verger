// Run: npm i jsdom fake-indexeddb, then node test/tracks.test.js index.html
// Steps that play several recordings in a row, and a free shelf (collection) beside a locked daily path.
require("fake-indexeddb/auto");
const { JSDOM } = require("jsdom"), fs = require("fs");
const html = fs.readFileSync(process.argv[2], "utf8");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const T = (id, title, seconds) => ({ id, src: `audio/${id}.mp3`, title, seconds });
const disc = { verger: 1, id: "bib", title: "The Bible", pace: "daily",
  words: { step: "Day", steps: "Days", group: "Period", library: "Library", libraryTitle: "" }, groups: [{ id: "p1", title: "Early World" }], library: [],
  tracks: [T("t1", "Genesis 1", 60), T("t2", "Genesis 2", 40), T("t3", "Genesis 3", 30)],
  steps: [{ id: "D1", label: "Day 1", title: "Genesis 1 · Genesis 2", group: "p1", tracks: ["t1", "t2"], minutes: 2 },
          { id: "D2", label: "Day 2", title: "Genesis 3", group: "p1", tracks: ["t3"], minutes: 1 }],
  collection: { word: "Books", title: "Every book, any time", unit: "chapter", units: "chapters", sections: [{ title: "The Pentateuch", items: [{ id: "B1", title: "Genesis", tracks: ["t1", "t2", "t3"] }] }] } };
const ndc = { verger: 1, id: "ndc", title: "Ninety Days", pace: "daily", words: { step: "Day", steps: "Days", group: "Stage", library: "Library", libraryTitle: "" }, groups: [], library: [],
  steps: [{ id: "N1", label: "Day 1", title: "Begin", audio: "audio/N1.mp3", panels: [{ id: "after", title: "Afterwards", after: true, blocks: [{ t: "questions", items: ["What stayed?"] }] }] }, { id: "N2", label: "Day 2", title: "Next", audio: "audio/N2.mp3" }] };
(async () => {
  const dom = new JSDOM(html.replace(/<script[^>]*src=[^>]*><\/script>/g, ""), { url: "https://x.test/", runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  w.indexedDB = indexedDB; w.IDBKeyRange = IDBKeyRange; w.URL.createObjectURL = (b) => "blob:" + Math.random(); w.URL.revokeObjectURL = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  // jsdom has no Blob.text(); every browser Verger runs in does
  if (!w.Blob.prototype.text) w.Blob.prototype.text = function () { return new Promise((ok) => { const r = new w.FileReader(); r.onload = () => ok(r.result); r.readAsText(this); }); };
  const A = w.HTMLMediaElement.prototype; let loads = [];
  A.load = function () { loads.push(this.src); this._t = 0; }; A.pause = function () { this._p = true; this.dispatchEvent(new w.Event("pause")); }; A.play = function () { this._p = false; return Promise.resolve(); };
  Object.defineProperty(A, "paused", { get() { return this._p !== false; } });
  Object.defineProperty(A, "currentTime", { get() { return this._t || 0; }, set(v) { this._t = v; } });
  Object.defineProperty(A, "duration", { get() { return 50; } });
  Object.defineProperty(A, "ended", { get() { return !!this._e; } });
  await new Promise((res) => { const r = indexedDB.open("verger", 1); r.onupgradeneeded = () => { r.result.createObjectStore("discs"); r.result.createObjectStore("media"); };
    r.onsuccess = () => { const tx = r.result.transaction(["discs", "media"], "readwrite"); tx.objectStore("discs").put({ manifest: disc }, "bib"); tx.objectStore("discs").put({ manifest: ndc }, "ndc"); tx.objectStore("media").put(new Blob(["ID3 fake"], { type: "audio/mpeg" }), "ndc/audio/N1.mp3");
      for (const t of disc.tracks) tx.objectStore("media").put(new Blob(["ID3 fake"], { type: "audio/mpeg" }), "bib/" + t.src); tx.oncomplete = () => { r.result.close(); res(); }; }; });
  w.localStorage.setItem("verger.v1", JSON.stringify({ current: "bib", prog: {}, durs: {}, used: {} }));
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
  w.eval(code);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => w.document.querySelector(s), au = $("#audio");
  const st = () => JSON.parse(w.localStorage.getItem("verger.v1"));
  const end = async () => { au._e = true; au._p = true; au.dispatchEvent(new w.Event("ended")); await wait(150); au._e = false; };
  await wait(300);
  ok(/2 min/.test($("#app").textContent) && !!$('[data-act="play"]'), "Today: a two-track day shows one play button and its total length");
  ok([...w.document.querySelectorAll("nav.tabs a")].map((a) => a.textContent).join(",") === "Today,Days,Books,Cartridges", "a Books tab sits beside Days");
  $('[data-act="play"]').click(); await wait(150);
  ok(/Genesis 1 · 1 of 2/.test($("#player .nowt").textContent), "the player names the chapter playing: " + $("#player .nowt").textContent);
  au._t = 30; au.pause(); await wait(20);
  ok(st().prog.bib.pos.D1 === 30, "place kept in the first chapter");
  await end();
  ok(/Genesis 2 · 2 of 2/.test($("#player .nowt").textContent) && !$("#player").classList.contains("hidden"), "the next chapter follows straight on");
  ok(st().prog.bib.pos.D1 === 60 && st().prog.bib.c.heard.t1, "place now counts the whole first chapter, and it's heard");
  au._t = 10; au.pause(); $('[data-act="close"]').click(); await wait(100);
  ok(st().prog.bib.pos.D1 === 70, "closing keeps the place across both chapters (70 s)");
  ok(/resume/.test($("#app").textContent), "Today offers resume");
  $('[data-act="play"]').click(); await wait(150);
  ok(/2 of 2/.test($("#player .nowt").textContent), "resume comes back in the second chapter");
  await end();
  ok(st().prog.bib.done.D1 && $("#player").classList.contains("hidden"), "the day is done after its last chapter");
  w.location.hash = "#/"; await wait(100);
  ok(/Day 2 opens tomorrow/.test($("#app").textContent), "the next day stays locked until tomorrow");
  w.location.hash = "#/c"; await wait(100);
  ok(/Every book, any time/.test($("#app").textContent) && /The Pentateuch/.test($("#app").textContent) && /2 of 3 heard/.test($("#app").textContent), "Books: sections, and what's been heard: " + $("#app .glist .row").textContent.trim());
  ok(!$(".contcard"), "no Continue card before a book is begun");
  w.location.hash = "#/c/B1"; await wait(100);
  const rows = [...w.document.querySelectorAll("#app button.row")];
  ok(rows.length === 3 && rows[0].querySelector(".mark") && rows[1].querySelector(".mark") && !rows[2].querySelector(".mark"), "a book lists its chapters, heard ones ticked");
  rows[2].click(); await wait(150);
  ok($("#player h2").textContent === "Genesis 3" && /3 of 3/.test($("#player .nowt").textContent) && !!$('[data-act="skip"]'), "a locked day's chapter plays freely from the shelf, with a Next button");
  au._t = 12; au.pause(); $('[data-act="close"]').click(); await wait(100);
  const at = st().prog.bib.c.at.B1;
  ok(at && at.k === 2 && at.t === 12 && st().prog.bib.c.last === "B1", "the book keeps its own place");
  ok(!st().prog.bib.pos.D2 && !st().prog.bib.done.D2, "the shelf leaves the daily path alone");
  w.location.hash = "#/c"; await wait(100);
  ok($(".contcard") && /Continue/.test($(".contcard").textContent) && /Genesis 3/.test($(".contcard").textContent), "Books opens with Continue Genesis, Genesis 3");
  $(".contcard button").click(); await wait(150);
  ok(au.currentTime === 12 || loads.length > 0, "Continue picks up the book");
  $('[data-act="skip"]').click(); await wait(150);
  ok($("#player").classList.contains("hidden") && !st().prog.bib.c.at.B1 && st().prog.bib.c.heard.t3, "Next on the last chapter finishes the book");
  ok(/#\/c\/B1$/.test(w.location.hash) && /Genesis, all heard/.test($("#toast").textContent), "and comes back to the book: " + $("#toast").textContent);
  w.location.hash = "#/c"; await wait(100);
  ok(/Heard/.test($("#app .glist .row").textContent), "the book shows as heard");
  // a place file from another phone: heard ones join, the newer book place wins
  const pl = { "verger-place": 1, disc: "bib", title: "The Bible", done: {}, pos: {}, c: { heard: { t9: "2026-01-01" }, at: { B1: { k: 1, t: 5, at: Date.now() + 1000 } }, last: "B1" } };
  const inp = $("#pickDisc"); Object.defineProperty(inp, "files", { value: [new w.File([JSON.stringify(pl)], "The Bible - my place.json", { type: "application/json" })], configurable: true });
  inp.dispatchEvent(new w.Event("change")); await wait(300);
  const c = st().prog.bib.c;
  ok(c.heard.t9 && c.heard.t1 && c.at.B1 && c.at.B1.k === 1 && c.last === "B1", "a place file merges the shelf: heard joins, the newer place wins");
  // missing recordings: the shelf asks for them instead of failing
  await new Promise((res) => { const r = indexedDB.open("verger", 1); r.onsuccess = () => { const tx = r.result.transaction("media", "readwrite"); tx.objectStore("media").delete("bib/audio/t3.mp3"); tx.oncomplete = () => { r.result.close(); res(); }; }; });
  w.location.hash = "#/shelf"; await wait(150); $('#app [data-act="use"]').click(); await wait(200); // switching reloads what's on this device
  w.location.hash = "#/shelf"; await wait(150);
  ok(/Recordings for The Bible.*2 of 3 on this device/.test($("#app").textContent.replace(/\s+/g, " ")), "Cartridges counts track recordings");
  // an ordinary one-recording cartridge (stored before tracks existed) plays as it always did
  w.location.hash = "#/shelf"; await wait(150);
  [...w.document.querySelectorAll('#app [data-act="use"]')].find((a) => a.dataset.id === "ndc").click(); await wait(250);
  ok([...w.document.querySelectorAll("nav.tabs a")].map((a) => a.textContent).join(",") === "Today,Days,Cartridges", "no Books tab without a collection");
  $('[data-act="play"]').click(); await wait(150);
  ok($("#player h2").textContent === "Begin" && !$("#player .nowt") && !$('[data-act="skip"]'), "one recording: no track line, no Next");
  au._t = 20; au.pause(); await wait(20);
  ok(st().prog.ndc.pos.N1 === 20, "its place is plain seconds, as before");
  await end();
  ok(st().prog.ndc.done.N1 && !st().prog.ndc.pos.N1 && /#\/p\/0\/after$/.test(w.location.hash), "it ends into its Afterwards panel, done");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
