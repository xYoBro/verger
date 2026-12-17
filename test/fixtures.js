// Two neutral cartridges that stand for the two experiences Verger must never change:
//   course: a daily course (stages, a recording a day, a guided reading, questions afterwards, a line to carry, a library)
//   plan:   a daily reading plan (several recordings a day, played in a row) with a free shelf of books beside it
// Both are built here, in memory, as real zips with real (silent) audio, so tests need no files.
const zlib = require("zlib");

function wav(seconds, rate = 8000) { // 8-bit mono silence
  const n = Math.round(seconds * rate), b = Buffer.alloc(44 + n, 128);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(n, 40);
  return b;
}
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
// A zip of stored entries (media) and deflated ones (json), as Verger expects.
function zip(files) {
  const locals = [], centrals = []; let off = 0;
  for (const [name, data0] of Object.entries(files)) {
    const data = Buffer.isBuffer(data0) ? data0 : Buffer.from(data0), deflate = /\.json$/.test(name);
    const body = deflate ? zlib.deflateRawSync(data) : data, nm = Buffer.from(name), crc = crc32(data);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(deflate ? 8 : 0, 8); lh.writeUInt16LE(0x5c21, 12);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(body.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nm.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(deflate ? 8 : 0, 10); ch.writeUInt16LE(0x5c21, 14);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(body.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, nm, body); centrals.push(ch, nm); off += 30 + nm.length + body.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, end]);
}

const course = {
  verger: 1, id: "fixture-course", title: "A Course of Days", version: "1", pace: "daily",
  words: { step: "Day", steps: "Days", group: "Stage", library: "Library", libraryTitle: "Pages to return to" },
  groups: [{ id: "s1", title: "Arriving" }, { id: "s2", title: "Staying" }],
  steps: [
    { id: "c-00", label: "Before you start", short: "0", title: "How this works", group: "s1", aim: "What the days ask, and how long each one takes.", audio: "audio/c-00.wav", minutes: 4 },
    { id: "c-01", label: "Day 1", short: "1", title: "Arrive", group: "s1", aim: "Sit down. Let one quiet minute begin and end with the bell.", audio: "audio/c-01.wav", minutes: 12,
      carry: "Where did the quiet begin?",
      panels: [
        { id: "read", title: "Reading", hint: "3 lines", heading: "Three lines",
          guided: { moves: [["Read", "Once, slowly."], ["Stay", "Which word stays with you?"], ["Speak", "Say one line back, in your own words."], ["Rest", "Let it sit. Nothing to do."]], dimLast: true, end: "Done" },
          blocks: [{ t: "passage", ref: "A short reading", verses: [[1, "The kettle ticks as it cools."], [2, "Outside, a door closes somewhere."], null, [3, "Nothing here needs you for a minute."]] }] },
        { id: "after", title: "Afterwards", hint: "2 questions", after: true, blocks: [{ t: "questions", items: ["What did you notice first?", "Where did the quiet begin?"] }] }],
      links: [{ text: "Words to keep", to: "library:words" }] },
    { id: "c-02", label: "Day 2", short: "2", title: "Breathe in fours", group: "s1", aim: "Count four in and four out, until the second bell.", audio: "audio/c-02.wav", minutes: 12,
      blocks: [{ t: "lead", text: "Today is only counting." }, { t: "ul", items: ["Four in.", "Four out."] }] },
    { id: "c-03", label: "Day 3", short: "3", title: "Look back", group: "s2", aim: "No recording today. Answer the questions, then you're done.",
      panels: [{ id: "after", title: "Afterwards", hint: "1 question", after: true, blocks: [{ t: "questions", items: ["Which day was easiest?"] }] }] },
    { id: "c-04", label: "Day 4", short: "4", title: "Begin again", group: "s2", aim: "The same minute, a little longer.", audio: "audio/c-04.wav", minutes: 15 },
  ],
  library: [
    { id: "words", title: "Words to keep", cue: true, blocks: [{ t: "p", text: "Tap **First letters** to practise saying this from memory." }, { t: "prayer", text: "Slow down.\nLook up.\nBegin again." }, { t: "source", text: "Written for this sample." }] },
    { id: "week", title: "Something for each day", blocks: [{ t: "weekday", today: "{}", heading: "The week", sets: [
      { title: "Walk without a phone", days: [1, 4], when: "Monday, Thursday", items: ["Ten minutes is enough."] },
      { title: "Eat one meal slowly", days: [2, 5], when: "Tuesday, Friday", items: ["Put the fork down between bites."] },
      { title: "Leave a room tidier", days: [3, 6], when: "Wednesday, Saturday", items: ["One drawer is enough."] },
      { title: "Rest", days: [0], when: "Sunday", items: ["Nothing to add today."] }] }] },
    { id: "how", title: "How to sit", blocks: [{ t: "facts", items: [["Back", "Upright, not stiff."], ["Hands", "Resting where they fall."]] }, { t: "note", text: "Any chair will do." }] },
  ],
  end: { title: "That's the course.", text: "Every day is still here." },
};

