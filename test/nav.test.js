// Getting around: every back line names the screen it goes to and goes there, the phone's own Back agrees with it,
// coming back puts you where you were (how far down, which stage, which move), the tabs say where you came from,
// and the few other ways out (removing the cartridge in use, a place file waiting, the workout bell) leave no one lost.
//   python3 -m http.server 8767 --bind 127.0.0.1      (from the repo root)
//   node test/nav.test.js
// Needs playwright-core and a Chrome build (PLAYWRIGHT and CHROME point at them), like the look lock.
const { chromium } = require(process.env.PLAYWRIGHT || "/opt/node-tools/node_modules/playwright-core");
const EXE = process.env.CHROME || "/tmp/cft/x/chrome-headless-shell-linux64/chrome-headless-shell";
const URL0 = process.env.URL || "http://127.0.0.1:8767/";
const F = require("./fixtures.js"), fs = require("fs"), path = require("path"), os = require("os");
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const TUESDAY = new Date("2026-12-15T10:00:00");
let fails = 0, n = 0;
const ok = (c, name, got) => { n++; if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"} ${name}${got !== undefined ? ": " + got : ""}`); };

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nav-"));
  const z = (name, buf) => { const f = path.join(tmp, name + ".verger.zip"); fs.writeFileSync(f, buf); return f; };
  const course = z("A Course of Days", F.courseZip()), plan = z("A Reading Plan", F.planZip()), work = z("A Week of Lifting", F.workoutZip());
  const browser = await chromium.launch({ executablePath: EXE, args: ["--autoplay-policy=no-user-gesture-required"] });
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, isMobile: true, hasTouch: true, userAgent: UA, reducedMotion: "reduce" });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  await page.clock.setFixedTime(TUESDAY);
  const wait = () => page.waitForTimeout(120);
  const hash = () => page.evaluate(() => location.hash || "#/");
  const backText = () => page.evaluate(() => (document.querySelector("#app a.back") || {}).textContent || "");
  const lit = () => page.evaluate(() => (document.querySelector("nav.tabs a.on span") || {}).textContent || "none");
  const go = async (h) => { await page.evaluate((x) => { location.hash = x; }, h); await wait(); };
  const back = async () => { await page.click("#app a.back"); await wait(); };
  const phoneBack = async () => { await page.goBack(); await wait(); };
  const state = (fn, arg) => page.evaluate(([f, a]) => { const k = "verger.v1", st = JSON.parse(localStorage.getItem(k)); new Function("st", "a", f)(st, a); localStorage.setItem(k, JSON.stringify(st)); }, [fn, arg]);
  const reload = async (h) => { await page.goto(URL0 + (h || "#/")); await page.reload(); await wait(); };

  await page.goto(URL0); await page.waitForSelector(".wordmark"); await page.click('[data-act="noinstall"]');
  // three cartridges, the course last (in use); used most recently: course, then the workout, then the plan
  for (const f of [plan, work, course]) { await page.setInputFiles("#pickDisc", f); await page.waitForSelector("h1.big"); await wait(); }
  await state(`st.prog["fixture-course"] = { done: { "c-00": "2026-12-14" }, pos: {} };`);
  await reload("#/");

  // ---------- a page opened from Today goes back to Today, and says so ----------
  await page.click('#app a:has-text("Words to keep")'); await wait();
  ok((await hash()) === "#/lib/words", "Today's link opens the page", await hash());
  ok(/Today/.test(await backText()), "its back line says Today", await backText());
  ok((await lit()) === "Today", "and the Today tab stays lit", await lit());
  await back(); ok((await hash()) === "#/", "back goes to Today", await hash());

  // ---------- opened fresh (a saved link, a restart), a screen goes up to where it belongs ----------
  // (a reload keeps the way you came, as the phone keeps its Back; a new tab starts with none)
  await page.reload(); await wait();
  await page.click('#app a:has-text("Words to keep")'); await wait(); await page.reload(); await wait();
  ok(/Today/.test(await backText()), "after a reload the page still says Today", await backText());
  const p2 = await ctx.newPage(); await p2.goto(URL0 + "#/lib/words"); await p2.waitForSelector("#app a.back");
  const bt2 = await p2.evaluate(() => document.querySelector("#app a.back").textContent);
  ok(/Library/.test(bt2), "a page opened fresh says Library", bt2);
  await p2.click("#app a.back"); await p2.waitForTimeout(120);
  ok((await p2.evaluate(() => location.hash)) === "#/lib", "and goes to the Library", await p2.evaluate(() => location.hash));
  await p2.goBack(); await p2.waitForTimeout(120);
  const bt3 = await p2.evaluate(() => (document.querySelector("#app a.back") || {}).textContent);
  ok((await p2.evaluate(() => location.hash)) === "#/lib/words" && /Library/.test(bt3), "phone Back returns to the page, still saying Library", bt3);
  await p2.close();

  // ---------- Days -> a day -> its page -> back, back: each line names the screen it lands on ----------
  await reload("#/steps"); await page.waitForSelector(".stages");
  await go("#/step/1");
  ok(/Days/.test(await backText()), "a day reached from Days says Days", await backText());
  ok((await lit()) === "Days", "and lights Days", await lit());
  await page.click('#app a:has-text("Words to keep")'); await wait();
  ok(/Day 1/.test(await backText()), "its page says Day 1", await backText());
  ok((await lit()) === "Days", "and still lights Days", await lit());
  await back(); ok((await hash()) === "#/step/1" && /Days/.test(await backText()), "back lands on Day 1, which says Days", await hash());
  await back(); ok((await hash()) === "#/steps", "and back again lands on Days", await hash());

  // ---------- coming back to Days keeps the stage you were looking at ----------
  await page.evaluate(() => { const b = document.querySelector(".stages"); b.scrollLeft = b.clientWidth; b.dispatchEvent(new Event("scroll")); }); await wait();
  const stageOn = () => page.evaluate(() => [...document.querySelectorAll(".ov button")].findIndex((b) => b.classList.contains("on")));
  ok((await stageOn()) === 1, "the second stage is showing", await stageOn());
  await go("#/step/3"); await back();
  ok((await hash()) === "#/steps" && (await stageOn()) === 1, "back from Day 3 shows the second stage again", await stageOn());

  // ---------- a day reached from Today says Today, not Days ----------
  await go("#/"); await go("#/step/1");
  ok(/Today/.test(await backText()), "a day reached from Today says Today", await backText());
  await back(); ok((await hash()) === "#/", "and goes back to Today", await hash());

  // ---------- a guided reading keeps its move when you step away and come back ----------
  await go("#/p/1/read");
  ok(/Day 1/.test(await backText()) && (await lit()) === "Today", "Today's reading says Day 1 and lights Today", (await backText()) + " / " + (await lit()));
  for (let k = 0; k < 2; k++) await page.click('[data-act="gnext"]');
  const moveText = () => page.evaluate(() => document.querySelector("#app").innerText);
  const before = await moveText();
  await page.click('#app a:has-text("Words to keep")').catch(() => {}); if ((await hash()) === "#/p/1/read") await go("#/lib/how");
  await phoneBack();
  ok((await hash()) === "#/p/1/read" && (await moveText()) === before, "back to the reading lands on the same move");
  await go("#/steps"); await go("#/step/1"); await go("#/p/1/read");
  ok((await lit()) === "Days", "the same reading opened from Days lights Days", await lit());
  ok(/Day 1/.test(await backText()), "and says Day 1", await backText());

  // ---------- a long list: back puts you where you were on it ----------
  await go("#/shelf"); await page.click('.row:has-text("A Reading Plan") [data-act="use"], [data-act="use"][data-id="fixture-plan"]').catch(() => {}); await wait();
  if (!/Reading Plan/.test(await page.evaluate(() => document.body.innerText))) { await state(`st.current = "fixture-plan";`); await reload("#/"); }
  await go("#/c"); await page.click('[data-act="allitems"]').catch(() => {}); await wait();
  await page.evaluate(() => { document.body.style.paddingBottom = "1500px"; window.scrollTo(0, 400); }); await wait();
  await go("#/c/b-2");
  ok(/Books/.test(await backText()), "a book says Books", await backText());
  await back();
  const y1 = await page.evaluate(() => scrollY);
  ok((await hash()) === "#/c" && y1 === 400, "back lands on Books where you were on the list", `${await hash()} at ${y1}`);
  await go("#/c/b-1"); await go("#/c"); 
  ok((await page.evaluate(() => scrollY)) === 0, "Books opened again from its tab starts at the top", await page.evaluate(() => scrollY));
  await page.evaluate(() => { document.body.style.paddingBottom = ""; });

  // ---------- removing the cartridge in use puts in the one you used last, and says so ----------
  await state(`st.current = "fixture-course"; st.used = { "fixture-course": 3, "fixture-workout": 2, "fixture-plan": 1 };`);
  await reload("#/shelf");
  await page.click('[data-act="edit"]'); await wait();
  await page.click('[data-act="remove"][data-id="fixture-course"]'); await page.click('[data-act="remove"][data-id="fixture-course"]'); await wait();
  const cur = await page.evaluate(() => JSON.parse(localStorage.getItem("verger.v1")).current);
  ok(cur === "fixture-workout", "the one used last is now in use", cur);
  const toast = await page.evaluate(() => document.querySelector("#toast").textContent);
  ok(/A Course of Days is off this phone/.test(toast), "a line says what happened", toast);

  // ---------- a place file waiting for its cartridge shows on Cartridges ----------
  await state(`st.pending = { "fixture-course": { disc: "fixture-course", title: "A Course of Days" } };`);
  await reload("#/shelf");
  ok(/Your place in A Course of Days is here/.test(await page.evaluate(() => document.querySelector("#app").innerText)), "Cartridges says a place is waiting");
  await state(`delete st.pending;`);

  // ---------- the workout bell: rings on a timed move you arrive at, and comes back mid-rest ----------
  await state(`st.current = "fixture-workout"; st.prog["fixture-workout"] = { done: {}, pos: {}, w: { key: "w-01/lift", day: "2026-12-15", k: 1, until: 0 } };`);
  await reload("#/"); await page.click('#app a.pill[href="#/p/0/lift"]'); await page.waitForSelector(".wring");
  const bell = () => page.evaluate(() => { const a = document.querySelector("#audio"); return a.src.startsWith("blob:") && !a.paused; });
  ok(await bell(), "arriving at a rest rings the bell");
  await go("#/"); ok(!(await bell()), "leaving the workout stops it");
  await phoneBack(); await page.waitForSelector(".wring");
  ok(await bell(), "coming back mid-rest rings it again");
  ok(/Today/.test(await backText()) || /Day 1/.test(await backText()), "the workout's back line names where it goes", await backText());

  ok(!errors.length, "no page errors", errors.join(" | "));
  await browser.close();
  console.log(`\n${n - fails} of ${n} passed`); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
