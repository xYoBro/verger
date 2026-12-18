// Run: npm i jsdom fake-indexeddb, then node test/made.test.js index.html
// How this was made, in a plain DOM: the Cartridges screen offers the page only when the cartridge in use carries
// Sacristan's signed record (Made by hand/log.jsonl), and the page checks every line and signature on the phone.
require("fake-indexeddb/auto");
const { JSDOM } = require("jsdom"), fs = require("fs"), { webcrypto } = require("crypto");
const html = fs.readFileSync(process.argv[2] || require("path").join(__dirname, "..", "index.html"), "utf8");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const subtle = webcrypto.subtle, enc = new TextEncoder();
const hex = (b) => Buffer.from(b).toString("hex"), b64u = (b) => Buffer.from(b).toString("base64url");
const sha = async (t) => hex(await subtle.digest("SHA-256", enc.encode(t)));

// A record made the way Sacristan makes one (audio/studio/madebyhand.js makeLine).
async function record(n = 3) {
  const pair = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
  const j = await subtle.exportKey("jwk", pair.publicKey), jwk = { kty: "EC", crv: "P-256", x: j.x, y: j.y };
  const id = (await sha(`P-256:${jwk.x}:${jwk.y}`)).slice(0, 16), lines = [];
  const add = async (body, at) => {
    const obj = Object.assign({ n: lines.length + 1, at }, body, { by: id, prev: lines.length ? await sha(lines[lines.length - 1]) : "" });
    const text = JSON.stringify(obj), sig = await subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, enc.encode(text));
    lines.push(text.slice(0, -1) + `,"sig":"${b64u(sig)}"}`);
  };
  await add({ what: "key", key: jwk, made: "2026-12-18T14:00:00.000Z" }, "2026-12-18T14:00:00.000Z");
  await add({ what: "room tone", seconds: 10, mic: "Test Mic", action: "c2pa.created", source: "digitalCapture" }, "2026-12-18T14:01:00.000Z");
  for (let i = 0; i < n; i++) await add({ what: "recorded", step: "d01", part: i + 1, take: 1, started: `2026-12-${18 + i}T14:0${2 + i}:00.000Z`, seconds: 300, mic: "Test Mic", action: "c2pa.created", source: "digitalCapture" }, `2026-12-${18 + i}T14:10:00.000Z`);
  await add({ what: "finished", step: "d01", recipe: "finish-3", action: "c2pa.edited" }, "2026-12-21T15:00:00.000Z");
  return { text: lines.join("\n") + "\n", id, lines };
}

const disc = { verger: 1, id: "c", title: "A Course", pace: "daily", words: { step: "Day", steps: "Days", group: "Stage", library: "Notes", libraryTitle: "" },
  groups: [], library: [], steps: [{ id: "d01", title: "Arrive", label: "Day 1", tracks: ["t1"] }], tracks: [{ id: "t1", title: "Day 1", src: "audio/d01.mp3", seconds: 900 }] };

