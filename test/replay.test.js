// Run: npm i jsdom fake-indexeddb, then node test/replay.test.js index.html
// Hearing a finished day again: it can be dragged, it stays finished on the day it was first finished,
// and so it never holds back the day that's open today.
require("fake-indexeddb/auto");
const { JSDOM } = require("jsdom"), fs = require("fs");
const html = fs.readFileSync(process.argv[2], "utf8");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const T = (id, title, seconds) => ({ id, src: `audio/${id}.mp3`, title, seconds });
const disc = { verger: 1, id: "bib", title: "The Bible", pace: "daily",
  words: { step: "Day", steps: "Days", group: "Period", library: "Library", libraryTitle: "" }, groups: [{ id: "p1", title: "Early World" }], library: [],
  tracks: [T("t1", "Genesis 1", 60), T("t2", "Genesis 2", 40), T("t3", "Genesis 3", 30)],
  steps: [{ id: "D1", label: "Day 1", title: "Genesis 1 · Genesis 2", group: "p1", tracks: ["t1", "t2"], minutes: 2 },
          { id: "D2", label: "Day 2", title: "Genesis 3", group: "p1", tracks: ["t3"], minutes: 1 }] };
(async () => {
  const dom = new JSDOM(html.replace(/<script[^>]*src=[^>]*><\/script>/g, ""), { url: "https://x.test/", runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  w.indexedDB = indexedDB; w.IDBKeyRange = IDBKeyRange; w.URL.createObjectURL = () => "blob:" + Math.random(); w.URL.revokeObjectURL = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {} }); w.scrollTo = () => {};
  if (!w.Blob.prototype.text) w.Blob.prototype.text = function () { return new Promise((res) => { const r = new w.FileReader(); r.onload = () => res(r.result); r.readAsText(this); }); };
  const A = w.HTMLMediaElement.prototype;
  A.load = function () { this._t = 0; }; A.pause = function () { this._p = true; this.dispatchEvent(new w.Event("pause")); }; A.play = function () { this._p = false; return Promise.resolve(); };
  Object.defineProperty(A, "paused", { get() { return this._p !== false; } });
  Object.defineProperty(A, "currentTime", { get() { return this._t || 0; }, set(v) { this._t = v; } });
  Object.defineProperty(A, "duration", { get() { return 50; } });
  Object.defineProperty(A, "ended", { get() { return !!this._e; } });
  await new Promise((res) => { const r = indexedDB.open("verger", 1); r.onupgradeneeded = () => { r.result.createObjectStore("discs"); r.result.createObjectStore("media"); };
    r.onsuccess = () => { const tx = r.result.transaction(["discs", "media"], "readwrite"); tx.objectStore("discs").put({ manifest: disc }, "bib");
      for (const t of disc.tracks) tx.objectStore("media").put(new Blob(["ID3 fake"], { type: "audio/mpeg" }), "bib/" + t.src); tx.oncomplete = () => { r.result.close(); res(); }; }; });
  const yesterday = day(-1);
  w.localStorage.setItem("verger.v1", JSON.stringify({ current: "bib", prog: { bib: { done: { D1: yesterday }, pos: {} } }, durs: {}, used: {} }));
  w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n"));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => w.document.querySelector(s), au = $("#audio");
  const st = () => JSON.parse(w.localStorage.getItem("verger.v1"));
  const end = async () => { au._e = true; au._p = true; au.dispatchEvent(new w.Event("ended")); await wait(150); au._e = false; };
  await wait(300);
  ok(/Genesis 3/.test($("#app").textContent) && !!$('#app [data-act="play"]'), "Day 2 is open today");
  w.location.hash = "#/step/0"; await wait(100); $('#app [data-act="play"]').click(); await wait(150);
  ok(!!$("#player .ring.seek"), "Day 1, already heard, can be dragged");
  await end(); await end();
  ok($("#player").classList.contains("hidden"), "Day 1 plays to its end again");
  ok(st().prog.bib.done.D1 === yesterday, "it keeps the day it was first finished");
  w.location.hash = "#/"; await wait(150);
  ok(!/opens tomorrow/.test($("#app").textContent) && /Genesis 3/.test($("#app").textContent), "and Day 2 is still open today");
  w.location.hash = "#/details"; await wait(100);
  $('#app [data-act="restart"]').click(); await wait(100);
  ok(st().prog.bib.done.D1 === yesterday && /Start again from the beginning\?/.test($("#app").textContent) && !!$('#app [data-act="restartno"]'), "Start a new journey asks first, and nothing changes yet");
  $('#app [data-act="restartno"]').click(); await wait(100);
  ok(st().prog.bib.done.D1 === yesterday && !$('#app [data-act="restartyes"]') && !!$('#app [data-act="restart"]'), "Keep my place leaves the place as it was");
  $('#app [data-act="restart"]').click(); await wait(100);
  $('#app [data-act="restartyes"]').click(); await wait(100);
  ok(!st().prog.bib.done.D1 && st().journeys.bib[0].progress.done.D1 === yesterday, "another journey keeps the previous place");
  w.location.hash = "#/details"; await wait(100);
  $('#app [data-act="restoreJourney"]').click(); await wait(100);
  ok(st().prog.bib.done.D1 === yesterday, "resume restores the original completion date");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
