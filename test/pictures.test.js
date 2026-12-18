// Pictures: a cartridge that carries them shows its picture inside the player's ring, at the top of a shelf item's
// page and on the lock screen; one that carries none looks just as it did (the look lock keeps that). Each picture
// follows what is playing: an item's own, then its track's, then the step's or its group's, then the cover.
//   python3 -m http.server 8767 --bind 127.0.0.1      (from the repo root)
//   node test/pictures.test.js            (SHOTS=dir also saves a photo of each screen with a picture)
// Needs playwright-core and a Chrome build (PLAYWRIGHT and CHROME point at them), like the look lock.
const { chromium } = require(process.env.PLAYWRIGHT || "/opt/node-tools/node_modules/playwright-core");
const EXE = process.env.CHROME || "/tmp/cft/x/chrome-headless-shell-linux64/chrome-headless-shell";
const URL0 = process.env.URL || "http://127.0.0.1:8767/";
const F = require("./fixtures.js"), fs = require("fs"), path = require("path"), os = require("os");
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const TUESDAY = new Date("2026-12-15T10:00:00"), SHOTS = process.env.SHOTS;
let fails = 0, n = 0;
const ok = (c, name, got) => { n++; if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"} ${name}${got !== undefined ? ": " + got : ""}`); };

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pic-"));
  const pics = path.join(tmp, "A Plan With Pictures.verger.zip"), plain = path.join(tmp, "A Reading Plan.verger.zip");
  fs.writeFileSync(pics, process.env.PICTURED ? fs.readFileSync(process.env.PICTURED) : F.picturedZip()); fs.writeFileSync(plain, F.planZip());
  const browser = await chromium.launch({ executablePath: EXE, args: ["--autoplay-policy=no-user-gesture-required"] });
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, isMobile: true, hasTouch: true, userAgent: UA, reducedMotion: "reduce", colorScheme: "light" });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  await page.clock.setFixedTime(TUESDAY);
  const wait = (ms = 150) => page.waitForTimeout(ms);
  const go = async (h) => { await page.evaluate((x) => { location.hash = x; }, h); await wait(); };
  const shot = async (name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await wait(400); await page.screenshot({ path: path.join(SHOTS, name + ".png") }); };
  const playing = async () => { await page.waitForFunction(() => !document.querySelector("#audio").paused && document.querySelector("#audio").duration > 0);
    await page.evaluate(() => { const a = document.querySelector("#audio"); a.pause(); a.currentTime = 0; a.dispatchEvent(new Event("timeupdate")); }); };
  const medal = () => page.waitForFunction(() => { const i = document.querySelector("#player .ring .medal"); return i && i.classList.contains("on") && i.naturalWidth > 0; }, null, { timeout: 5000 }).then(() => true, () => false);
  const medalSrc = () => page.evaluate(() => (document.querySelector("#player .ring .medal") || {}).dataset?.src || "");
  const art = () => page.evaluate(() => { const m = navigator.mediaSession && navigator.mediaSession.metadata; return m && m.artwork && m.artwork[0] ? m.artwork[0].src.slice(0, 15) : ""; });

  await page.goto(URL0); await page.waitForSelector(".wordmark"); await page.click('[data-act="noinstall"]');
  await page.setInputFiles("#pickDisc", plain); await page.waitForSelector("h1.big");

  // ---------- with none, nothing changes ----------
  await go("#/"); await page.click('[data-act="play"]'); await playing();
  ok(!(await page.$("#player .ring .medal")) && !(await page.$("#player .ring.art")), "a cartridge with no pictures keeps the plain ring");
  ok((await page.evaluate(() => navigator.mediaSession.metadata.artwork[0].src)).endsWith("icon-512.png"), "and the lock screen shows Verger's icon");
  await page.click('[data-act="close"]'); await go("#/c/b-1");
  ok(!(await page.$("figure.plate")), "and a book's page has no picture");

  // Import another cartridge before the previous confirmation expires.
  await page.setInputFiles("#pickDisc", plain);
  await page.waitForFunction(() => document.querySelector("#toast").classList.contains("show"));
  // ---------- with pictures ----------
  await page.setInputFiles("#pickDisc", pics); await page.waitForSelector(".edition .btn");
  ok(!(await page.textContent("#toast")), "opening a new illustrated title clears the previous cartridge confirmation");
  await page.click(".edition .btn"); await page.waitForSelector("h1.big"); await go("#/");
  await page.click('[data-act="play"]'); await playing();
  ok(await medal(), "the day's player shows a picture inside the ring");
  ok((await medalSrc()) === "pictures/book-one-square.jpg", "Day 1 reads Book One, so it is Book One's picture, cut square", await medalSrc());
  await page.waitForFunction(() => /^data:image/.test(navigator.mediaSession.metadata.artwork[0].src), null, { timeout: 5000 }).catch(() => {});
  ok((await art()).startsWith("data:image"), "the lock screen shows the picture", await art());
  ok(await page.$eval("#player .ring", (r) => getComputedStyle(r.querySelector("svg .bar")).display !== "none"), "the ring still shows how far along it is");
  await shot("after-day-player");
  // While it plays, the play button fades so the picture shows; a tap pauses immediately.
  ok(!(await page.$("#player .ring.calm")), "paused, the play button shows");
  await page.evaluate(() => { const a = document.querySelector("#audio"); a.loop = true; a.play(); });
  await page.waitForFunction(() => document.querySelector("#player .ring.calm"), null, { timeout: 6000 }).catch(() => {});
  ok(!!(await page.$("#player .ring.calm")) && await page.$eval("#player .ring .pp", (b) => getComputedStyle(b).opacity === "0"), "a few seconds into playing, the play button fades away");
  await shot("after-day-player-calm");
  await page.tap("#player .ring .pp"); await wait(200);
  ok(await page.$eval("#audio", (a) => a.paused) && !(await page.$("#player .ring.calm")), "a single tap pauses, and paused it stays shown");
  await page.evaluate(() => { document.querySelector("#audio").loop = false; });
  await page.click('[data-act="close"]');

  await go("#/c/b-1"); await page.waitForSelector("figure.plate img");
  await page.waitForFunction(() => document.querySelector("figure.plate img").naturalWidth > 0, null, { timeout: 5000 }).catch(() => {});
  ok(await page.$eval("figure.plate img", (i) => i.naturalWidth > 0), "Book One's page shows its picture at the top");
  const cap = await page.$eval("figure.plate figcaption", (c) => c.textContent);
  ok(cap === "The Garden · A. Engraver, 1866", "with its title, artist and year beneath", cap);
  ok(await page.$eval("figure.plate img", (i) => i.alt) === "The Garden", "and words for a screen reader");
  await shot("after-book-page");
  await page.click('button.btn[data-act="book"]'); await playing();
  ok(await medal() && (await medalSrc()) === "pictures/book-one-square.jpg", "playing the book shows its picture in the ring");
  await shot("after-book-player");
  await page.click('[data-act="close"]');

  await go("#/c/b-2"); await wait();
  ok(!(await page.$("figure.plate")), "Book Two has no picture of its own, so its page has none");
  await page.click('button.btn[data-act="book"]'); await playing();
  ok(await medal() && (await medalSrc()) === "pictures/cartridge-square.jpg", "and its player shows the cartridge's cover", await medalSrc());
  await page.click('[data-act="close"]');

  ok(!errors.length, "no errors on the page", errors.join(" | "));
  await browser.close();
  console.log(`${fails ? "FAIL" : "PASS"} pictures: ${n - fails}/${n}`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL", e); process.exit(1); });
