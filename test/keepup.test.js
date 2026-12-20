// Run: npm i jsdom fake-indexeddb, then node test/keepup.test.js index.html
// Coming back and keeping up, in a plain DOM: the welcome line after time away (and only then), Start here on a
// shelf nothing has been played from, and the daily reminder as one repeating calendar event.
require("fake-indexeddb/auto");
const { JSDOM } = require("jsdom"), fs = require("fs");
const html = fs.readFileSync(process.argv[2], "utf8");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const steps = (id, n) => Array.from({ length: n }, (_, i) => ({ id: `${id}-${i + 1}`, title: `Title ${i + 1}`, label: `Day ${i + 1}`, tracks: [`${id}-t${i + 1}`] }));
const tracks = (id, n) => Array.from({ length: n }, (_, i) => ({ id: `${id}-t${i + 1}`, title: `Track ${i + 1}`, src: `audio/${id}-${i + 1}.mp3`, seconds: 60 }));
const mk = (id, pace, extra = {}) => ({ verger: 1, id, title: "T " + id, words: { step: "Day", steps: "Days", group: "Stage", library: "Notes", libraryTitle: "" },
  groups: [], library: [], pace, steps: steps(id, 4), tracks: tracks(id, 4), ...extra });
const shelf = { word: "Books", title: "Every book, any time", unit: "chapter", units: "chapters", sections: [
  { title: "Stories", items: [{ id: "s1", title: "The first days", tracks: ["d-t1"] }] },
  { title: "The first books", items: [{ id: "b1", title: "Book One", tracks: ["d-t1", "d-t2"] }, { id: "b2", title: "Book Two", tracks: ["d-t3"] }] }] };