const T = (id, title, seconds) => ({ id, src: `audio/${id}.wav`, title, seconds });
const plan = {
  verger: 1, id: "fixture-plan", title: "A Reading Plan", version: "1", pace: "daily",
  words: { step: "Day", steps: "Days", group: "Period", library: "Library", libraryTitle: "" },
  groups: [{ id: "p1", title: "Beginnings" }, { id: "p2", title: "Journeys" }],
  tracks: [T("r-01-1", "Book One 1", 6), T("r-01-2", "Book One 2", 5), T("r-01-3", "Book One 3", 4), T("r-02-1", "Book Two 1", 6), T("r-02-2", "Book Two 2", 5)],
  steps: [
    { id: "d-001", label: "Day 1", short: "1", title: "Book One 1 · Book One 2", group: "p1", tracks: ["r-01-1", "r-01-2"],
      panels: [{ id: "after", title: "Afterwards", after: true, guided: { moves: [["Remember", "One thing that happened."], ["Ask", "What did it ask of you?"]], end: "Done" }, blocks: [{ t: "questions", items: ["What did today's reading ask of you?"] }] }] },
    { id: "d-002", label: "Day 2", short: "2", title: "Book One 3", group: "p1", tracks: ["r-01-3"] },
    { id: "d-003", label: "Day 3", short: "3", title: "Book Two 1 · Book Two 2", group: "p2", tracks: ["r-02-1", "r-02-2"] },
  ],
  collection: { word: "Books", title: "Every book, any time", unit: "chapter", units: "chapters", sections: [
    { title: "The first books", items: [{ id: "b-1", title: "Book One", tracks: ["r-01-1", "r-01-2", "r-01-3"] }, { id: "b-2", title: "Book Two", tracks: ["r-02-1", "r-02-2"], note: "Chapter 3 isn't recorded." }] }] },
  end: { title: "The whole plan is read.", text: "Every day is still here." },
};

// The reading plan again, its shelf behind two doors (Selections and Every book) with a chapter recorded in two parts.
const U = (id, title, seconds, unit) => Object.assign(T(id, title, seconds), { unit });
const doored = Object.assign(JSON.parse(JSON.stringify(plan)), { id: "fixture-doors", title: "A Shelf With Doors",
  tracks: [...plan.tracks, U("r-03-1a", "Book Three 1:1-20", 4, "Book Three 1"), U("r-03-1b", "Book Three 1:21-40", 4, "Book Three 1"), T("r-03-2", "Book Three 2", 4)] });
doored.collection = { ...plan.collection,
  doors: [{ id: "sel", title: "Selections", item: "reading", items: "readings" }, { id: "books", title: "Every book", item: "book", items: "books" }],
  sections: [
    { title: "Wisdom", door: "sel", items: [{ id: "w-1", title: "The first words", tracks: ["r-01-1"] }, { id: "w-2", title: "A long song", tracks: ["r-03-1a", "r-03-1b"] }] },
    { title: "Stories", door: "sel", items: [{ id: "st-1", title: "The journey", tracks: ["r-02-1", "r-02-2"] }] },
    { ...plan.collection.sections[0], door: "books" },
    { title: "The later books", door: "books", items: [{ id: "b-3", title: "Book Three", tracks: ["r-03-1a", "r-03-1b", "r-03-2"] }] }] };

// A workout: one step whose main action is a walk-through of sets and timed rests, with a page shown in a rest.
const workout = {
  verger: 1, id: "fixture-workout", title: "A Week of Lifting", subtitle: "Three days a week", author: "Test",
  words: { step: "Day", steps: "Days", group: "Week" },
  groups: [{ id: "wk1", title: "Getting started" }],
  steps: [
    { id: "w-01", label: "Day 1", title: "Squat and plank", group: "wk1", aim: "Two sets, then a short hold.",
      panels: [
        { id: "lift", title: "Workout", start: true, guided: { advance: "tap", end: "Finish", moves: [
          { name: "Squat", line: "Set 1 of 2 · 8 reps · 135 lb", note: "Brace before you go down." },
          { name: "Rest", seconds: 3, page: "cues" },
          { name: "Squat", line: "Set 2 of 2 · 8 reps · 135 lb" },
          { name: "Rest", seconds: 2, advance: "auto" },
          { name: "Plank", line: "Hold", seconds: 2, advance: "auto" },
          { name: "Stretch", line: "Hips and hamstrings, as long as you like." }] },
          blocks: [{ t: "p", text: "Today's lifts." }] },
        { id: "cues", title: "Squat cues", blocks: [{ t: "h", text: "Squat cues" }, { t: "p", text: "Feet shoulder width. Knees over toes." }] },
        { id: "after", title: "Afterwards", after: true, blocks: [{ t: "questions", items: ["How did the second set feel?"] }] }] },
    { id: "w-02", label: "Day 2", title: "Rest day", group: "wk1", blocks: [{ t: "p", text: "Walk if you like." }] },
  ],
};