async function open(log, { noCrypto = false } = {}) {
  const dom = new JSDOM(html.replace(/<script[^>]*src=[^>]*><\/script>/g, ""), { url: "https://x.test/", runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  w.indexedDB = new (require("fake-indexeddb").IDBFactory)(); w.IDBKeyRange = IDBKeyRange;
  if (!w.TextEncoder) w.TextEncoder = TextEncoder;
  if (!noCrypto) Object.defineProperty(w.crypto, "subtle", { value: subtle, configurable: true });
  if (!w.Blob.prototype.text) w.Blob.prototype.text = function () { return new Promise((r) => { const f = new w.FileReader(); f.onload = () => r(f.result); f.readAsText(this); }); };
  w.localStorage.setItem("verger.v1", JSON.stringify({ current: "c", prog: {}, durs: {}, used: {} }));
  w.scrollTo = () => {}; w.matchMedia = () => ({ matches: false, addEventListener() {} }); w.HTMLMediaElement.prototype.load = () => {}; w.HTMLMediaElement.prototype.pause = () => {};
  await new Promise((res) => { const r = w.indexedDB.open("verger", 1); r.onupgradeneeded = () => { r.result.createObjectStore("discs"); r.result.createObjectStore("media"); };
    r.onsuccess = () => { const tx = r.result.transaction(["discs", "media"], "readwrite"); tx.objectStore("discs").put({ manifest: disc }, "c");
      tx.objectStore("media").put(new w.Blob(["ID3 fake"], { type: "audio/mpeg" }), "c/audio/d01.mp3");
      // a Node Blob: what fake-indexeddb hands back keeps .text(), as a browser's does
      if (log != null) tx.objectStore("media").put(new Blob([log], { type: "text/plain" }), "c/Made by hand/log.jsonl");
      tx.oncomplete = () => { r.result.close(); res(); }; }; });
  w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n"));
  await wait(300);
  return w;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (w) => w.document.querySelector("#app").textContent.replace(/\s+/g, " ");
const go = async (w, h) => { w.location.hash = h; await wait(400); return text(w); };

(async () => {
  const R = await record(3), key = R.id.toUpperCase().replace(/(.{4})(?=.)/g, "$1 ");

  let w = await open(null);
  ok(!/was made/.test(await go(w, "#/shelf")), "no record: Cartridges shows no How … was made line");
  ok(!/was made/.test(await go(w, "#/made")), "no record: the page isn't there either");

  w = await open(R.text);
  const today = await go(w, "#/");
  ok(!/was made|record/i.test(today), "Today is unchanged");
  const sh = await go(w, "#/details");
  ok(/Remind me daily\s*How A Course was made/.test(sh), "with a record: the line names the cartridge and sits under Remind me daily");
  ok(w.document.querySelector('a.textlink[href="#/made"]'), "it's a text link like the two above it");
  const t = await go(w, "#/made");
  ok(/^\s*\S*\s*Cartridges\s*How A Course was made/.test(t) || /How A Course was made/.test(w.document.querySelector("#app h2.page-title").textContent), "the page's title names the cartridge too");
  ok(/This phone checked the record: every line is signed and unchanged\./.test(t), "the phone checks the record and says so");
  ok(/3 takes were read aloud live through a microphone \(Test Mic\), from December 18, 2026 to December 20, 2026\. About 15 minutes of reading in all\./.test(t), "it says how many takes, through what, when and how long");
  ok(/Finish cleaned each recording the same way every time\. Nothing else was changed\./.test(t), "it says what Finish did");
  ok(/What it can't show/i.test(t) && /can't prove whose voice it is/.test(t) && t.includes(key), "it says what it can't prove, and gives the key's number: " + key);
  ok(/xyobro\.github\.io\/sacristy\/check on a computer/.test(t), "it points to the check page for matching each recording");
  ok(/About this cartridge/.test(w.document.querySelector("#app a.back").textContent), "its back line names the details page");

  // A changed line: the take's length doubled after it was signed.
  const bad = R.lines.map((l, i) => (i === 3 ? l.replace('"seconds":300', '"seconds":600') : l)).join("\n");
  w = await open(bad);
  const tb = await go(w, "#/made");
  ok(/doesn't hold together/.test(tb) && /Line 4's signature doesn't match/.test(tb), "a changed line is caught and named");
  ok(!/every line is signed/.test(tb) && !/takes were read/.test(tb), "and the page vouches for nothing");

  // A line taken out.
  w = await open(R.lines.filter((_, i) => i !== 2).join("\n"));
  ok(/doesn't hold together/.test(await go(w, "#/made")), "a line taken out is caught");

  // No WebCrypto (a file:// copy): it says so rather than guessing.
  w = await open(R.text, { noCrypto: true });
  if (!w.crypto || !w.crypto.subtle) ok(/can't check the record here/.test(await go(w, "#/made")), "with no way to check, it says so");
  else ok(true, "(this DOM always has WebCrypto; skipped)");

  // Back from the page lands on Cartridges, the screen as it was.
  ok(/Load a cartridge/.test(await go((w = await open(R.text), w), "#/shelf")) && /How A Course was made/.test(await go(w, "#/made")) && /Load a cartridge/.test(await go(w, "#/shelf")), "back and forth between Cartridges and the page");

  console.log(fail ? `\n${fail} failed` : "\nAll passed");
  process.exit(fail ? 1 : 0);
})();
