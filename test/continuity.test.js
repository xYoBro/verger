// Chrome with real origin-private file handles. Substitute only the OS chooser
// and site storage estimate. No user files, permission requests or accounts.
const { chromium } = require("playwright-core"),
  F = require("./fixtures"),
  assert = require("node:assert/strict"),
  path = require("node:path");
const out = path.resolve(process.argv[2]),
  url = "http://127.0.0.1:" + (Number(process.env.PORT)||8787) + "/verger/";
function fixture(title, change) {
  const m = structuredClone(F.pictured);
  m.title = title;
  m.steps[0].title = title;
  if (change === "order") m.steps.reverse();
  const files = { "verger.json": JSON.stringify(m) };
  for (const t of m.tracks) files[t.src] = F.wav(t.seconds);
  if (change === "audio") files[m.tracks[0].src][999] ^= 1;
  for (const p of m.pictures) {
    files[p.src] = F.png(120, 120, title.length);
    files[p.square] = F.png(60, 60);
  }
  return F.zip(files).toString("base64");
}
(async () => {
  const ctx = await chromium.launchPersistentContext("", {
    executablePath: process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    args: ["--mute-audio"],
  });
  const p = ctx.pages()[0],
    errors = [];
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => errors.push(e.message));
  try {
    await ctx.route("**/*", (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      navigator.storage.estimate = async () => ({ quota: 12345, usage: 1 });
      window.showOpenFilePicker = async () => {
        if (!window.next) throw Error("Unexpected picker");
        return [window.next];
      };
    });
    const state = () => p.evaluate(() => JSON.parse(localStorage["verger.v1"]));
    const put = async (name, b) =>
      p.evaluate(
        async ([name, b]) => {
          const h = await (await navigator.storage.getDirectory()).getFileHandle(name, { create: true });
          const w = await h.createWritable();
          await w.write(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)));
          await w.close();
          window.next = h;
        },
        [name, b],
      );
    const open = async (name, title, change) => {
      await put(name, fixture(title, change));
      if (!(await p.locator("[data-act=disc]").count())) await p.goto(url + "#/shelf");
      await p.click("[data-act=disc]");
      await p.waitForFunction(
        (title) =>
          JSON.parse(localStorage["verger.v1"] || "{}").filePlace?.title === title &&
          document.querySelector("#busy").classList.contains("hidden"),
        title,
      );
      const s = await state();
      assert(s.filePlace.linked);
      return s.current;
    };
    await p.goto(url);
    const id = await open("first.zip", "Original");
    await p.goto(url + "#/step/0");
    await p.click("[data-act=play]");
    await p.waitForFunction(() => !document.querySelector("audio").paused);
    await p.evaluate(() => (document.querySelector("audio").currentTime = 4));
    await p.waitForFunction(() => document.querySelector("audio").currentTime >= 4);
    await p.keyboard.press("Escape");
    const pos = (await state()).prog[id].pos["d-001"];
    assert(pos >= 4);
    await p.reload();
    await p.waitForSelector("#app [data-act=play],#app a[href='#/step/0']");
    assert.equal((await state()).prog[id].pos["d-001"], pos);
    console.log("PASS handle survived reload, no picker, position", pos);
    await p.goto(url + "#/step/0");
    await p.click("[data-act=play]");
    await p.waitForFunction(() => !document.querySelector("audio").paused && document.querySelector("audio").readyState >= 2);
    const resumed = await p.evaluate(() => document.querySelector("audio").currentTime);
    assert(Math.abs(resumed - (pos - 3)) < 0.8, "resume near track end rewinds three seconds");
    await p.keyboard.press("Escape");
    console.log("PASS near-end resume", resumed);
    // Let pagehide persist the real playback session before seeding separate history.
    await p.reload();
    await p.waitForSelector("#app [data-act=play],#app a[href='#/step/0']");
    await p.evaluate(() => {
      const s = JSON.parse(localStorage["verger.v1"]),
        d = new Date(),
        today = [
          d.getFullYear(),
          String(d.getMonth() + 1).padStart(2, "0"),
          String(d.getDate()).padStart(2, "0"),
        ].join("-");
      Object.assign(s.prog[s.current], {
        done: { "d-001": today },
        pos: { "d-002": 8 },
        c: { at: { "b-1": { k: 1, t: 3 } }, heard: { "b-2": true }, last: "b-1" },
      });
      localStorage["verger.v1"] = JSON.stringify(s);
    });
    await p.reload();
    await p.waitForSelector("#app > *");
    await p.evaluate(() => (navigator.storage.estimate = async () => ({ quota: 1e9, usage: 0 })));
    const rev = await open("revised.zip", "Illustrated revision");
    assert.notEqual(rev, id);
    const s = await state();
    assert.deepEqual(s.prog[rev], s.prog[id]);
    await p
      .getByText(/tomorrow/i)
      .first()
      .waitFor();
    console.log("PASS text + artwork revision carried date, position and book history");
    const other = await open("take.zip", "Another recording", "audio");
    assert((await state()).prog[other].done["d-001"], "a day done stays done when its recording is replaced");
    assert.equal((await state()).prog[other].pos["d-002"],8);
    const reordered = await open("order.zip", "Changed order", "order");
    assert((await state()).prog[reordered].done["d-001"]);
    assert.equal((await state()).prog[reordered].pos["d-002"],8);
    assert.equal((await state()).prog[reordered].c.at["b-1"].t,3);
    console.log("PASS a replaced recording and a new order keep the day done, the untouched step and the book place");
    await p.evaluate(async () => {
      await (await navigator.storage.getDirectory()).removeEntry("order.zip");
    });
    await p.reload();
    await p.waitForSelector("[data-act=reconnect]");
    assert.equal(await p.locator("[data-act=reconnect]").count(), 4);
    const descriptions=await p.locator("[data-act=reconnect]").allInnerTexts();
    assert(descriptions.every(s=>s.includes("Last used")&&s.includes("Edition dated")));
    assert.equal(descriptions.filter(s=>s.includes("Last ZIP opened")).length,1);
    console.log("PASS four saved ZIPs show dates and one last-opened indicator");
    await p.screenshot({ path: path.join(out, "missing.png"), fullPage: true });
    await put("wrong.zip", fixture("Wrong"));
    await p.click('[data-act=reconnect][data-id="' + reordered + '"]');
    await p
      .getByText(/different edition/)
      .first()
      .waitFor();
    await p.click("#dismissImport");
    await put("renamed.zip", fixture("Changed order", "order"));
    await p.click('[data-act=reconnect][data-id="' + reordered + '"]');
    await p.waitForFunction(
      (id) =>
        JSON.parse(localStorage["verger.v1"]).current === id &&
        location.hash === "#/" &&
        document.querySelector("#busy").classList.contains("hidden"),
      reordered,
    );
    await p.goto(url + "#/shelf");
    await p.waitForSelector("[data-act=unmount]");
    await p.click("[data-act=edit]");
    await p.click('[data-act=unlink][data-id="' + id + '"]');
    await p.waitForFunction(() => JSON.parse(localStorage["verger.v1"]).files.length === 3);
    assert.equal((await state()).files.length, 3);
    assert.deepEqual((await state()).prog[id], s.prog[id]);
    await p.screenshot({ path: path.join(out, "shelf.png"), fullPage: true });
    console.log("PASS four shelf entries, missing file, mismatch, relink, forget link kept progress");
    await p.addInitScript(() => {
      FileSystemFileHandle.prototype.queryPermission = async () => "prompt";
      FileSystemFileHandle.prototype.requestPermission = () => {
        throw Error("Unexpected permission request");
      };
    });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.reload();
    await p.waitForSelector("[data-act=reconnect]");
    assert.equal(await p.locator("[data-act=unmount]").count(), 0);
    assert.equal(await p.locator("[data-act=reconnect]").count(), 3);
    await p.screenshot({ path: path.join(out, "permission.png"), fullPage: true });
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log("PASS permission unavailable kept shelf without prompting");
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log(errors, (await p.locator("body").innerText()).slice(0, 750));
    throw e;
  } finally {
    await ctx.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
