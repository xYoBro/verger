// Run: npm i jsdom fake-indexeddb, then node test/doors.test.js index.html
// A shelf behind two doors (say Selections and Every book), in a plain DOM: one switch picks the door and is
// remembered, each section folds to one row with how many it holds, and an item counts its chapters, not its
// recordings (tracks that share a "unit" count once). A shelf without doors stays one plain list.
require("fake-indexeddb/auto");
const { JSDOM } = require("jsdom"), fs = require("fs");
const html = fs.readFileSync(process.argv[2], "utf8");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const T = (id, title, unit) => ({ id, title, src: `audio/${id}.mp3`, seconds: 60, ...(unit ? { unit } : {}) });
const tracks = [T("ps1", "Psalm 1"), T("ps2", "Psalm 2"), T("ps119a", "Psalm 119 (1-88)", "Psalm 119"), T("ps119b", "Psalm 119 (89-176)", "Psalm 119"),
  T("pr1a", "Proverbs 1:1-7", "Proverbs 1"), T("pr1b", "Proverbs 1:8-33", "Proverbs 1"), T("pr2", "Proverbs 2"), T("gn1", "Genesis 1"), T("gn2", "Genesis 2")];
const collection = { word: "Books", title: "Every book, any time", unit: "chapter", units: "chapters",
  doors: [{ id: "sel", title: "Selections", item: "reading", items: "readings" }, { id: "books", title: "Every book", item: "book", items: "books" }],
  sections: [
    { title: "Wisdom", door: "sel", items: [{ id: "w1", title: "The two ways", tracks: ["ps1"] }, { id: "w2", title: "Your word is a lamp", tracks: ["ps119a", "ps119b"] }] },
    { title: "Stories", door: "sel", items: [{ id: "s1", title: "Creation", tracks: ["gn1", "gn2"] }] },
    { title: "The Pentateuch", door: "books", items: [{ id: "b1", title: "Genesis", tracks: ["gn1", "gn2"] }] },
    { title: "The Wisdom Books", door: "books", items: [{ id: "b2", title: "Psalms", tracks: ["ps1", "ps2", "ps119a", "ps119b"] }, { id: "b3", title: "Proverbs", tracks: ["pr1a", "pr1b", "pr2"] }] }] };
const bible = { verger: 1, id: "bib", title: "The Bible", pace: "daily", words: { step: "Day", steps: "Days", group: "Period", library: "Library", libraryTitle: "" },
  groups: [], library: [], tracks, steps: [{ id: "D1", label: "Day 1", title: "Genesis 1", tracks: ["gn1"] }], collection };
const noDoor = (s) => ({ title: s.title, items: s.items });
const plain = { ...bible, id: "plain", collection: { ...collection, doors: undefined, sections: collection.sections.map(noDoor) } };
const oneDoor = { ...bible, id: "one", collection: { ...collection, sections: collection.sections.filter((s) => s.door === "books") } };

