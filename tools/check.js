// The one cartridge check: every cartridge passes this before it is packed or handed to a phone.
// It runs Verger's own load check (checkManifest, read out of index.html so the two can never drift apart),
// then the things Verger would only find later on a phone: blocks it can't show, pages and links that go
// nowhere, pictures missing from the zip, a step with two closing pages.
//
//   node tools/check.js "A Course.verger.zip"     // or a verger.json, or a folder holding one
//   const C = require("./tools/check.js"); C.check(manifest, fileNames) // → { errors, warnings }
// Exit code 0 when it passes (warnings are fine), 1 when something must be fixed.
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const HTML = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const KNOWN = new Set([...HTML.matchAll(/case "([a-z]+)"/g)].map((m) => m[1]));
const checkManifest = (() => {
  const src = HTML.match(/\nfunction checkManifest\(m\) \{[\s\S]*?\n  return m;\n\}/);
  if (!src) throw new Error("check.js: checkManifest wasn't found in index.html");
  return new Function(src[0] + "\nreturn checkManifest;")();
})();

function check(manifest, files) {
  const errors = [], warnings = [], has = (f) => !files || files.has(f);
  let m;
  try { m = checkManifest(JSON.parse(JSON.stringify(manifest))); } catch (e) { return { errors: [e.message], warnings }; }
  if (!["daily", "free"].includes(m.pace)) errors.push(`pace is "${m.pace}"; it can be "daily" or "free".`);
  if (manifest.seek !== undefined && !["anywhere", "shelf", "nowhere"].includes(manifest.seek)) errors.push(`seek is "${manifest.seek}"; it can be "anywhere", "shelf" or "nowhere".`);
  if (m.collection && m.collection.doors) {   // doors: each with its own id and title; a section naming none sits behind the first
    const ds = m.collection.doors, ids = ds.map((d) => d.id);
    ds.forEach((d, k) => { if (!d.id || !d.title || ids.indexOf(d.id) !== k) errors.push(`collection door ${k + 1} needs its own id and a title.`); });
    for (const sec of m.collection.sections) if (sec.door !== undefined && !ids.includes(sec.door)) warnings.push(`collection section "${sec.title || "?"}" names door "${sec.door}", which isn't there; it sits behind the first door.`);
  }
  const groups = new Set(m.groups.map((g) => g.id)), steps = new Set(m.steps.map((s) => s.id)), lib = new Set(m.library.map((p) => p.id));
  const target = (to, where) => {
    const [k, v] = String(to || "").split(":");
    if (k === "library" ? !lib.has(v) : k === "step" ? !steps.has(v) : true) errors.push(`${where}: the link to "${to}" goes nowhere.`);
  };
  const blocks = (list, where) => {
    for (const b of list || []) {
      if (!KNOWN.has(b.t)) { errors.push(`${where}: Verger can't show a "${b.t}" block.`); continue; }
      if ((b.t === "image" || b.t === "file") && !has(b.src)) errors.push(`${where}: ${b.src} isn't in the cartridge.`);
      if (b.t === "link") target(b.to, where);
    }
  };
  for (const s of m.steps) {
    if (s.pendingAudio && (s.pendingAudio !== true || s.audio || s.tracks)) errors.push(s.id + ": unfinished step also declares audio.");
    if (s.group && !groups.has(s.group)) errors.push(`${s.id}: its group "${s.group}" isn't in groups.`);
    for (const src of s.audio ? [s.audio] : []) if (!has(src)) warnings.push(`${s.id}: ${src} isn't in the zip yet (it can be added on the phone).`);
    blocks(s.blocks, s.id);
    for (const l of s.links || []) target(l.to, s.id);
    const ids = new Set();
    for (const pn of s.panels || []) {
      if (!pn.id || ids.has(pn.id)) errors.push(`${s.id}: two panels share the id "${pn.id}".`);
      ids.add(pn.id);
      blocks(pn.blocks, `${s.id} › ${pn.title || pn.id}`);
    }
    const panels = s.panels || [];
    if (panels.filter((p) => p.after).length > 1) errors.push(`${s.id}: only one panel can be the closing page (after).`);
    if (panels.filter((p) => p.start).length > 1) errors.push(`${s.id}: only one panel can start the step (start).`);
    if (panels.some((p) => p.start) && (s.audio || s.tracks)) warnings.push(`${s.id}: it has a recording, so Play is its action and the start panel is only a row.`);
  }
  for (const t of m.tracks) if (!has(t.src)) warnings.push(`track ${t.id}: ${t.src} isn't in the zip yet.`);
  if (m.collection) for (const sec of m.collection.sections) for (const it of sec.items || [])   // a date shows under the item: 2026-12-10, 2026-12 or 2026
    if (it.date !== undefined && !/^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/.test(String(it.date))) warnings.push(`collection item ${it.id}: its date "${it.date}" shows as written; write it like 2026-12-10.`);
  for (const p of m.library) blocks(p.blocks, `library › ${p.title || p.id}`);
  // Pictures: each with its own id and a file in the zip, and where it came from and under what licence, so the art
  // can be traced and passed on. A name that points at no picture is left out by Verger, so it is only a note.
  const raw = Array.isArray(manifest.pictures) ? manifest.pictures : [], pids = new Set();
  if (manifest.pictures !== undefined && !Array.isArray(manifest.pictures)) errors.push("pictures must be a list.");
  raw.forEach((p, k) => {
    const who = `picture ${(p && p.id) || k + 1}`;
    if (!p || !p.id || !p.src || pids.has(p.id)) { errors.push(`${who}: every picture needs its own id and a file (src).`); return; }
    pids.add(p.id);
    for (const f of [p.src, p.square].filter(Boolean)) if (!has(f)) errors.push(`${who}: ${f} isn't in the cartridge.`);
    if (!p.licence) errors.push(`${who}: say its licence (licence), such as "Public domain".`);
    if (!p.source) errors.push(`${who}: say where it came from (source), such as its page on Wikimedia Commons.`);
    if (p.focus !== undefined && !(Array.isArray(p.focus) && p.focus.length === 2 && p.focus.every((x) => x >= 0 && x <= 100))) warnings.push(`${who}: focus is two numbers from 0 to 100 (across, down); it's left at the middle.`);
  });
  const named = (o, who) => { if (o && o.picture != null && !pids.has(o.picture)) warnings.push(`${who}: its picture "${o.picture}" isn't in pictures, so none shows.`); };
  if (manifest.cover != null && !pids.has(manifest.cover)) warnings.push(`cover: "${manifest.cover}" isn't in pictures, so none shows.`);
  for (const x of manifest.steps || []) named(x, x.id);
  for (const x of manifest.groups || []) named(x, `group ${x.id}`);
  for (const x of manifest.tracks || []) named(x, `track ${x.id}`);
  for (const sec of (manifest.collection && manifest.collection.sections) || []) for (const it of sec.items || []) named(it, `collection item ${it.id}`);
  return { errors, warnings };
}

