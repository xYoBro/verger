// The look lock: photographs every screen of two fixture cartridges (a daily course and a reading plan with a
// shelf, see fixtures.js) and compares each photo with the approved one in test/look/. Any difference fails.
//
//   python3 -m http.server 8767 --bind 127.0.0.1      (from the repo root)
//   node test/look.test.js              compare; a changed screen is written to test/look/new/ to look at
//   node test/look.test.js --approve    after a person has looked at the changes: make them the new approved look
//
// Needs playwright-core and a Chrome build (PLAYWRIGHT and CHROME point at them). The photos depend on the Chrome
// build and its fonts, so approve again, after looking, when either changes. The words on every screen are also kept
// (test/look/words.json), so a failure says what changed in plain text too.
// --words checks the words on every screen and not the photos: what GitHub runs before publishing, where the fonts differ.
const { chromium } = require(process.env.PLAYWRIGHT || "/opt/node-tools/node_modules/playwright-core");
const EXE = process.env.CHROME || "/tmp/cft/x/chrome-headless-shell-linux64/chrome-headless-shell";
const URL0 = process.env.URL || "http://127.0.0.1:8767/";
const fs = require("fs"), path = require("path"), os = require("os");
const F = require("./fixtures");
const DIR = path.join(__dirname, "look"), NEW = path.join(DIR, "new"), APPROVE = process.argv.includes("--approve"), WORDS = process.argv.includes("--words");
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const MONDAY = new Date("2026-12-14T10:00:00"), TUESDAY = new Date("2026-12-15T10:00:00"), FRIDAY = new Date("2026-12-18T10:00:00");
const words = fs.existsSync(path.join(DIR, "words.json")) ? JSON.parse(fs.readFileSync(path.join(DIR, "words.json"), "utf8")) : {};
const seen = {}, failed = []; let now;