async function open(discs, prog, current) {
  const dom = new JSDOM(html.replace(/<script[^>]*src=[^>]*><\/script>/g, ""), { url: "https://x.test/", runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  w.indexedDB = new (require("fake-indexeddb").IDBFactory)(); w.IDBKeyRange = IDBKeyRange;
  w.localStorage.setItem("verger.v1", JSON.stringify({ current, prog, durs: {}, used: {} }));
  w.scrollTo = () => {}; w.matchMedia = () => ({ matches: false, addEventListener() {} }); w.HTMLMediaElement.prototype.load = () => {}; w.HTMLMediaElement.prototype.pause = () => {};
  await new Promise((res) => { const r = w.indexedDB.open("verger", 1); r.onupgradeneeded = () => { r.result.createObjectStore("discs"); r.result.createObjectStore("media"); }; r.onsuccess = () => { const tx = r.result.transaction("discs", "readwrite"); for (const m of discs) tx.objectStore("discs").put({ manifest: m }, m.id); tx.oncomplete = () => { r.result.close(); res(); }; }; });
  w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n"));
  await new Promise((r) => setTimeout(r, 300));
  w.location.hash = "#/c"; await new Promise((r) => setTimeout(r, 100));
  return w;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (w, s) => w.document.querySelector(s), $$ = (w, s) => [...w.document.querySelectorAll(s)];
const text = (w) => $(w, "#app").textContent.replace(/\s+/g, " ");
const click = async (w, s) => { $(w, s).click(); await wait(60); };
const rowOf = (w, title) => $$(w, "#app a.row").find((a) => a.querySelector(".l").textContent === title);
const right = (w, title) => { const r = rowOf(w, title); return r ? r.querySelector(".r").textContent : "(no row)"; };

(async () => {
  let w = await open([bible], { bib: { done: {}, pos: {} } }, "bib");
  ok(/Start here/.test(text(w)) && !$(w, '[data-act="allitems"]'), "nothing played yet: Start here, with no Choose another fold (the doors do that job)");
  ok($$(w, ".doors button").map((b) => b.textContent).join(",") === "Selections,Every book", "a two-way switch under it: Selections, Every book");
  ok($(w, ".doors button.on").textContent === "Selections", "the first door is open to begin with");
  ok($$(w, ".grp").map((b) => b.querySelector(".l").textContent).join(",") === "Wisdom,Stories", "Selections shows its sections as rows");
  ok($$(w, ".grp").every((b) => b.getAttribute("aria-expanded") === "false") && !$(w, ".grpitems"), "every section starts closed");
  ok($$(w, ".grp .r")[0].textContent === "2 readings" && $$(w, ".grp .r")[1].textContent === "1 reading", "each section says how many it holds, in the door's word");
  await click(w, '.grp[data-k="0"]');
  ok($(w, '.grp[data-k="0"]').getAttribute("aria-expanded") === "true" && !!rowOf(w, "The two ways") && !rowOf(w, "Creation"), "tapping a section opens it, and only it");
  ok(right(w, "Your word is a lamp") === "1 chapter", "a chapter recorded in two parts counts as one chapter");
  await click(w, '.grp[data-k="0"]');
  ok(!$(w, ".grpitems"), "tapping it again closes it");
  await click(w, '.doors [data-id="books"]');
  ok($(w, ".doors button.on").textContent === "Every book" && $$(w, ".grp").map((b) => b.querySelector(".l").textContent).join(",") === "The Pentateuch,The Wisdom Books", "Every book shows the books' sections, in order");
  ok($$(w, ".grp .r")[1].textContent === "2 books", "counted as books");
  ok(JSON.parse(w.localStorage.getItem("verger.v1")).prog.bib.c.door === "books", "the door chosen is remembered");
  await click(w, '.grp[data-k="3"]');
  ok(right(w, "Psalms") === "3 chapters" && right(w, "Proverbs") === "2 chapters", "Psalms and Proverbs count chapters, not recordings");

  // reopened: the door is kept; sections closed again
  w = await open([bible], { bib: { done: {}, pos: {}, c: { at: {}, heard: {}, last: null, door: "books" } } }, "bib");
  ok($(w, ".doors button.on").textContent === "Every book" && !$(w, ".grpitems"), "next time it opens on the door last used, sections closed");

  // heard counts by chapter: half of Psalm 119 heard isn't Psalm 119 heard
  w = await open([bible], { bib: { done: {}, pos: {}, c: { at: { b2: { k: 0, t: 5 } }, heard: { ps1: 1, ps119a: 1 }, last: "b2", door: "books" } } }, "bib");
  ok(/Continue/.test(text(w)) && !/Start here/.test(text(w)) && !!$(w, ".doors"), "once something's played: Continue, then the doors");
  await click(w, '.grp[data-k="3"]');
  ok(right(w, "Psalms") === "1 of 3 heard", "half of Psalm 119 heard doesn't count it as heard");
  w = await open([bible], { bib: { done: {}, pos: {}, c: { at: {}, heard: { ps1: 1, ps2: 1, ps119a: 1, ps119b: 1 }, last: "b2", door: "books" } } }, "bib");
  await click(w, '.grp[data-k="3"]');
  ok(right(w, "Psalms") === "Heard", "every part heard: Heard");

  // without doors, or with only one in use: today's plain list
  w = await open([plain], { plain: { done: {}, pos: {} } }, "plain");
  ok(!$(w, ".doors") && !!$(w, '[data-act="allitems"]'), "no doors: Start here and Choose another, as before");
  await click(w, '[data-act="allitems"]');
  ok($$(w, ".sect").length === 4 && !$(w, ".grp"), "no doors: every section listed, nothing folded");
  ok(right(w, "Psalms") === "3 chapters", "chapters counted the same way on a plain list");
  w = await open([oneDoor], { one: { done: {}, pos: {} } }, "one");
  ok(!$(w, ".doors"), "one door in use: no switch");

  console.log(fail ? `\n${fail} FAILED` : "\nAll doors checks pass.");
  process.exit(fail ? 1 : 0);
})();