// A small zip reader (stored and deflated entries), so the check needs nothing installed.
function readZip(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error("That isn't a zip file.");
  const n = buf.readUInt16LE(e + 10), out = new Map();
  let p = buf.readUInt32LE(e + 16);
  for (let k = 0; k < n; k++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nl);
    out.set(name, () => { const ln = buf.readUInt16LE(off + 26), lx = buf.readUInt16LE(off + 28), data = buf.subarray(off + 30 + ln + lx, off + 30 + ln + lx + size); return method === 8 ? zlib.inflateRawSync(data) : data; });
    p += 46 + nl + xl + cl;
  }
  return out;
}
function load(where) {
  if (fs.statSync(where).isDirectory()) {
    const files = new Set(); const walk = (d, pre) => { for (const f of fs.readdirSync(d)) { const full = path.join(d, f); if (fs.statSync(full).isDirectory()) walk(full, pre + f + "/"); else files.add(pre + f); } };
    walk(where, "");
    return { manifest: JSON.parse(fs.readFileSync(path.join(where, "verger.json"), "utf8")), files };
  }
  if (/\.json$/i.test(where)) return { manifest: JSON.parse(fs.readFileSync(where, "utf8")), files: null };
  const z = readZip(fs.readFileSync(where));
  if (!z.has("verger.json")) throw new Error("That zip has no verger.json, so it isn't a Verger cartridge.");
  return { manifest: JSON.parse(z.get("verger.json")().toString("utf8")), files: new Set(z.keys()) };
}

module.exports = { check, load, readZip };

if (require.main === module) {
  const where = process.argv[2];
  if (!where) { console.error('node tools/check.js "A Course.verger.zip"'); process.exit(2); }
  try {
    const { manifest, files } = load(where), r = check(manifest, files);
    for (const w of r.warnings) console.log("note: " + w);
    for (const e of r.errors) console.log("fix:  " + e);
    console.log(r.errors.length ? `${manifest.title || where}: ${r.errors.length} to fix` : `OK ${manifest.title}: ${manifest.steps.length} steps`);
    process.exitCode = r.errors.length ? 1 : 0;
  } catch (e) { console.log("fix:  " + e.message); process.exitCode = 1; }
}