// A shelf alone: recordings named by date and title, in sections by year, with no steps (opens on its shelf).
const shelfAlone = {
  verger: 1, id: "fixture-home", title: "Home Life", version: "1", pace: "free", seek: "anywhere", shelf: "Family",
  tracks: [T("h-0001", "First snow", 6), T("h-0002", "Grace before dinner", 5), T("h-0003", "The story of the lost dog", 4)],
  collection: { word: "Recordings", title: "", unit: "recording", units: "recordings", sections: [
    { title: "2026", items: [{ id: "i-h-0001", title: "First snow", date: "2026-12-10", tracks: ["h-0001"] }, { id: "i-h-0002", title: "Grace before dinner", date: "2026-11-26", tracks: ["h-0002"], note: "Thanksgiving, at the long table." }] },
    { title: "2025", items: [{ id: "i-h-0003", title: "The story of the lost dog", date: "2025-08-02", tracks: ["h-0003"] }] }] },
};

// A picture to stand in for an engraving: warm paper with dark rings, as a PNG (the browser reads it whatever its name).
function png(w, h, seed = 1) {
  const be = (n) => Buffer.from([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]); return Buffer.concat([be(data.length), b, be(crc32(b))]); };
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) {
    const d = Math.hypot(x - w * (0.3 + 0.1 * seed), y - h * 0.35) / 9, v = (Math.sin(d) * 0.5 + 0.5) * (1 - y / h * 0.5), o = y * (w * 3 + 1) + 1 + x * 3;
    raw[o] = 30 + v * 208; raw[o + 1] = 24 + v * 205; raw[o + 2] = 19 + v * 192; } }
  const ihdr = Buffer.concat([be(w), be(h), Buffer.from([8, 2, 0, 0, 0])]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
// The reading plan with pictures: a cover, and Book One's own (its chapters and the day that reads it show it too).
const P = (id, title, seed) => ({ id, src: `pictures/${id}.jpg`, square: `pictures/${id}-square.jpg`, title, artist: "A. Engraver", year: "1866",
  alt: title, focus: [50, 35], licence: "Public domain", source: "https://commons.wikimedia.org/wiki/File:Fixture", seed });
const pictured = JSON.parse(JSON.stringify(plan));
Object.assign(pictured, { id: "fixture-pictures", title: "A Plan With Pictures", pictures: [P("cartridge", "The Morning", 1), P("book-one", "The Garden", 2)], cover: "cartridge" });
pictured.collection.sections[0].items[0].picture = "book-one";
for (const t of pictured.tracks) if (t.id.startsWith("r-01")) t.picture = "book-one";

function build(m, seconds) {
  const files = { "verger.json": JSON.stringify(m) };
  for (const s of m.steps || []) if (s.audio) files[s.audio] = wav(seconds[s.id] || 8);
  for (const t of m.tracks || []) files[t.src] = wav(t.seconds);
  for (const p of m.pictures || []) { files[p.src] = png(480, 640, p.seed); files[p.square] = png(300, 300, p.seed); }
  if (m.pictures) files["verger.json"] = JSON.stringify(Object.assign({}, m, { pictures: m.pictures.map(({ seed, ...p }) => p) }));
  return zip(files);
}
// The same cartridge under another id and title, on a shelf: for the Cartridges page once there are many.
const shelved = (m, id, title, shelf) => build(Object.assign(JSON.parse(JSON.stringify(m)), { id, title, shelf }), {});
module.exports = { wav, zip, png, pictured, picturedZip: () => build(pictured, {}), course, plan, doored, workout, shelfAlone, shelved, shelfAloneZip: () => build(shelfAlone, {}), dooredZip: () => build(doored, {}), courseZip: () => build(course, {}), planZip: () => build(plan, {}), workoutZip: () => build(workout, {}) };