async function open(discs, prog, current) {
  const dom = new JSDOM(html.replace(/<script[^>]*src=[^>]*><\/script>/g, ""), { url: "https://x.test/", runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window, name = "verger-" + Math.random();
  w.indexedDB = new (require("fake-indexeddb").IDBFactory)(); w.IDBKeyRange = IDBKeyRange;
  w.localStorage.setItem("verger.v1", JSON.stringify({ current, prog, durs: {}, used: {} }));
  w.scrollTo = () => {}; w.matchMedia = () => ({ matches: false, addEventListener() {} }); w.HTMLMediaElement.prototype.load = () => {}; w.HTMLMediaElement.prototype.pause = () => {};
  await new Promise((res) => { const r = w.indexedDB.open("verger", 1); r.onupgradeneeded = () => { r.result.createObjectStore("discs"); r.result.createObjectStore("media"); }; r.onsuccess = () => { const tx = r.result.transaction("discs", "readwrite"); for (const m of discs) tx.objectStore("discs").put({ manifest: m }, m.id); tx.oncomplete = () => { r.result.close(); res(); }; }; });
  w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n"));
  await new Promise((r) => setTimeout(r, 300));
  return w;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (w) => w.document.querySelector("#app").textContent.replace(/\s+/g, " ");

(async () => {
  // ---------- Welcome back ----------
  const cases = [
    ["daily, last step done two days ago", "daily", { "a-1": day(-2) }, true],
    ["daily, last step done a month ago", "daily", { "a-1": day(-40), "a-2": day(-31) }, true],
    ["daily, last step done yesterday", "daily", { "a-1": day(-1) }, false],
    ["daily, a step done today", "daily", { "a-1": day(-5), "a-2": day(0) }, false],
    ["daily, nothing done yet", "daily", {}, false],
    ["free pace, last step done a week ago", "free", { "a-1": day(-7) }, false],
  ];
  for (const [what, pace, done, want] of cases) {
    const w = await open([mk("a", pace)], { a: { done, pos: {} } }, "a");
    const t = text(w), n = Object.keys(done).length + 1;
    ok(/Welcome back/.test(t) === want, `${what}: ${want ? "welcome line" : "no welcome line"}`);
    if (want) {
      ok(new RegExp(`Welcome back\\. Day ${n} is ready\\.`).test(t), `it names the step that's ready: Day ${n}`);
      ok(!/behind|missed|streak|late|\d+ days? (ago|away)/i.test(t), "no count of days away, nothing about being behind");
      ok(/Day 3 opens tomorrow|Day \d opens/.test(t) === false, "the step itself is open, as always");
    }
  }
  { // the lock stays exactly as it is: after time away, still only the next step is open
    const w = await open([mk("a", "daily")], { a: { done: { "a-1": day(-10) }, pos: {} } }, "a");
    w.location.hash = "#/step/2"; await wait(100);
    ok(/Day 3 opens tomorrow/.test(text(w)), "after time away, the step after next still opens tomorrow");
  }

  // ---------- Start here on an open shelf ----------
  const plan = mk("d", "daily", { collection: shelf });
  let w = await open([plan], { d: { done: {}, pos: {} } }, "d");
  w.location.hash = "#/c"; await wait(100);
  let t = text(w);
  ok(/Start here\s*The first days\s*Track 1/.test(t), "nothing played from the shelf: Start here, its first item: " + t.slice(0, 120));
  ok(!/Book One/.test(t) && /Choose another/.test(t), "the rest of the shelf is folded under one row");
  w.document.querySelector('[data-act="allitems"]').click(); await wait(60);
  t = text(w);
  ok(/Start here/.test(t) && /Book One/.test(t) && /Book Two/.test(t) && /Hide/.test(t), "one tap shows the whole shelf, Start here still on top");
  ok(w.document.querySelector('.contcard [data-act="book"]').getAttribute("data-id") === "s1", "Start here plays the first item");

  w = await open([plan], { d: { done: { "d-1": day(-1) }, pos: {}, c: { at: {}, heard: { "d-t1": day(-1) }, last: null } } }, "d");
  w.location.hash = "#/c"; await wait(100);
  ok(/Start here/.test(text(w)), "the daily path alone doesn't count as starting the shelf");

  w = await open([plan], { d: { done: {}, pos: {}, c: { at: { b1: { k: 1, t: 12, at: 5 } }, heard: { "d-t1": day(-1) }, last: "b1" } } }, "d");
  w.location.hash = "#/c"; await wait(100);
  t = text(w);
  ok(!/Start here|Choose another/.test(t) && /Continue · last position\s*Book One\s*Track 2/.test(t) && /Book Two/.test(t), "once anything is played from the shelf: Continue and the full list, as before");

  w = await open([plan], { d: { done: {}, pos: {}, c: { at: {}, heard: { "d-t1": day(-1), "d-t2": day(-1) }, last: "b1" } } }, "d");
  w.location.hash = "#/c"; await wait(100);
  ok(!/Start here/.test(text(w)) && /Book Two/.test(text(w)), "a finished book still counts as started");

  // ---------- Remind me daily ----------
  w = await open([mk("a", "daily")], { a: { done: {}, pos: {} } }, "a");
  ok(!/Remind me daily/.test(text(w)), "Today says nothing about reminders");
  w.location.hash = "#/shelf"; await wait(100);
  ok(/About this cartridge/.test(text(w)), "Cartridges links to details");
  w.location.hash = "#/details"; await wait(100);
  ok(/Remind me daily/.test(text(w)), "Details has a Remind me daily link");
  w.location.hash = "#/remind"; await wait(100);
  t = text(w);
  ok(/Remind me daily/.test(t) && /Add to my calendar/.test(t) && /To change or stop it/.test(t) && w.document.querySelector("#remindAt").value === "08:00", "the reminder page: a time, one button, how to change or stop it");
  ok(!/behind|catch up|streak|every day without/i.test(t), "no pace on the reminder page either");
  let got = null; w.URL.createObjectURL = (b) => { got = b; return "blob:x"; }; w.URL.revokeObjectURL = () => {};
  const clicked = []; w.HTMLAnchorElement.prototype.click = function () { clicked.push(this.download); };
  w.document.querySelector("#remindAt").value = "19:45";
  w.document.querySelector('[data-act="remind"]').click(); await wait(50);
  ok(clicked[0] === "Verger reminder.ics" && got && got.type === "text/calendar", "it hands the phone one calendar file");
  const ics = got ? await new Promise((r) => { const fr = new w.FileReader(); fr.onload = () => r(fr.result); fr.readAsText(got); }) : "";
  const today = day(0).replace(/-/g, "");
  ok(/\r\nRRULE:FREQ=DAILY\r\n/.test(ics) && !/UNTIL|COUNT/.test(ics), "one event, repeating daily with no end");
  ok(ics.includes(`\r\nDTSTART:${today}T194500\r\n`), "at the chosen time, on the phone's own clock (no time zone)");
  ok(/BEGIN:VALARM[\s\S]*TRIGGER:PT0M[\s\S]*END:VALARM/.test(ics) && /\r\nSUMMARY:Verger\r\n/.test(ics), "an alert at that time, named only Verger");
  ok(ics.split("\r\n").every((l) => l.length <= 75), "every line within the calendar format's length");
  ok(JSON.parse(w.localStorage.getItem("verger.v1")).remindAt === "19:45", "the time is remembered for next time");
  w.location.hash = "#/shelf"; await wait(50); w.location.hash = "#/remind"; await wait(80);
  ok(w.document.querySelector("#remindAt").value === "19:45", "and offered again");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
