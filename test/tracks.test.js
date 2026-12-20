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
  ok(!$("#player .ring.seek") && !$("#player .knob"), "a daily step's ring can't be dragged (heard through)");
  const tap = (sel) => { const ev = new w.MouseEvent("pointerdown", { bubbles: true }); ev.pointerId = 1; $(sel).dispatchEvent(ev); };
  $("#toast").textContent = ""; tap("#player .pp");
  ok($("#toast").textContent === "", "play/pause on the ring says nothing");
  tap("#player .ring svg");
  ok($("#toast").textContent === "Each day plays straight through the first time. After that, and in Books, you can move around freely.", "trying to drag a day's ring gets one quiet line: " + $("#toast").textContent);
  $("#toast").textContent = ""; tap("#player .ring svg");
  ok($("#toast").textContent === "", "and only once while the player is open");
  au._t = 30; au.pause(); await wait(20);
  ok(st().prog.bib.pos.D1 === 30, "place kept in the first chapter");
  await end();
  ok(/Genesis 2 · 2 of 2/.test($("#player .nowt").textContent) && !$("#player").classList.contains("hidden"), "the next chapter follows straight on");
  ok(st().prog.bib.pos.D1 === 60 && st().prog.bib.c.heard.t1, "place now counts the whole first chapter, and it's heard");
  au._t = 10; au.pause(); $('[data-act="close"]').click(); await wait(100);
  ok(st().prog.bib.pos.D1 === 70, "closing keeps the place across both chapters (70 s)");
  ok(/Resume ·/.test($("#app .len").textContent), "Today offers resume");
  $('[data-act="play"]').click(); await wait(150);
  ok(/2 of 2/.test($("#player .nowt").textContent), "resume comes back in the second chapter");
  await end();
  ok(st().prog.bib.done.D1 && $("#player").classList.contains("hidden"), "the day is done after its last chapter");
  w.location.hash = "#/"; await wait(100);
  ok(/Day 2 opens tomorrow/.test($("#app").textContent), "the next day stays locked until tomorrow");
  w.location.hash = "#/step/0"; await wait(100); $('#app [data-act="play"]').click(); await wait(150);
  ok(!$("#player").classList.contains("hidden") && !!$("#player .ring.seek") && $("#player .ring").getAttribute("role") === "slider", "a day already heard can be dragged when played again");
  $("#toast").textContent = ""; { const ev = new w.MouseEvent("pointerdown", { bubbles: true, clientX: 0, clientY: 0 }); ev.pointerId = 1; $("#player .ring svg").dispatchEvent(ev); }
  ok($("#toast").textContent === "", "and says nothing about playing straight through");
  au.pause(); $('[data-act="close"]').click(); await wait(100);
  ok(st().prog.bib.done.D1, "playing it again leaves it done");
  w.location.hash = "#/c"; await wait(100);
  ok(/Start here/.test($(".contcard").textContent) && !$("#app .glist"), "nothing played from the shelf yet: Start here, the rest folded");
  $('[data-act="allitems"]').click(); await wait(60);
  ok(/Every book, any time/.test($("#app").textContent) && /The Pentateuch/.test($("#app").textContent) && /2 of 3 heard/.test($("#app").textContent), "Books: sections, and what's been heard: " + $("#app .glist .row").textContent.trim());
  ok(!/Continue/.test($("#app").textContent), "no Continue card before a book is begun");
  w.location.hash = "#/c/B1"; await wait(100);
  const rows = [...w.document.querySelectorAll("#app button.row")];
  ok(rows.length === 3 && rows[0].querySelector(".mark") && rows[1].querySelector(".mark") && !rows[2].querySelector(".mark"), "a book lists its chapters, heard ones ticked");
  rows[2].click(); await wait(150);
  ok($("#player h2").textContent === "Genesis 3" && /3 of 3/.test($("#player .nowt").textContent) && $('[data-act="skip"]')?.textContent === "Finish", "a locked day's chapter plays freely from the shelf, with explicit Finish");
  au._t = 12; au.pause(); $('[data-act="close"]').click(); await wait(100);
  const at = st().prog.bib.c.at.B1;
  ok(at && at.k === 2 && at.t === 12 && st().prog.bib.c.last === "B1", "the book keeps its own place");
  ok(!st().prog.bib.pos.D2 && !st().prog.bib.done.D2, "the shelf leaves the daily path alone");
  w.location.hash = "#/c"; await wait(100);
  ok($(".contcard") && /Continue/.test($(".contcard").textContent) && /Genesis 3/.test($(".contcard").textContent), "Books opens with Continue Genesis, Genesis 3");
  w.location.hash = "#/c/B1"; await wait(100);
  ok(/Paused here/.test([...w.document.querySelectorAll("#app button.row")][2].textContent), "the chapter shows Paused here");
  [...w.document.querySelectorAll("#app button.row")][2].click(); await wait(150);
  au.dispatchEvent(new w.Event("loadedmetadata")); await wait(20);
  ok(au.currentTime === 9, "tapping the paused chapter carries on 3 s before where it stopped, not from the start: " + au.currentTime);
  const ring = $("#player .ring");
  ok(ring.classList.contains("seek") && !!$("#player .knob") && ring.getAttribute("role") === "slider", "on the shelf the ring can be dragged");
  ring.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200 });
  const pe = (type, x, y) => { const ev = new w.MouseEvent(type, { bubbles: true, clientX: x, clientY: y }); ev.pointerId = 1; ring.dispatchEvent(ev); };
  pe("pointerdown", 200, 100); pe("pointermove", 100, 200); await wait(10);
  ok(au.currentTime === 9 && /25:00|0:25 left/.test($("#player .left").textContent), "while dragging, the time left shows where you'll land: " + $("#player .left").textContent);
  pe("pointerup", 100, 200); await wait(30);
  ok(au.currentTime === 25 && st().prog.bib.c.at.B1.t === 25, "letting go moves to half way (25 of 50 s), and the place is kept: " + au.currentTime);
  pe("pointerdown", 100, 200); pe("pointermove", 0, 100); pe("pointermove", 90, 0); pe("pointermove", 110, 0); pe("pointerup", 110, 0); await wait(30);
  ok(au.currentTime === 49.5, "dragging past the top stops at the end instead of jumping to the start: " + au.currentTime);
  ring.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })); await wait(20);
  ok(au.currentTime === 34.5, "the left arrow goes back 15 s: " + au.currentTime);
  au._t = 12; au.pause();
  $('[data-act="close"]').click(); await wait(100);
  w.location.hash = "#/c"; await wait(100);
  $(".contcard button").click(); await wait(150);
  ok(au.currentTime === 12 || loads.length > 0, "Continue picks up the book");
  $('[data-act="skip"]').click(); await wait(150);
  ok($("#player").classList.contains("hidden") && !st().prog.bib.c.at.B1 && st().prog.bib.c.heard.t3, "Finish on the last chapter finishes the book");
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
  ok(!$("#player .ring.seek"), "a daily course without a shelf can't be dragged");
  // a cartridge that says "seek": "nowhere" keeps even its shelf in order
  const lock = Object.assign(JSON.parse(JSON.stringify(disc)), { id: "lock", title: "Locked", seek: "nowhere" });
  await new Promise((res) => { const r = indexedDB.open("verger", 1); r.onsuccess = () => { const tx = r.result.transaction(["discs", "media"], "readwrite"); tx.objectStore("discs").put({ manifest: lock }, "lock");
    for (const t of lock.tracks) tx.objectStore("media").put(new Blob(["ID3 fake"], { type: "audio/mpeg" }), "lock/" + t.src); tx.oncomplete = () => { r.result.close(); res(); }; }; });
  w.location.hash = "#/shelf"; await wait(150); $('#app [data-act="use"]').click(); await wait(250); // reloads what's on this device
  w.location.hash = "#/shelf"; await wait(150);
  [...w.document.querySelectorAll('#app [data-act="use"]')].find((x) => x.dataset.id === "lock").click(); await wait(250);
  w.location.hash = "#/c/B1"; await wait(150);
  [...w.document.querySelectorAll("#app button.row")][0].click(); await wait(150);
  ok(!$("#player").classList.contains("hidden") && !$("#player .ring.seek") && !$('[data-act="skip"]'), "seek nowhere: no dragging and no Next, even on the shelf");
  $("#toast").textContent = ""; { const ev = new w.MouseEvent("pointerdown", { bubbles: true }); ev.pointerId = 1; $("#player .ring svg").dispatchEvent(ev); }
  ok($("#toast").textContent === "This plays straight through. You can always go back 15 seconds.", "seek nowhere says so, and points to −15: " + $("#toast").textContent);
  // "anywhere": a day of two chapters (60 + 40 s) can be dragged across both
  const any = Object.assign(JSON.parse(JSON.stringify(disc)), { id: "any", title: "Anywhere", seek: "anywhere" });
  await new Promise((res) => { const r = indexedDB.open("verger", 1); r.onsuccess = () => { const tx = r.result.transaction(["discs", "media"], "readwrite"); tx.objectStore("discs").put({ manifest: any }, "any");
    for (const t of any.tracks) tx.objectStore("media").put(new Blob(["ID3 fake"], { type: "audio/mpeg" }), "any/" + t.src); tx.oncomplete = () => { r.result.close(); res(); }; }; });
  $('[data-act="close"]').click(); await wait(100);
  w.location.hash = "#/shelf"; await wait(150); $('#app [data-act="use"]').click(); await wait(250);
  w.location.hash = "#/shelf"; await wait(150);
  [...w.document.querySelectorAll('#app [data-act="use"]')].find((x) => x.dataset.id === "any").click(); await wait(250);
  $('[data-act="play"]').click(); await wait(150);
  const r2 = $("#player .ring"); r2.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 });
  const pe2 = (type, x, y) => { const ev = new w.MouseEvent(type, { bubbles: true, clientX: x, clientY: y }); ev.pointerId = 1; r2.dispatchEvent(ev); };
  ok(r2.classList.contains("seek"), "seek anywhere: a step's ring can be dragged");
  pe2("pointerdown", 0, 100); pe2("pointerup", 0, 100); await wait(60); au.dispatchEvent(new w.Event("loadedmetadata")); await wait(20);
  ok(/2 of 2/.test($("#player .nowt").textContent) && au.currentTime === 15 && st().prog.any.pos.D1 === 75, "three quarters of the way lands 15 s into the second chapter: " + au.currentTime);
  ok(!$("#player .stop"), "a step's player has no Stop after button");
  // Stop after this chapter: the place moves on to the next chapter and nothing plays
  $('[data-act="close"]').click(); await wait(100);
  w.location.hash = "#/c/B1"; await wait(150);
  [...w.document.querySelectorAll("#app button.row")][0].click(); await wait(150);
  const sb = $("#player .stop");
  ok(sb && sb.textContent === "Stop after this chapter" && !sb.classList.contains("on"), "a book's player offers Stop after this chapter, off at first");
  sb.click(); ok($("#player .stop").classList.contains("on") && $("#player .stop").getAttribute("aria-pressed") === "true", "tapping it turns it on");
  au._p = false; await end();
  ok(/2 of 3/.test($("#player .nowt").textContent) && au.paused && !$("#player .stop").classList.contains("on"), "at the end of the chapter it stops on the next one, and the switch turns off");
  ok(st().prog.any.c.at.B1.k === 1 && st().prog.any.c.at.B1.t === 0, "the place is kept at the start of the next chapter");
  ok(/Stopped\. Next time, Genesis 2/.test($("#toast").textContent), "it says where it will carry on: " + $("#toast").textContent);
  // A long pause backs up 3 s when play starts again; a short one doesn't
  const now = w.Date.now;
  au._t = 20; au.pause(); const t0 = now(); w.Date.now = () => t0 + 61000; au.dispatchEvent(new w.Event("play"));
  ok(au.currentTime === 17, "after a minute paused, play backs up 3 s: " + au.currentTime);
  au._t = 30; w.Date.now = now; au.pause(); au.dispatchEvent(new w.Event("play"));
  ok(au.currentTime === 30, "after a short pause, play carries on exactly: " + au.currentTime);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
