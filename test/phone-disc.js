// Makes a second disc and its loose recordings for test/phone.test.js, from the course in fixtures.js.
// Run: node test/phone-disc.js /tmp/ph   then   node test/phone.test.js /tmp/ph/disc2.zip /tmp/ph/loose
const F = require("./fixtures.js"), fs = require("fs");
const dir = process.argv[2] || "/tmp/ph";
fs.mkdirSync(dir + "/loose", { recursive: true });
const c = JSON.parse(JSON.stringify(F.course));
c.steps.find((s) => s.id === "c-00").panels = [{ id: "after", title: "Afterwards", after: true, blocks: [{ t: "questions", items: ["What stayed with you?"] }] }];
c.groups.push({ id: "s3", title: "Going on" });
for (const n of [5, 6]) c.steps.push({ id: "c-0" + n, title: "Day " + n + " step", group: "s3", audio: "c-0" + n + ".mp3" });
fs.writeFileSync(dir + "/disc2.zip", F.zip({ "verger.json": JSON.stringify(c) }));
fs.writeFileSync(dir + "/loose/c-00.wav", F.wav(3));
fs.writeFileSync(dir + "/loose/c-01_final.wav", F.wav(3));
fs.writeFileSync(dir + "/loose/stray.wav", F.wav(2));
console.log("Made " + dir + "/disc2.zip and " + dir + "/loose");
