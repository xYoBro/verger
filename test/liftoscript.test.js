// The Liftoscript converter: a sample program in, the plain workouts file and Verger steps out.
//   node test/liftoscript.test.js
const L = require("../tools/liftoscript.js");
const fs = require("fs"), path = require("path");
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const known = new Set([...html.matchAll(/case "([a-z]+)"/g)].map((m) => m[1]));

const program = [
  "/// a sample program, not anyone's real one",
  "// Light week to start",
  "# Week 1 - Base",
  "## Day 1",
  "// Pause **2 seconds** at the bottom",
  "/// page: Squat cues.md",
  "main: Squat / 3x5 / 135lb / 90s / warmup: 1x5 45lb 30s, 1x3 80% / progress: lp(5lb)",
  "Bench Press, Barbell / 1x5 @8, 2x3 @9 / 120s / progress: custom() {~",
  "  if (completedReps >= reps) {",
  "    weights += 5lb",
  "  }",
  "~}",
  "Bent Over Row / 3x8 / 60kg / superset: A",
  "Chin Up / 3x5+ / superset: A",
  "Plank / 3x1 45s|30s auto",
  "Farmer Walk / 1x1 30s+|60s",
  "Split Squat | ! Bulgarian Split Squat / 2x8-12 \\",
  "  / 25lb / 75s",
  "T1 / used: none / 1x10, 2x8 / 70% / 150s",
  "",
  "## Day 2",
  "Deadlift[1-2] / 1x5 / 225lb / 180s",
  "Leg Press / ...T1",
  "Lunge / ...Bench Press[1:1] / 40lb",
  "",
  "# Week 2",
  "## Day 1",
  "Squat / 3x3 / 145lb / 120s",
  "## Day 2",
  "Leg Press / ...T1 / 80%",
].join("\n");

const p = L.parse(program);
ok(p.weeks.length === 2 && p.weeks[0].days.length === 2 && p.weeks[1].days.length === 2, "two weeks of two days");
const d1 = p.weeks[0].days[0].exercises, sq = d1[0];
ok(sq.name === "Squat" && sq.label === "main" && sq.sets.length === 3 && sq.sets[0].weight.n === 135 && sq.sets[2].rest === 90, "Squat: label, 3 sets of 5 at 135 lb, 90 s rest");
ok(sq.warmup.length === 2 && sq.warmup[0].rest === 30 && sq.warmup[1].weight.unit === "%", "warm-ups with their own rest and a percent");
ok(sq.notes[0] === "Pause **2 seconds** at the bottom" && sq.page === "Squat cues.md", "// note shown, /// page kept, /// comment dropped");
ok(d1[1].sets.length === 3 && d1[1].sets[0].rpe === 8 && d1[1].sets[1].rpe === 9 && d1[1].equipment === "Barbell", "per-set RPE; the script block is skipped");
ok(d1[3].sets[0].plus && d1[2].superset === "A" && d1[3].superset === "A", "AMRAP and a superset");
ok(d1[4].sets[0].seconds === 45 && d1[4].sets[0].rest === 30 && d1[4].sets[0].auto, "timed plank with auto");
ok(d1[5].sets[0].up && d1[5].sets[0].seconds === 30, "count-up hold");
ok(d1[6].name === "Bulgarian Split Squat" && d1[6].sets[0].to === 12 && d1[6].sets[0].rest === 75, "the ! variation, a rep range, a continued line");
ok(!d1.some((e) => e.name === "T1"), "a template is not a workout of its own");
const d2 = p.weeks[0].days[1].exercises;
ok(d2[1].sets.length === 3 && d2[1].sets[0].weight.n === 70 && d2[1].sets[0].rest === 150, "reuse of a template");
ok(d2[2].sets.length === 3 && d2[2].sets[0].weight.n === 40 && d2[2].sets[0].rpe === 8, "reuse of a day's exercise, with its weight overridden");
ok(p.weeks[1].days[1].exercises.some((e) => e.name === "Deadlift") && p.weeks[1].days[1].exercises.find((e) => e.name === "Leg Press").sets[0].weight.n === 80, "a repeat fills week 2; week 2 overrides its own reuse");
ok(p.warnings.some((w) => /Progression/.test(w)), "progression is said to stay in Liftosaur");

// the plain file reads back the same
const txt = L.toText(p, "sample.liftoscript");
ok(txt.startsWith("/// Made from sample.liftoscript."), "the plain file says what it was made from");
ok(/^main: Squat \/ 3x5 135lb 90s \/ warmup: 1x5 45lb 30s, 1x3 80%$/m.test(txt), "a line of the plain file: " + (txt.match(/^main: Squat.*$/m) || [""])[0]);
const back = L.parse(txt);
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
ok(canon(back.weeks) === canon(p.weeks) && back.warnings.length === 0, "reading the plain file gives the same program, with no warnings");
ok(L.toText(back, "sample.liftoscript") === txt, "and writes the same file again");