(async () => {
  fs.mkdirSync(NEW, { recursive: true });
  for (const f of fs.readdirSync(NEW)) fs.unlinkSync(path.join(NEW, f));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "look-"));
  const courseZip = path.join(tmp, "A Course of Days.verger.zip"), planZip = path.join(tmp, "A Reading Plan.verger.zip");
  fs.writeFileSync(courseZip, F.courseZip()); fs.writeFileSync(planZip, F.planZip());

  const browser = await chromium.launch({ executablePath: EXE, args: ["--autoplay-policy=no-user-gesture-required"] });
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: UA, reducedMotion: "reduce", colorScheme: "light" });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  await page.clock.setFixedTime(MONDAY);
  now = () => page.evaluate(() => location.hash + " " + document.querySelector("#app").innerText.replace(/\s+/g, " ").slice(0, 300)).catch(() => "");

  const settle = async () => {
    await page.evaluate(() => { document.querySelector("#toast").classList.remove("show"); document.querySelector("#toast").textContent = ""; });
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
  };
  const shot = async (name) => {
    await settle();
    const png = await page.screenshot();
    const text = await page.evaluate(() => [document.querySelector("#app"), document.querySelector("#player"), document.querySelector("#tabs")]
      .filter((e) => e && !e.classList.contains("hidden")).map((e) => e.innerText.replace(/\s+\n/g, "\n").trim()).join("\n---\n"));
    seen[name] = text;
    const file = path.join(DIR, name + ".png");
    if (APPROVE) { fs.writeFileSync(file, png); return; }
    if (WORDS) { if (words[name] !== text) failed.push(`${name} (words: ${JSON.stringify(words[name])} now ${JSON.stringify(text)})`); return; }
    const same = fs.existsSync(file) && fs.readFileSync(file).equals(png);
    if (!same) { fs.writeFileSync(path.join(NEW, name + ".png"), png); failed.push(name + (words[name] !== undefined && words[name] !== text ? ` (words changed: ${JSON.stringify(words[name]).slice(0, 80)}… now ${JSON.stringify(text).slice(0, 80)}…)` : fs.existsSync(file) ? " (pixels changed)" : " (no approved photo yet)")); }
  };
  const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(80); };
  // A cartridge with a cover, or one among many, first opens on the page that says what it is; one press goes on to it.
  const onward = async () => { await page.waitForTimeout(300); const b = page.locator("#app .edition a.btn"); if (await b.count()) await b.click(); };
  const load = async (zip) => {
    await page.evaluate(() => { document.querySelector("#toast").textContent = ""; });
    await page.setInputFiles("#pickDisc", zip);
    const first = await page.waitForFunction(() => document.querySelector("#app .edition a.btn") ? "page" : /loaded|updated/.test(document.querySelector("#toast").textContent) ? "today" : "").then((h) => h.jsonValue());
    if (first === "page") await page.click("#app .edition a.btn");
    await page.waitForFunction(() => !document.querySelector("#app .edition")); await page.waitForTimeout(150);
  };
  const tab = (label) => page.click(`nav.tabs a:has-text("${label}")`);
  const finish = async () => {
    await page.waitForFunction(() => !document.querySelector("#audio").paused && document.querySelector("#audio").duration > 0);
    await page.evaluate(() => { const a = document.querySelector("#audio"); a.currentTime = a.duration - 0.3; });
    await page.waitForFunction(() => document.querySelector("#player").classList.contains("hidden"), null, { timeout: 15000 });
  };
  const holdPlayer = async () => { // stop the recording at its start, so the ring and time left are the same every run
    await page.waitForFunction(() => !document.querySelector("#audio").paused && document.querySelector("#audio").duration > 0);
    await page.evaluate(() => { const a = document.querySelector("#audio"); a.pause(); a.currentTime = 0; a.dispatchEvent(new Event("timeupdate")); });
  };

  // ---------- first open ----------
  await page.goto(URL0); await page.waitForSelector(".wordmark");
  await page.click('[data-act="noinstall"]');
  await shot("01-welcome");

  // ---------- a daily course ----------
  await load(courseZip);
  await shot("02-course-today");
  await tab("Days"); await page.waitForSelector(".stages"); await shot("03-course-days");
  await go("#/step/1"); await shot("04-course-day1-not-yet");
  await go("#/"); await page.click('[data-act="play"]'); await holdPlayer(); await shot("05-course-player");
  await page.evaluate(() => document.querySelector("#audio").play()); await finish(); await page.waitForSelector("h1.big");
  await shot("06-course-done-today");
  await tab("Library"); await shot("07-course-library");
  await go("#/lib/words"); await shot("08-course-page");
  await page.click('[data-act="cue"]'); await shot("09-course-page-first-letters");
  // A listener reaches each page from the Library (a back line names the screen it goes to, so going page to page by
  // address would name the page before).
  await go("#/lib"); await go("#/lib/week"); await shot("10-course-weekday");
  await go("#/lib"); await go("#/lib/how"); await shot("11-course-facts");

  await page.clock.setFixedTime(TUESDAY); await go("#/"); await page.reload(); await page.waitForSelector("h1.big");
  await shot("12-course-day1-today");
  await go("#/p/1/read"); await shot("13-course-reading");
  for (let k = 0; k < 3; k++) await page.click('[data-act="gnext"]');
  await shot("14-course-reading-rest");
  await go("#/"); await page.click('[data-act="play"]'); await finish(); await page.waitForSelector(".qs");
  await shot("15-course-afterwards");
  await page.click('[data-act="done"], a.btn.quiet'); await page.waitForSelector("h1.big");
  await shot("16-course-carry");
  await tab("Days"); await page.waitForSelector(".stages"); await shot("17-course-days-later");
  await page.emulateMedia({ colorScheme: "dark" }); await go("#/"); await shot("18-course-carry-dark");
  await go("#/p/1/read"); await shot("19-course-reading-dark");
  await page.emulateMedia({ colorScheme: "light" });
  // back after days away: one warm line, the lock unchanged; then back to Tuesday for the rest
  await page.clock.setFixedTime(FRIDAY); await go("#/"); await page.reload(); await page.waitForSelector("h1.big");
  await shot("35-course-welcome-back");
  await page.clock.setFixedTime(TUESDAY); await page.reload(); await page.waitForSelector("h1.big");

  // ---------- a reading plan with a shelf ----------
  await load(planZip);
  await go("#/"); await shot("20-plan-today");
  await page.click('[data-act="play"]'); await holdPlayer(); await shot("21-plan-player");
  await page.evaluate(() => document.querySelector("#audio").play()); await finish();
  await page.waitForSelector(".stepname"); await shot("22-plan-afterwards");
  await go("#/"); await shot("23-plan-done-today");
  await tab("Books"); await shot("24-plan-books");
  await page.click('[data-act="allitems"]'); await page.waitForTimeout(80); await shot("36-plan-books-all");
  await go("#/c/b-2"); await shot("25-plan-book");
  await page.click('button.btn[data-act="book"]'); await holdPlayer(); await page.click('[data-act="close"]');
  await tab("Books"); await shot("37-plan-books-started");
  await tab("Days"); await page.waitForSelector(".stages"); await shot("26-plan-days");
  await tab("Cartridges"); await shot("27-cartridges");
  await go("#/remind"); await shot("38-remind");

  // ---------- many cartridges, on shelves (verger.json "shelf") ----------
  const more = [["fixture-course-2", "Another Course", "Faith", F.course], ["fixture-workout", "A Week of Lifting", "Training", F.workout],
    ["fixture-done", "A Finished Week", "Training", F.workout]];
  for (const [id, title, shelf, m] of more) {
    const z = path.join(tmp, title + ".verger.zip"); fs.writeFileSync(z, F.shelved(m, id, title, shelf));
    await load(z); // wait for this cartridge to be the one in use, not just any Today
    await page.waitForFunction((t) => (document.querySelector(".switch")?.textContent || "").includes(t), title);
  }
  await page.evaluate(() => { const k = "verger.v1", st = JSON.parse(localStorage.getItem(k)); st.prog["fixture-done"] = { done: { "w-01": "2026-12-01", "w-02": "2026-12-03" }, pos: {} }; st.current = "fixture-plan"; localStorage.setItem(k, JSON.stringify(st)); });
  await page.reload(); await page.waitForSelector("h1.big");
  await go("#/shelf"); await page.waitForSelector('[data-act="finished"]'); await shot("28-cartridges-shelves");
  await page.click('[data-act="finished"]'); await page.waitForTimeout(80); await shot("29-cartridges-finished");

  // ---------- Also today: another begun cartridge with a step open today shows one quiet line under Today ----------
  await page.evaluate(() => { const k = "verger.v1", st = JSON.parse(localStorage.getItem(k)); st.prog["fixture-workout"] = { done: { "w-01": "2026-12-01" }, pos: {} }; localStorage.setItem(k, JSON.stringify(st)); });
  await page.reload(); await go("#/"); await page.waitForSelector(".also"); await shot("30-today-also");
  await page.click('.also [data-act="use"]'); await onward(); await page.waitForFunction(() => /A Week of Lifting/.test(document.querySelector(".switch")?.textContent || "")); await shot("31-today-also-opened");

  // ---------- A workout mid-set: a set, a rest, and a rest with the whole workout open, scrolled to its end ----------
  await page.evaluate(() => { const k = "verger.v1", st = JSON.parse(localStorage.getItem(k)); st.prog["fixture-workout"] = { done: {}, pos: {} }; localStorage.setItem(k, JSON.stringify(st)); });
  await page.reload(); await go("#/"); await page.waitForSelector('a.pill:has-text("Start")'); await page.click('a.pill:has-text("Start")');
  await page.waitForSelector(".wname"); await shot("32-workout-set");
  await page.click('[data-act="wnext"]'); await page.waitForSelector(".wring"); await shot("33-workout-rest");
  await page.click(".wall summary"); await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await shot("34-workout-rest-list-open");

  // ---------- a shelf behind two doors (collection "doors"): sections folded, a chapter in two parts counted once ----------
  const doorsZip = path.join(tmp, "A Shelf With Doors.verger.zip"); fs.writeFileSync(doorsZip, F.dooredZip());
  await load(doorsZip);
  await page.waitForFunction(() => (document.querySelector(".switch")?.textContent || "").includes("A Shelf With Doors"));
  await tab("Books"); await page.waitForSelector(".doors"); await shot("39-shelf-doors");
  await page.click('.grp[data-k="0"]'); await page.waitForSelector(".grpitems"); await shot("40-shelf-doors-open");
  await page.click('.doors [data-id="books"]'); await page.waitForTimeout(80); await page.click('.grp[data-k="3"]'); await page.waitForSelector(".grpitems"); await shot("41-shelf-every-book");

  // ---------- a shelf alone (no steps): it opens on its shelf, items show their dates, Cartridges says where it carries on ----------
  const homeZip = path.join(tmp, "Home Life.verger.zip"); fs.writeFileSync(homeZip, F.shelfAloneZip());
  await load(homeZip);
  await page.waitForFunction(() => (document.querySelector(".switch")?.textContent || "").includes("Home Life"));
  await shot("42-shelf-alone");
  await page.click('[data-act="allitems"]'); await page.waitForTimeout(80); await shot("43-shelf-alone-all");
  await go("#/c/i-h-0002"); await shot("44-shelf-alone-item");
  await page.click('button.btn[data-act="book"]'); await holdPlayer(); await page.click('[data-act="close"]');
  await tab("Recordings"); await shot("45-shelf-alone-started");
  await tab("Cartridges"); await shot("46-cartridges-with-shelf-alone");

  await browser.close();
  if (errors.length) failed.push("page errors: " + errors.join(" | "));
  if (APPROVE) { fs.writeFileSync(path.join(DIR, "words.json"), JSON.stringify(seen, null, 1) + "\n"); console.log(`Approved ${Object.keys(seen).length} screens.`); return; }
  for (const n of Object.keys(words)) if (!(n in seen)) failed.push(n + " (screen no longer reached)");
  for (const n of Object.keys(seen)) console.log((failed.some((f) => f.startsWith(n)) ? "FAIL " : "PASS ") + n);
  if (failed.length) { console.log("\nChanged:\n- " + failed.join("\n- ") + `\nNew photos are in ${path.relative(process.cwd(), NEW)}/. Look at them; if every change is wanted, run with --approve.`); process.exitCode = 1; }
  else console.log(`\nAll ${Object.keys(seen).length} screens look exactly as approved.`);
})().catch(async (e) => { console.error("FAIL", e.message, String(e.stack).split("\n")[2], "\nOn screen: " + (now ? await now() : "")); process.exit(1); });
