// The one cartridge check (tools/check.js): good cartridges pass, and each kind of mistake is named.
//   node test/check.test.js
const C = require("../tools/check.js"), F = require("./fixtures.js"), L = require("../tools/liftoscript.js");
const fs = require("fs"), os = require("os"), path = require("path");
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "check-"));
const fromZip = (name, buf) => { const f = path.join(tmp, name); fs.writeFileSync(f, buf); const { manifest, files } = C.load(f); return C.check(manifest, files); };

for (const [name, buf] of [["course", F.courseZip()], ["plan", F.planZip()], ["workout", F.workoutZip()], ["sample", fs.readFileSync(path.join(__dirname, "../samples/a-short-pause.zip"))]]) {
  const r = fromZip(name + ".zip", buf);
  ok(r.errors.length === 0, `${name} passes` + (r.errors.length ? ": " + r.errors.join(" | ") : ""));
}
const lift = L.toSteps(L.parse("# Week 1\n## Day 1\nSquat / 3x5 / 135lb / 90s\n# Week 2\n## Day 1\nSquat / 3x3 / 145lb\n"));
const lr = C.check({ verger: 1, id: "lift", title: "Lift", groups: lift.groups, steps: lift.steps }, new Set(["verger.json"]));
ok(lr.errors.length === 0 && lr.warnings.length === 0, "a cartridge made from Liftoscript passes with nothing to note");

const bad = JSON.parse(JSON.stringify(F.workout));
const w = bad.steps[0];
w.panels.push({ id: "after", title: "Again", after: true, blocks: [] });
w.panels[1].blocks.push({ t: "video", src: "x.mp4" }, { t: "image", src: "pics/missing.png" }, { t: "link", text: "Go", to: "step:nope" });
w.group = "wk9";
bad.pace = "weekly";
const r = C.check(bad, new Set(["verger.json"]));
const has = (re) => r.errors.some((e) => re.test(e));
ok(has(/two panels share the id "after"/), "two panels with one id");
ok(has(/only one panel can be the closing page/), "two closing pages");
ok(has(/can't show a "video" block/), "a block Verger can't show");
ok(has(/pics\/missing.png isn't in the cartridge/), "a picture missing from the zip");
ok(has(/"step:nope" goes nowhere/), "a link that goes nowhere");
ok(has(/group "wk9" isn't in groups/), "a group that isn't there");
ok(has(/pace is "weekly"/), "a pace Verger doesn't know");
const load = C.check({ verger: 1, id: "x", title: "X", steps: [{ id: "a", panels: [{ id: "p", guided: { moves: [{ name: "Rest", seconds: -5 }] } }] }] });
ok(load.errors.length === 1 && /isn't a number of seconds/.test(load.errors[0]), "Verger's own load check runs first: " + load.errors[0]);
const noAudio = fromZip("na.zip", F.zip({ "verger.json": JSON.stringify(F.course) }));
ok(noAudio.errors.length === 0 && noAudio.warnings.some((x) => /isn't in the zip yet/.test(x)), "recordings still to come are a note, not a fault");

const doored = (doors, door) => { const m = JSON.parse(JSON.stringify(F.plan)); m.collection.doors = doors; m.collection.sections[0].door = door; return C.check(m); };
ok(doored([{ id: "sel", title: "Selections" }, { id: "books", title: "Every book" }], "books").errors.length === 0, "a shelf behind two doors passes");
ok(doored([{ id: "sel", title: "Selections" }, { id: "sel", title: "Again" }], "sel").errors.some((x) => /door 2 needs its own id/.test(x)), "two doors with one id: named");
ok(doored([{ id: "sel", title: "Selections" }], "gone").warnings.some((x) => /names door "gone"/.test(x)), "a section naming a door that isn't there: a note");

const partial = { verger:1, id:"partial", title:"Partial", steps:[{id:"one",title:"One",pendingAudio:true}] };
ok(!C.check(partial,new Set()).errors.length, "pending step needs no MP3");
partial.steps[0].audio="one.mp3";
ok(C.check(partial,new Set()).errors.length>0, "pending cannot excuse a dangling audio reference");

console.log(fails ? `${fails} failed` : "ALL PASS");
process.exitCode = fails ? 1 : 0;
