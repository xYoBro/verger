// Real Chrome run of a workout cartridge (fixtures.js `workout`): Start, sets, timed rests on tap and on auto,
// a page shown during a rest, carrying on after leaving, and finishing onto Afterwards with the pages kept under the day.
//   python3 -m http.server 8767 --bind 127.0.0.1      (from the repo root)
//   node test/workout.test.js [screenshot folder]
const { chromium } = require(process.env.PLAYWRIGHT || "/opt/node-tools/node_modules/playwright-core");
const EXE = process.env.CHROME || "/tmp/cft/x/chrome-headless-shell-linux64/chrome-headless-shell";
const URL0 = process.env.URL || "http://127.0.0.1:8767/";
const fs = require("fs"), path = require("path"), os = require("os");
const F = require("./fixtures");
const SHOTS = process.argv[2];
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const results = []; const ok = (c, m) => { results.push((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "workout-"));
  const zipPath = path.join(tmp, "A Week of Lifting.verger.zip"); fs.writeFileSync(zipPath, F.workoutZip());
  const bad = JSON.parse(JSON.stringify(F.workout)); bad.steps[0].panels[0].guided.moves[1].page = "nowhere";
  const badPath = path.join(tmp, "Broken.verger.zip"); fs.writeFileSync(badPath, F.zip({ "verger.json": JSON.stringify(bad) }));

  const browser = await chromium.launch({ executablePath: EXE, args: ["--autoplay-policy=no-user-gesture-required"] });
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` });
  const text = () => page.evaluate(() => document.querySelector("#app").innerText);
  const until = (re) => page.waitForFunction(([s, f]) => new RegExp(s, f).test(document.querySelector("#app").innerText), [re.source, re.flags], { timeout: 8000 });
  const toast = async (re) => { await page.waitForFunction((s) => new RegExp(s).test(document.querySelector("#toast").textContent), re.source); return page.textContent("#toast"); };

  // Chrome has no audioSession; stand one in so the bell's choice of session can be seen.
  await page.addInitScript(() => { navigator.audioSession = { type: "auto" }; navigator.vibrate = (p) => { window.__buzz = p; return true; }; });
  await page.goto(URL0); await page.waitForSelector(".wordmark");
  await page.setInputFiles("#pickDisc", badPath);
  const problem=page.locator("#importProblem:not(.hidden)");
  await problem.waitFor();
  ok(/shows a page that isn't there/.test(await problem.innerText()), "a move naming a missing page is turned away plainly");
  await page.click("#dismissImport");
  await page.setInputFiles("#pickDisc", zipPath); await toast(/loaded/);
  await page.waitForSelector("h1.big");
  let t = await text();
  ok(/Squat and plank/.test(t) && await page.isVisible('a.pill:has-text("Start")'), "Today: the day's one action is Start");
  ok(!/Squat cues|Workout/.test(t) && /Afterwards/.test(t), "before the workout: its pages stay hidden, Afterwards shows");
  await shot("w1-today");

  await page.click('a.pill:has-text("Start")'); await page.waitForSelector(".wname");
  t = await text();
  ok(/1 of 6/.test(t) && /SQUAT/i.test(await page.textContent(".wname")) && /Set 1 of 2/.test(t) && /Brace before/.test(t), "first move: Squat, set 1, its note, 1 of 6");
  ok((await page.textContent(".sticky .btn")).trim() === "Done · rest 0:03", "the button says the set is done and names the rest and its time");
  await shot("w2-set");

  await page.click('[data-act="wnext"]'); await page.waitForSelector(".wring");
  t = await text();
  ok(/Next\s*Squat\s*Set 2 of 2/i.test(t) && /Feet shoulder width/.test(t) && await page.isVisible('[data-act="wskip"]'), "rest: ring, what's next, the page, Skip rest");
  ok(await page.evaluate(() => { const a = document.querySelector("#audio"); return a.src.startsWith("blob:") && !a.paused; }), "rest: timing media is playing in the page");
  const bell=await page.evaluate(async()=>{
    const data=await (await fetch(document.querySelector("#audio").src)).arrayBuffer();
    const pcm=await new OfflineAudioContext(1,1,12000).decodeAudioData(data);
    const samples=pcm.getChannelData(0);
    return {seconds:pcm.duration,first:samples.findIndex(x=>Math.abs(x)>0.001)/pcm.sampleRate,
      peak:samples.reduce((v,x)=>Math.max(v,Math.abs(x)),0)};
  });
  console.log("Decoded bell",bell);
  ok(bell.first>2.5&&bell.first<3.1&&bell.peak>0.01&&bell.peak<1,"rest audio decodes with a quiet lead and a non-silent bell");
  await shot("w3-rest");
  ok(/over music/.test(await page.textContent(".wbell")) && await page.evaluate(() => navigator.audioSession.type) === "ambient", "the bell plays over music by default (ambient)");
  await page.$eval('[data-act="wbell"]', (b) => b.click()); await page.waitForFunction(() => /on silent/.test(document.querySelector(".wbell").textContent));
  ok(await page.evaluate(() => navigator.audioSession.type === "playback" && JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /verger/i.test(k)) || "{}")).bell === "silent" && !document.querySelector("#audio").paused), "Change: rings on silent (playback), kept, and the rest keeps timing");
  await page.$eval('[data-act="wbell"]', (b) => b.click()); await page.waitForFunction(() => /over music/.test(document.querySelector(".wbell").textContent));
  await page.waitForSelector('[data-act="wnext"]', { timeout: 6000 });
  ok(/2 of 6/.test(await text()) && (await page.textContent(".sticky .btn")).trim() === "Squat", "tap: when the rest runs out it waits, and the button is the next move");
  ok(await page.evaluate(() => Array.isArray(window.__buzz)), "time up: the phone buzzes where it can (Android) and the screen flashes");
  await shot("w4-rest-over");

  await page.click('[data-act="wnext"]'); await until(/3 of 6/);
  await page.click('a.back'); await page.waitForSelector("h1.big");
  ok(await page.isVisible('a.pill:has-text("Carry on")'), "leaving mid-workout: the day says Carry on");
  await page.click('a.pill:has-text("Carry on")'); await until(/3 of 6/);
  ok(/Set 2 of 2/.test(await text()), "carrying on opens the same move");

  await page.click('[data-act="wnext"]'); await page.waitForSelector(".wring");
  await until(/5 of 6/);
  ok(/PLANK/i.test(await page.textContent(".wname")), "auto: the rest moves on to the plank by itself");
  await until(/6 of 6/);
  ok(/Stretch/i.test(await page.textContent(".wname")) && (await page.textContent(".sticky .btn")).trim() === "Finish", "auto: the timed plank moves on; the last move's button finishes");

  await page.click('[data-act="wend"]'); await until(/How did the second set feel/);
  ok(/#\/p\/0\/after$/.test(await page.evaluate(() => location.hash)), "finishing opens Afterwards");
  ok(await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("verger.v1")); return !!s.prog["fixture-workout"].done["w-01"] && !s.prog["fixture-workout"].w; }), "finishing marks the day done and forgets the place in the workout");
  ok(await page.evaluate(() => { const a = document.querySelector("#audio"); return a.paused; }), "leaving the workout stops the timing sound");
  await page.goto(URL0 + "#/step/0"); await page.waitForSelector("h1.big");
  t = await text();
  ok(/Workout/.test(t) && /Squat cues/.test(t) && !(await page.$('a.pill:has-text("Start")')), "afterwards: the workout and its pages stay under the day");
  await shot("w5-day-done");
  await page.click('a.row:has-text("Squat cues")'); await until(/Knees over toes/);
  ok(true, "a rest's page opens from the day");

  // skipping a rest
  await page.goto(URL0 + "#/p/0/lift"); await page.waitForSelector(".wname");
  await page.click('[data-act="wnext"]'); await page.waitForSelector('[data-act="wskip"]');
  await page.click('[data-act="wskip"]'); await until(/3 of 6/);
  ok(await page.evaluate(() => document.querySelector("#audio").paused), "Skip rest goes straight on and stops the sound");
  ok(await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("verger.v1")); return s.prog["fixture-workout"].done["w-01"] !== undefined; }), "doing a finished workout again keeps it done");

  // a cartridge made from a Liftoscript program plays the same way
  const L = require("../tools/liftoscript.js");
  const made = L.toSteps(L.parse("# Week 1\n## Push\n// Slow on the way down\nBench Press / 2x8 / 95lb / 3s\nDips / 1x10\n## Day 2\nPlank / 1x1 2s|0s auto\n"));
  const lift = { verger: 1, id: "fixture-lift", title: "Made from Liftoscript", groups: made.groups, steps: made.steps };
  const liftPath = path.join(tmp, "Lift.verger.zip"); fs.writeFileSync(liftPath, F.zip({ "verger.json": JSON.stringify(lift) }));
  await page.evaluate(() => { document.querySelector("#toast").textContent = ""; });
  await page.setInputFiles("#pickDisc", liftPath); await toast(/loaded/);
  await page.goto(URL0 + "#/"); await page.waitForSelector("h1.big");
  ok(/Push/.test(await text()) && await page.isVisible('a.pill:has-text("Start")'), "from Liftoscript: the day is named Push and starts with Start");
  await page.click('a.pill:has-text("Start")'); await page.waitForSelector(".wname");
  ok(/Set 1 of 2/i.test(await text()) && (await page.innerText(".figs")).replace(/\s+/g, " ").trim() === "8 reps 95 lb" && /Slow on the way down/.test(await text()) && (await page.textContent(".sticky .btn")).trim() === "Done · rest 0:03", "from Liftoscript: the first set, its note, then a 3 second rest");
  await page.click('[data-act="wnext"]'); await page.waitForSelector('[data-act="wnext"]', { timeout: 6000 });
  ok((await page.textContent(".sticky .btn")).trim() === "Bench Press" && /Next\s*Bench Press\s*Set 2 of 2 · 8 reps · 95 lb/i.test(await text()), "from Liftoscript: when the rest runs out, the next set is one tap away");

  ok(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await browser.close();
  console.log(results.join("\n"));
  console.log(`${results.filter((r) => r.startsWith("PASS")).length} of ${results.length} passed`);
})().catch((e) => { console.error(e); console.log(results.join("\n")); process.exit(1); });