// Verger steps
const pages = (n) => (n === "Squat cues.md" ? { title: "Squat cues", blocks: [{ t: "p", text: "Knees out." }] } : null);
const out = L.toSteps(p, { pages });
ok(out.groups.length === 2 && out.groups[0].title === "Base" && out.steps.length === 4, "a group a week, a step a day");
ok(out.steps.map((s) => s.id).join(",") === "lift-w01-d1,lift-w01-d2,lift-w02-d1,lift-w02-d2", "step ids come from week and day, so edits keep them");
const s1 = out.steps[0], w = s1.panels[0], mv = w.guided.moves;
ok(w.start && w.id === "workout" && s1.panels.some((x) => x.id === "page-1" && x.title === "Squat cues"), "the workout panel starts the day; the page is its own panel");
ok(mv[0].name === "Squat" && mv[0].line === "Warm-up 1 of 2 · 5 reps · 45 lb" && mv[0].note === "Pause **2 seconds** at the bottom", "first move: the warm-up with the note");
ok(mv[1].name === "Rest" && mv[1].seconds === 30 && mv[1].page === "page-1", "its rest shows the squat page");
ok(mv.some((m) => m.line === "Set 1 of 3 · 5 reps · 135 lb") && mv.some((m) => m.line === "Set 1 of 3 · 5 reps · 135 lb" && m.note === undefined), "a working set's line");
const iRow = mv.findIndex((m) => m.name === "Bent Over Row"), iChin = mv.findIndex((m) => m.name === "Chin Up");
ok(iChin === iRow + 1 && mv[iChin + 1].name === "Rest" && mv[iChin + 1].seconds === 120 && mv[iChin + 2].name === "Bent Over Row", "superset: row then chin-up, then one rest");
ok(/5\+ reps \(as many as you can\)/.test(mv[iChin].line), "AMRAP reads plainly: " + mv[iChin].line);
const plank = mv.find((m) => m.name === "Plank");
ok(plank.seconds === 45 && plank.advance === "auto" && mv[mv.indexOf(plank) + 1].advance === "auto" && mv[mv.indexOf(plank) + 1].seconds === 30, "timed plank and its rest go on by themselves");
ok(mv.find((m) => m.name === "Farmer Walk").seconds === undefined, "a count-up hold is tapped, not timed");
ok(mv[mv.length - 1].name !== "Rest", "no rest after the last set");
ok(w.blocks[0].items[0] === "Squat: 3 sets", "the day's list of exercises");
const auto = L.toSteps(p, { advance: "auto" });
ok(auto.steps[0].panels[0].guided.advance === "auto" && auto.warnings.some((x) => /Squat cues.md/.test(x)), "auto for all; a missing page is said");
const all = (o) => JSON.stringify(o);
ok([...all(out.steps).matchAll(/"t":"([a-z]+)"/g)].every((m) => known.has(m[1])), "every block is one Verger already shows");

// a plain one-week file written by hand
const hand = L.parse("# Week 1\n## Push\nBench Press / 3x8 / 95lb / 90s\nDips / 3x10\n");
const hs = L.toSteps(hand);
ok(hs.groups.length === 0 && hs.steps[0].title === "Push" && hs.steps[0].panels[0].guided.moves.filter((m) => m.name === "Rest")[3].seconds === 120, "one week: no groups; the day's own name; 2:00 rest when none is given");
const bad = L.parse("Squat / 3xfive / 100lb\nRow / 3x8 / heavy");
ok(bad.warnings.length >= 2, "what wasn't understood is said: " + bad.warnings.join(" | "));

{ // timed sets with a rep target, plain timers, and bodyweight (0 lb)
  const t = L.toSteps(L.parse("# Week 1\n## Day A\nPower Pull / 1x10+ 30s|5s auto (Left), 1x10+ 30s|? (Right)\nBoxing / 2x1 0lb 240s|180s\nPull Up / 1x5 0lb 90s\n")).steps[0].panels[0].guided.moves;
  ok(t[0].line === "Set 1 of 2 · 10+ reps in 0:30 (as many as you can) · Left", "a timed set with a rep target: " + t[0].line);
  ok(t.find((m) => m.name === "Boxing").line === "Set 1 of 2 · 4:00", "a plain timer, with no weight for 0 lb: " + t.find((m) => m.name === "Boxing").line);
  ok(t.find((m) => m.name === "Pull Up").line === "Set 1 of 1 · 5 reps", "bodyweight says no weight: " + t.find((m) => m.name === "Pull Up").line);
  ok(t.every((m) => !("page" in m)), "no empty page on a rest");
  ok(t[0].set === "Set 1 of 2" && JSON.stringify(t[0].figs) === '[["10+","reps"]]' && t[0].how === "In 0:30, as many as you can · Left", "big numbers for a timed set: " + JSON.stringify([t[0].set, t[0].figs, t[0].how]));
  ok(t.find((m) => m.name === "Boxing").figs === undefined, "a plain timer has no big numbers");
  const mx = L.toSteps(L.parse("# Week 1\n## Day A\nBench / 1x5+ 150lb (Max)\n")).steps[0].panels[0].guided.moves[0];
  ok(JSON.stringify(mx.figs) === '[["5+","reps"],["150","lb"]]' && mx.how === "As many as you can" && !/Max/.test(mx.line), "a Max label isn't said twice: " + mx.line + " / " + mx.how);
  const n = L.toSteps(L.parse("# Week 1\n## Day A\n// Rotate open. [Demo](https://example.com/v/1)\nPower Pull / 1x10\n"));
  ok(n.steps[0].panels[0].guided.moves[0].note === "Rotate open." && n.warnings.some((w) => /Web links/.test(w)), "a web link in a note is left out, and said");
}
console.log(fails ? `${fails} failed` : "ALL PASS");
process.exitCode = fails ? 1 : 0;
