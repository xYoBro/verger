// Real Chrome run of Verger at iPhone 16 Pro Max size (440 x 956, 3x, touch, iPhone Safari user agent).
// Needs playwright-core and a Chrome build (set CHROME and PLAYWRIGHT to point at them).
// 1. Serve this repo:   python3 -m http.server 8767 --bind 127.0.0.1
// 2. Run:               node test/phone.test.js <a second disc.zip> <folder of loose mp3s for it> [screenshot folder]
//    The second disc is any disc whose first steps declare audio named by their ids; the loose folder holds
//    two files named with the first two step ids plus one stray file that matches nothing.
//    test/phone-disc.js makes both from the test course: node test/phone-disc.js /tmp/ph
const { chromium } = require(process.env.PLAYWRIGHT || "/opt/node-tools/node_modules/playwright-core");
const EXE = process.env.CHROME || "/tmp/cft/x/chrome-headless-shell-linux64/chrome-headless-shell";
const URL0 = process.env.URL || "http://127.0.0.1:8767/";
const fs = require("fs");
const [, , DISC2, LOOSE, SHOTS] = process.argv;
const results = []; const ok = (c, m) => { results.push((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: ["--autoplay-policy=no-user-gesture-required"] });
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` });
  const text = () => page.evaluate(() => document.querySelector("#app").innerText);
  const clearToast = () => page.evaluate(() => { document.querySelector("#toast").textContent = ""; });
  const go = async (sel, re) => { await page.click(sel); await page.waitForFunction(([s, f]) => new RegExp(s, f).test(document.querySelector("#app").innerText), [re.source, re.flags]); return text(); };
  const toast = async (re) => { await page.waitForFunction((s) => new RegExp(s).test(document.querySelector("#toast").textContent), re.source); return page.textContent("#toast"); };
  const wide = async (where) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= 440), `no sideways scroll: ${where}`);
  const tab = async (label) => { const before = await page.evaluate(() => location.hash); await page.click(`nav.tabs a:has-text("${label}")`); await page.waitForTimeout(50); };
  const passDays = (n) => page.evaluate((n) => {
    const s = JSON.parse(localStorage.getItem("verger.v1")), pr = s.prog[s.current];
    for (const id of Object.keys(pr.done)) { const d = new Date(pr.done[id] + "T12:00"); d.setDate(d.getDate() - n); pr.done[id] = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
    localStorage.setItem("verger.v1", JSON.stringify(s));
  }, n);
  const finish = async () => { // jump to the last second of the playing recording and let it end
    await page.waitForFunction(() => !document.querySelector("#audio").paused && document.querySelector("#audio").duration > 0);
    await page.evaluate(() => { const a = document.querySelector("#audio"); a.currentTime = a.duration - 0.6; });
    await page.waitForFunction(() => document.querySelector("#player").classList.contains("hidden"), null, { timeout: 15000 });
  };

  // ---------- empty player ----------
  await page.goto(URL0); await page.waitForSelector(".wordmark");
  let t = await text();
  ok(/Verger/.test(t) && /one step at a time/i.test(t), "first open: Verger, one step at a time");
  ok(await page.isVisible('[data-act="disc"]') && await page.isVisible('[data-act="sample"]'), "first open: Load a cartridge, Try a sample");
  ok(!(await page.isVisible("#tabs")), "no tabs before a disc");
  ok(await page.isVisible("#install"), "Safari on iPhone: Home Screen hint shows");
  await shot("01-welcome"); await wide("welcome");
  // a listener, often a child, stays in Verger: no screen has a link that leaves it, least of all to the studio
  const leaves = () => page.evaluate(() => [...document.querySelectorAll("a[href]")].filter((a) => a.origin + a.pathname !== location.origin + location.pathname).map((a) => a.textContent.trim() + " " + a.href).concat(/sacrist/i.test(document.body.innerText) ? ["the studio is named"] : []));
  let out = await leaves(); ok(!out.length, "welcome: nothing leads out of Verger" + (out.length ? ": " + out : ""));
  await page.click('[data-act="noinstall"]');

  // ---------- sample disc ----------
  await page.click('[data-act="sample"]');
  ok((await toast(/loaded/)) === "A Short Pause loaded", "sample loads");
  await page.waitForSelector("h1.big");
  t = await text();
  ok(/Arrive/.test(t) && /Day 1/.test(t), "Today shows the first step");
  ok(await page.isVisible("button.go"), "audio in the disc: the one action is Play");
  ok(/1 min/.test(t), "length shows beside Play");
  ok((await page.$$(".trail .tb i.now")).length === 1 && /1 of 5/i.test(t), "Today: the path shows where you are (1 of 5)");
  await shot("02-sample-today"); await wide("Today");
  const tabNames = await page.$$eval("nav.tabs a", (a) => a.map((x) => x.innerText.trim()));
  ok(tabNames.join(",") === "Today,Days,Notes,Cartridges", "tab bar: Today, Days, Notes, Cartridges, each with an icon (" + tabNames + ")");
  ok((await page.$$("nav.tabs a svg")).length === 4, "every tab has an icon");
  t = await go('nav.tabs a:has-text("Cartridges")', /About this cartridge/);
  ok(/Current/i.test(t) && /A Short Pause/.test(t) && /Load a cartridge/.test(t), "Discs: the disc playing, moving, loading, all on one page");
  ok(!(await page.isVisible('[data-act="remove"]')), "Discs: Remove stays hidden until Edit");
  await shot("15-discs"); await wide("Discs");
  await page.click('nav.tabs a:has-text("Today")'); await page.waitForSelector("h1.big");

  await page.click("button.go");
  await page.waitForFunction(() => !document.querySelector("#audio").paused);
  ok(await page.isVisible("#player") && !(await page.isVisible("#tabs")), "player fills the screen, tabs hidden");
  await page.waitForTimeout(1200); await shot("03-player");
  ok(/left/.test(await page.textContent("#player .left")), "player counts time left");
  ok(await page.isVisible("#player .trail .tb i.now"), "player: the path shows where you are");
  await page.click('[data-act="back15"]');
  await finish();
  t = await text();
  ok(/Afterwards/i.test(t) && /What did you notice first/.test(t), "recording ends: Afterwards opens");
  ok(!(await page.$('button[data-act="done"]')) && await page.isVisible('a.btn:has-text("Today")'), "hearing it to the end finishes the day: Afterwards offers Today, not Done");
  // leave Afterwards by the tab, as people do: the day still counts
  await page.click('nav.tabs a:has-text("Today")');
  await page.waitForFunction(() => /Breathe in fours/.test(document.querySelector("#app").innerText));
  t = await text();
  ok(/Day 1 done/.test(t) && /Tomorrow/i.test(t), "Today shows Day 1 done, then Tomorrow, without pressing Done");
  ok(/opens tomorrow/.test(t) && !(await page.$('[data-act="play"]')), "daily pace: tomorrow's day is locked and says it opens tomorrow");
  ok(await page.isVisible(".carry") && /until tomorrow/i.test(t) && /What did you notice first|\?/.test(await page.textContent(".carry p")), "a line from the finished day to sit with until tomorrow");
  ok((await page.$$(".trail .tb i.d")).length === 1 && /2 of 5/i.test(t), "path: one done, now at 2 of 5");
  await shot("04-tomorrow");

  // library link from a step, weekday page, cue
  await passDays(1); await page.reload(); await page.waitForSelector("h1.big"); // the next morning: Day 2 is open
  out = []; for (const h of ["#/", "#/steps", "#/library", "#/shelf", "#/details"]) { await page.goto(URL0 + h); await page.waitForTimeout(150); out.push(...await leaves()); }
  ok(!out.length, "nor does any screen with a cartridge" + (out.length ? ": " + out : ""));
  await page.goto(URL0 + "#/"); await page.waitForSelector("h1.big");
  ok(!(await page.$(".carry")) && await page.isVisible("button.go"), "next morning: Day 2 opens, the line to carry is gone");
  t = await go('a.row:has-text("Breathing in fours")', /Hold for/);
  ok(/Hold for/.test(t), "step link opens its library page");
  t = await go('nav.tabs a:has-text("Notes")', /Words to keep/);
  const sampleSets = { 1: "Walk", 4: "Walk", 2: "Eat", 5: "Eat", 3: "Leave", 6: "Leave", 0: "Rest" };
  ok(new RegExp(sampleSets[new Date().getDay()] + "[^\\n]* today").test(t), "library list says what today's set is");
  await go('a.row:has-text("Something for today")', /the week/i);
  ok(await page.isVisible(".todaycard") && await page.isVisible(".set.now"), "weekday page: today's card first, today's set marked");
  await go('nav.tabs a:has-text("Notes")', /Words to keep/); await go('a.row:has-text("Words to keep")', /Slow down/);
  await page.click('[data-act="cue"]');
  ok(/S d\.\s*L u\.\s*B a\./.test(await page.textContent(".prayer")), "First letters reduces the text");
  await go('nav.tabs a:has-text("Notes")', /Words to keep/); await go('a.row:has-text("Words to keep")', /practise/);
  ok(/Slow down/.test(await page.textContent(".prayer")), "First letters resets when you come back");

  // guided panel on a step without audio
  t = await go('nav.tabs a:has-text("Days")', / of 5/);
  ok(/1 of 5/.test(t), "Days: 1 of 5");
  ok((await page.$$(".tw a.tn")).length === 5 && (await page.$$(".tw a.tn.done")).length === 1 && (await page.$$(".tw a.tn.now")).length === 1, "short disc: one winding trail, done and next marked");
  ok((await page.$$(".tw path.seg-done")).length >= 1 && (await page.$$(".tw path.seg-todo")).length >= 1 && !(await page.$(".ov")), "trail: walked part solid, the rest dotted; no overview for one stage");
  await shot("05-sample-days"); await wide("Days list");
  await go('a.lb:has-text("Read slowly")', /Three short lines/);
  ok(/opens (tomorrow|in \d+ days)/.test(await text()) && !(await page.$('[data-act="done"]')) && !(await page.$("a.row")), "a later day is locked: says when it opens, nothing to play, do or read ahead");
  // a day passes with Day 2 done: Day 3 opens (put back afterwards)
  const saved = await page.evaluate(() => localStorage.getItem("verger.v1"));
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("verger.v1")); s.prog[s.current].done["pause-2"] = "2000-01-02"; localStorage.setItem("verger.v1", JSON.stringify(s)); });
  await passDays(1); await page.reload(); await page.waitForSelector("h1.big");
  await go('a.row:has-text("Reading")', /Once, slowly/);
  ok(/Read/.test(await page.textContent(".stepname")) && (await page.$$(".steps4 i.on")).length === 1, "guided: first move");
  await page.click('[data-act="gnext"]'); await page.click('[data-act="gnext"]');
  ok(/Rest/.test(await page.textContent(".stepname")) && await page.isVisible(".guided.dim"), "guided: last move dims the text");
  await shot("06-guided");
  await page.click('[data-act="gend"]');
  ok(/Read slowly/.test(await page.textContent("h1.big")), "guided: Done returns to the step");
  await page.evaluate((v) => localStorage.setItem("verger.v1", v), saved); await page.goto(URL0 + "#/"); await page.reload(); await page.waitForSelector("h1.big");

  // ---------- move to another device ----------
  const SAMPLE = __dirname + "/../samples/a-short-pause.zip", PLACE = "/tmp/verger-place-test.json";
  t = await go('nav.tabs a:has-text("Cartridges")', /About this cartridge/);
  await go('a[href="#/details"]', /Move my place/);
  t = await go('a.textlink:has-text("Move my place to another device")', /Send my place/);
  ok(/1 done/.test(t) && /Load a cartridge/.test(t), "move page: says what goes, one button, two steps for the other device");
  await shot("12-move"); await wide("move");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click('[data-act="sendplace"]')]);
  await dl.saveAs(PLACE);
  const place = JSON.parse(fs.readFileSync(PLACE, "utf8"));
  ok(place["verger-place"] === 1 && place.disc === "a-short-pause" && Object.keys(place.done).length === 1 && /my place\.json$/.test(dl.suggestedFilename()), "Send my place: one small file, only progress (" + fs.statSync(PLACE).size + " bytes)");

  { // a new phone: disc and place picked together
    const c2 = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA });
    const p2 = await c2.newPage(); p2.on("pageerror", (e) => errors.push(String(e)));
    await p2.goto(URL0); await p2.waitForSelector(".wordmark");
    await p2.setInputFiles("#pickDisc", [SAMPLE, PLACE]);
    await p2.waitForFunction(() => /place is here/.test(document.querySelector("#toast").textContent));
    ok(/Day 2 is next/.test(await p2.textContent("#toast")), "new phone, both files at once: " + await p2.textContent("#toast"));
    await p2.waitForSelector("h1.big");
    ok(/Breathe in fours/.test(await p2.textContent("#app")) && (await p2.$$(".trail .tb i.d")).length === 1, "new phone opens on Day 2 with Day 1 done");
    if (SHOTS) await p2.screenshot({ path: `${SHOTS}/13-moved.png` });
    // an older place never undoes what's done here
    await p2.evaluate(() => { const s = JSON.parse(localStorage.getItem("verger.v1")); s.prog["a-short-pause"].done["pause-2"] = "2026-12-09"; localStorage.setItem("verger.v1", JSON.stringify(s)); });
    await p2.reload(); await p2.waitForSelector("h1.big");
    await p2.goto(URL0 + "#/move"); await p2.waitForSelector('[data-act="sendplace"]');
    await p2.setInputFiles("#pickDisc", PLACE);
    await p2.waitForFunction(() => /place is here/.test(document.querySelector("#toast").textContent));
    ok(/Day 3 is next/.test(await p2.textContent("#toast")), "older place merged: nothing done here is undone");
    await c2.close();
  }
  { // a new phone: place first, disc after
    const c3 = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA });
    const p3 = await c3.newPage(); p3.on("pageerror", (e) => errors.push(String(e)));
    await p3.goto(URL0); await p3.waitForSelector(".wordmark");
    await p3.setInputFiles("#pickDisc", PLACE);
    await p3.waitForFunction(() => /Place kept/.test(document.querySelector("#toast").textContent));
    await p3.waitForFunction(() => /Load that cartridge/.test(document.querySelector("#app").innerText));
    ok(true, "place first: kept, and the welcome screen says to load the disc");
    if (SHOTS) await p3.screenshot({ path: `${SHOTS}/14-place-first.png` });
    await p3.setInputFiles("#pickDisc", SAMPLE);
    await p3.waitForFunction(() => /Day 2 is next/.test(document.querySelector("#toast").textContent));
    await p3.waitForSelector("h1.big");
    ok(/Breathe in fours/.test(await p3.textContent("#app")), "then the disc: picks up at Day 2");
    await c3.close();
  }
  { // a file that isn't a place
    const bad = "/tmp/verger-not-a-place.json"; fs.writeFileSync(bad, '{"hello":1}');
    await clearToast(); await page.setInputFiles("#pickDisc", bad);
    ok(/isn't a Verger place/.test(await toast(/place/)), "a stray .json is turned away plainly");
  }

  // ---------- second disc ----------
  if (DISC2) {
    await clearToast(); await page.setInputFiles("#pickDisc", DISC2);
    const name = await toast(/loaded|disc/);
    ok(/loaded/.test(name), "second disc loads: " + name);
    await page.waitForSelector("h1.big");
    ok(await page.isVisible('[data-act="media"]'), "audio not in the disc yet: the one action is Add recording");
    await shot("07-disc2-today"); await wide("disc 2 Today");
    const loose = fs.readdirSync(LOOSE).map((f) => `${LOOSE}/${f}`);
    await clearToast(); await page.setInputFiles("#pickMedia", loose);
    ok((await toast(/added|No recordings/)) === "2 recordings added", "loose files: two matched by id, stray skipped");
    await page.waitForSelector("button.go");
    ok(true, "Play shows once the recording is added");
    await page.click("button.go"); await finish();
    t = await text();
    ok(/Afterwards/i.test(t), "disc 2: recording ends on Afterwards");
    await page.click('a.btn:has-text("Today")');
    await page.waitForFunction(() => /done/.test(document.querySelector("#app").innerText));
    ok(await page.isVisible(".wait") && !(await page.$('[data-act="play"]')), "next step is locked until tomorrow");
    await page.tap("a.trail"); await page.waitForSelector(".stages"); await page.waitForTimeout(150);
    ok(/^#\/steps\/\d+$/.test(await page.evaluate(() => location.hash)) && (await page.$$(".tw a.tn.now")).length === 1, "tapping the small path on Today opens Days at that stage");
    await page.tap('.tw a.tn:not(.done):not(.now)'); await page.waitForSelector("h1.big");
    ok(/^#\/step\/\d+$/.test(await page.evaluate(() => location.hash)), "tapping a later day on the trail opens that day");
    await page.click('nav.tabs a:has-text("Today")'); await page.waitForSelector(".wait");

    await page.click("nav.tabs a:nth-child(2)"); await page.waitForSelector(".stages"); await page.waitForTimeout(150); t = await text();
    const nStages = (await page.$$(".stage")).length;
    ok(nStages >= 2 && (await page.$$(".ov button")).length === nStages, `grouped disc: ${nStages} stages, each a point on the overview`);
    ok((await page.$$(".tw a.tn.done")).length >= 1 && (await page.$$(".ov button.now")).length === 1 && (await page.$$(".tw a.tn.now")).length === 1, "trail marks done and next; overview marks the stage you're in");
    const onScreen = () => page.evaluate(() => { const b = document.querySelector(".stages"); return [Math.round(b.scrollLeft / b.clientWidth), Number(b.dataset.now), [...document.querySelectorAll(".ov button")].findIndex((x) => x.classList.contains("on"))]; });
    let [shown, nowK, onPip] = await onScreen();
    ok(shown === nowK && onPip === nowK, "Days opens on today's stage");
    const nowBox = await page.$eval(".stage:nth-child(" + (nowK + 1) + ") .tn.now", (e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; });
    ok(nowBox[0] >= 0 && nowBox[1] <= 440, "today's day is on screen");
    await shot("08-disc2-days"); await wide("disc 2 days");
    await page.click(".stage:nth-child(" + (nowK + 1) + ") .nextstage");
    await page.waitForFunction((k) => { const b = document.querySelector(".stages"); return Math.abs(b.scrollLeft - (k + 1) * b.clientWidth) < 2; }, nowK);
    await page.waitForTimeout(200);
    [shown, , onPip] = await onScreen();
    ok(shown === nowK + 1 && onPip === nowK + 1, "next-stage button slides to the next stage; overview follows");
    await page.waitForTimeout(700);
    const headTop = await page.$eval(".stage:nth-child(" + (nowK + 2) + ") .shr", (e) => e.getBoundingClientRect().top);
    ok(headTop > 0 && headTop < 500, "the next stage opens at its top, with the overview in view");
    await shot("08b-disc2-next-stage");
    // a sideways swipe: scroll the strip the way a finger does
    await page.evaluate(() => { const b = document.querySelector(".stages"); b.scrollBy({ left: b.clientWidth }); });
    await page.waitForTimeout(400);
    [shown, , onPip] = await onScreen();
    ok(shown === nowK + 2 && onPip === shown, "sideways scroll moves one stage; overview follows");
    await page.click('.ov button[data-to="0"]');
    await page.waitForFunction(() => document.querySelector(".stages").scrollLeft < 2);
    ok(true, "tapping a point on the overview goes to that stage");
    ok(!/Move to another|Recordings/.test(t), "Days is only the path");
    t = await go('nav.tabs a:has-text("Cartridges")', /Recordings/);
    ok(/2 of \d+ on this device/.test(t), "Discs counts recordings on this phone: " + (t.match(/\d+ of \d+ on this device/) || [""])[0]);
    ok(/A Short Pause/.test(t), "Discs lists the other disc on this phone");
    await shot("16-discs-two"); await wide("Discs with two");
    await page.click("nav.tabs a:nth-child(2)"); await page.waitForSelector(".stages");
    await shot("08-disc2-days"); await wide("disc 2 grid");

    // reload: everything stays on the phone
    await passDays(1); await page.goto(URL0 + "#/"); await page.reload(); await page.waitForSelector("h1.big");
    ok(await page.isVisible('button[data-act="play"]'), "after reload: same disc, recording still here");
    // The ZIP still omits the independently repaired recordings. Promotion
    // must refuse it and leave the installed copy and its progress intact.
    await clearToast(); await page.setInputFiles("#pickDisc", DISC2);
    await page.waitForSelector("#importProblem:not(.hidden)");
    const rejection = await page.innerText("#importProblem");
    ok(/Previous copy kept/.test(rejection) && /is missing/.test(rejection), "incomplete replacement identifies the missing file and keeps the prior copy");
    await page.click("#dismissImport");
    await page.waitForSelector('button[data-act="play"]');
    ok(await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("verger.v1")); return Object.keys(s.prog[s.current].done).length >= 1; }) && !/^Before/.test(await page.textContent(".dayno")), "rejected incomplete update keeps the place");
    ok(await page.isVisible('button[data-act="play"]'), "rejected incomplete update keeps added recordings");

    // library if the disc has one
    const tabs = await page.$$eval("nav.tabs a", (a) => a.map((x) => x.textContent));
    if (tabs.length === 4) {
      await go("nav.tabs a:nth-child(3)", /./); await page.waitForSelector(".glist"); await shot("09-disc2-library"); await wide("disc 2 library");
      const rows = await page.$$eval(".glist .row", (r) => r.map((x) => x.getAttribute("href")));
      for (const h of rows) {
        await page.goto(URL0 + h); await page.waitForSelector(".page-title");
        await wide("library " + h);
        if (await page.$(".todaycard")) await shot("10-disc2-weekday");
      }
    }

    // shelf: switch back to the sample, then remove it
    await page.goto(URL0 + "#/shelf"); await page.waitForSelector(".titlerow");
    await page.click('[data-act="edit"]');
    ok((await page.$$('[data-act="remove"]')).length === 2 && /Done/.test(await page.textContent('[data-act="edit"]')), "Edit shows Remove beside both discs");
    await shot("11-shelf-edit"); await wide("shelf edit");
    await page.click('[data-act="edit"]');
    await page.click('[data-act="use"][data-id="a-short-pause"]');
    await page.waitForFunction(() => location.hash === "#/" && document.querySelector("h1.big") && /Breathe in fours/.test(document.querySelector("#app").innerText));
    ok(true, "shelf: switching disc picks up its own place");
    await page.goto(URL0 + "#/shelf"); await page.waitForSelector(".titlerow");
    await page.click('[data-act="edit"]');
    await page.click('[data-act="remove"][data-id="a-short-pause"]');
    ok((await page.textContent('[data-act="remove"][data-id="a-short-pause"]')) === "Remove?", "Remove asks with a second tap");
    await page.click('[data-act="remove"][data-id="a-short-pause"]');
    await page.waitForFunction(() => document.querySelectorAll('[data-act="remove"]').length === 1);
    ok(true, "second tap removes the disc");
  }

  // ---------- offline ----------
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await page.waitForTimeout(500);
  await ctx.setOffline(true);
  await page.reload(); await page.waitForSelector("#app *");
  ok(!/can't store/.test(await text()) && (await text()).length > 10, "offline: Verger still opens");
  await ctx.setOffline(false);

  ok(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  console.log(results.join("\n"));
  console.log(`${results.filter((r) => r.startsWith("PASS")).length} of ${results.length} passed`);
  await browser.close();
})().catch((e) => { console.error(e); console.log(results.join("\n")); process.exit(1); });
