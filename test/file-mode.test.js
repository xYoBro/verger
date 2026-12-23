// Start a loopback server at the suite root. Only generated ZIPs in the supplied scratch directory are used.
const { chromium } = require("playwright-core"),
  F = require("./fixtures"),
  fs = require("fs"),
  path = require("path"),
  assert = require("node:assert/strict");
const out = path.resolve(process.argv[2]),
  origin = "http://127.0.0.1:" + (Number(process.env.PORT)||8787),
  auto = !process.env.READER && process.env.AUTO !== "0",
  reader = !!process.env.READER,
  url = origin + "/verger/" + (reader ? "?file" : "");
const save = (name, data) => {
  const f = path.join(out, name + ".zip");
  fs.writeFileSync(f, data);
  return f;
};
const installed = save("installed", F.picturedZip()),
  invalid = save("invalid", Buffer.from("incomplete"));
const m = structuredClone(F.pictured);
m.title = "A book from disk";
m.library = [
  {
    id: "garden",
    title: "The Garden",
    blocks: [
      { t: "image", src: "pages/picture.png", alt: "Garden gate" },
      { t: "file", src: "pages/words.txt", title: "Words" },
    ],
  },
];
const files = { "pages/picture.png": F.png(80, 80), "pages/words.txt": "From the local ZIP" };
for (const p of m.pictures) {
  files[p.src] = F.png(120, 120);
  files[p.square] = F.png(60, 60);
}
const wav = F.wav(23);
for (let i = 44; i < wav.length; i++) wav[i] = 128 + Math.round(20 * Math.sin(i * 0.2));
for (const [i, t] of m.tracks.entries()) {
  t.seconds = i === 0 ? 23 : 6;
  files[t.src] = i === 0 ? wav : F.wav(6);
}
const big = F.png(304, 380);
for (let i = 0; Object.keys(files).length < 1659; i++) {
  const src = "pages/art-" + i + ".png";
  files[src] = i < 480 ? big : F.png(6, 6);
  m.pictures.push({ id: "art" + i, src, title: "Art " + i, source: "Generated", licence: "Test fixture" });
}
for (let i = 0; i < 25; i++) {
  m.library.push({
    id: "gallery-" + i,
    title: "Picture page " + i,
    blocks: Array.from({ length: 20 }, (_, j) => ({
      t: "image",
      src: "pages/art-" + (20 * i + j) + ".png",
      alt: "Gallery",
    })),
  });
}
const archive = F.zip({ "verger.json": JSON.stringify(m), ...files }),
  large = save("large", archive);
const broken = Buffer.from(archive);
broken[broken.indexOf(files[m.tracks[1].src]) + 999] ^= 1;
const damaged = save("damaged", broken);
console.log("archive", archive.length, "entries", Object.keys(files).length);
async function stats(p) {
  return p.evaluate(async () => {
    const d = await new Promise((ok) => {
      const r = indexedDB.open("verger");
      r.onsuccess = () => ok(r.result);
    });
    const get = (s, method) =>
      new Promise((ok) => {
        const r = d.transaction(s).objectStore(s)[method]();
        r.onsuccess = () => ok(r.result);
      });
    const [keys, discs, blobs] = await Promise.all([
      get("media", "getAllKeys"),
      get("discs", "getAll"),
      get("media", "getAll"),
    ]);
    d.close();
    const data = JSON.parse(localStorage["verger.v1"] || "{}"),
      id = data.filePlace?.id;
    return {
      total: keys.length,
      temp: keys.filter((k) => k.startsWith("@")).length,
      titles: discs.map((x) => x.manifest.title),
      bytes: blobs.reduce((a, b) => a + b.size, 0),
      usage: (await navigator.storage.estimate()).usage,
      reads: window.reads,
      id,
      position: data.prog?.[id]?.pos?.["d-001"],
      current: data.current,
    };
  });
}
(async () => {
  const ctx = await chromium.launchPersistentContext("", {
    executablePath: process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    serviceWorkers: reader || auto ? "allow" : "block",
    args: ["--mute-audio"],
  });
  const p = ctx.pages()[0],
    errors = [];
  p.setDefaultTimeout(15000);
  try {
    p.on("pageerror", (e) => {
      console.error("PAGE ERROR", e.message);
      errors.push(e.message);
    });
    await ctx.route("**/*", (r) =>
      r
        .request()
        .url()
        .startsWith(origin + "/")
        ? r.continue()
        : r.abort(),
    );
    const cdp = await ctx.newCDPSession(p);
    await cdp.send("Storage.overrideQuotaForOrigin", { origin, quotaSize: 3500000 });
    await p.addInitScript(() => {
      window.reads = 0;
      window.showOpenFilePicker = undefined;
      window.writes = 0;
      const tx = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (stores, mode, ...args) {
        if (mode === "readwrite" && this.name !== "verger-file-links") window.writes++;
        return tx.call(this, stores, mode, ...args);
      };
      const read = Blob.prototype.arrayBuffer;
      Blob.prototype.arrayBuffer = function () {
        window.reads += this.size;
        return read.call(this);
      };
    });
    const choose = async (selector, file) => {
      const chooser = p.waitForEvent("filechooser");
      await p.locator(selector).first().click();
      await (await chooser).setFiles(file);
    };
    const see = async (text) => p.getByText(text, { exact: false }).first().waitFor();
    const visit = async (hash) => {
      await p.goto(url + "#/" + hash);
      await p.waitForFunction((hash) => location.hash === "#/" + hash, hash);
    };
    const play = async () => {
      await visit("step/0");
      await p.click("[data-act=play]");
      await p.waitForFunction(
        () => !document.querySelector("#audio").paused && document.querySelector("#audio").currentTime > 0.1,
      );
    };
    const shoot = (name) => p.screenshot({ path: path.join(out, name + ".png") });
    await p.goto(url);
    console.log(ctx.browser().version());
    await p.waitForSelector(reader ? "#app [data-act=disk]" : "[data-act=disc]");
    await shoot("start");
    if (reader) {
      assert.equal(await p.locator("#pickDisc,[data-act=disc]").count(), 0);
      await see("ZIP reader");
      await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    }
    if (auto) {
      const compressed = path.join(out, "compressed.zip");
      require("node:child_process").execFileSync(
        "python3",
        [path.join(__dirname, "large-zip.py"), large, compressed],
        { stdio: "inherit" },
      );
      await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      await choose("[data-act=disc]", compressed);
      await see("A book from disk");
      await play();
      await p.keyboard.press("Escape");
      assert.equal(await p.evaluate(() => window.writes), 0);
      console.log("PASS automatic by expanded size, no media database writes", await stats(p));
      await visit("shelf");
      await p.click("[data-act=unmount]");
      await see("Select the same ZIP to resume");
      await p.click("[data-act=edit]");
      await p.click("[data-act=unlink]");
      await p.evaluate(() => (navigator.storage.estimate = async () => ({ quota: 1e9, usage: 0 })));
      await choose("[data-act=disc]", large);
      await p.waitForFunction(
        () => ["#/title", "#/"].includes(location.hash) && document.querySelector("#filePrompt").hidden,
      );
      await play();
      const state = await stats(p);
      assert.equal(state.temp, 0);
      assert.equal(state.bytes, 0);
      assert((await p.evaluate(() => window.writes)) > 0);
      assert(!(await p.isVisible("#importProblem")));
      console.log("PASS small ZIP automatic quota recovery", state);
      assert.deepEqual(errors, []);
      return;
    }
    if (process.argv[3]) {
      await p.setViewportSize({ width: 390, height: 844 });
      await choose(reader?"#app [data-act=disk]":"[data-act=disc]", path.resolve(process.argv[3]));
      await see("The Illustrated Journey");
      await p.waitForFunction(() => [...document.images].some((i) => i.naturalWidth > 0));
      await shoot("native-art");
      await play();
      await shoot("native-playing");
      const a = await stats(p);
      console.log("native", a);
      assert.equal(a.total, 0);
      assert.equal(a.bytes, 0);
      await p.keyboard.press("Escape");
      await visit("shelf");
      await p.click("[data-act=unmount]");
      await see("Select the same ZIP to resume");
      assert.deepEqual(errors, []);
      console.log("PASS native illustrated ZIP from empty welcome, playback, close");
      return;
    }
    const prior = await stats(p);
    if (reader) {
      await choose("#app [data-act=disk]", large);
    } else {
      await choose("[data-act=disc]", installed);
      await see("A Plan With Pictures");
      await visit("shelf");
      Object.assign(prior, await stats(p));
      console.log("prior", prior);
      await p.click("[data-act=edit]");
      await choose("[data-act=offline]", large);
      await see("QuotaExceededError");
      await shoot("quota");
      const failed = await stats(p);
      console.log("failed", failed);
      assert.equal(failed.temp, 0);
      assert.equal(failed.total, prior.total);
      await p.evaluate(() => (window.reads = 0));
      const writes = await p.evaluate(() => window.writes);
      await p.click("#openDirect");
      await see("A book from disk");
      assert.equal(await p.evaluate(() => window.writes), writes);
      console.log("PASS quota to file with no picker or media writes");
    }
    await see("A book from disk");
    await p.waitForFunction(() => [...document.images].some((i) => i.naturalWidth > 0));
    await shoot("cover");
    const loaded = await stats(p);
    console.log("file mode", loaded);
    assert.equal(loaded.bytes, prior.bytes);
    assert(loaded.reads < archive.length / 10);
    for (let i = 0; i < 25; i++) {
      await visit("lib/gallery-" + i);
      await p.waitForFunction((i) => {
        const images = [...document.querySelectorAll("img[alt=Gallery]")];
        return (
          images.length === 20 &&
          images[0].dataset.media === "pages/art-" + i * 20 + ".png" &&
          images.every((x) => x.naturalWidth > 0)
        );
      }, i);
    }
    const after = await stats(p);
    console.log("500 images", after);
    assert(after.reads > 50000000);
    assert.equal(after.bytes, prior.bytes);
    assert.equal(after.temp, 0);
    await visit("lib/garden");
    await p.waitForFunction(
      () =>
        document.querySelector('img[alt="Garden gate"]')?.naturalWidth === 80 &&
        document.querySelector("[data-act=open]")?.dataset.url,
    );
    await shoot("page");
    await play();
    await p.evaluate(() => (document.querySelector("#audio").currentTime = 10));
    await p.waitForFunction(() => document.querySelector("#audio").currentTime > 10);
    await shoot("audio");
    await p.keyboard.press("Escape");
    const paused = await stats(p);
    assert(paused.position >= 10);
    console.log("PASS page, audio and pause", paused.position);
    if (reader) assert.equal(await p.evaluate(() => window.writes), 0);
    await p.reload();
    await see("Select the same ZIP to resume");
    await shoot("reselect");
    await choose("[data-act=resumeFile]", installed);
    await see("different edition");
    assert.equal((await stats(p)).position, paused.position);
    await choose("#retryImport", invalid);
    await see("Opening file");
    assert.equal((await stats(p)).position, paused.position);
    await choose("#retryImport", large);
    await p.waitForFunction(
      () =>
        location.hash === "#/" &&
        document.querySelector("#filePrompt").hidden &&
        document.querySelector("#importProblem").classList.contains("hidden"),
    );
    await play();
    const t = await p.locator("#audio").evaluate((a) => a.currentTime);
    console.log("resumed", t);
    assert(t > 6);
    await p.evaluate(() => {
      const a = document.querySelector("#audio");
      a.currentTime = a.duration - 0.2;
    });
    await p.waitForFunction(() => {
      const a = document.querySelector("#audio");
      return !a.paused && a.duration === 6 && a.currentTime > 0.1;
    });
    console.log("PASS automatic transition to second chapter");
    await shoot("second");
    await p.keyboard.press("Escape");
    await visit("shelf");
    if (!reader) await p.click("[data-act=edit]");
    await choose("#app [data-act=disk]", damaged);
    await p.waitForFunction(() => location.hash === "#/");
    await visit("step/0");
    await p.click("[data-act=play]");
    await see("Damaged ZIP entry");
    await p.click("#dismissImport");
    await visit("shelf");
    await p.waitForFunction(() => !document.querySelector("[data-act=unmount]"));
    const end = await stats(p);
    console.log("unmounted", end);
    assert.equal(end.total, prior.total);
    assert.equal(end.temp, 0);
    assert.equal(end.bytes, prior.bytes);
    assert.deepEqual(end.titles, prior.titles);
    if (!reader) assert.equal(end.current, "fixture-pictures");
    else assert.equal(await p.evaluate(() => window.writes), 0);
    assert.deepEqual(errors, []);
    console.log("PASS mismatch rejected, corruption detected, stored edition intact");
  } catch (e) {
    console.error((await p.locator("body").innerText()).slice(0, 600));
    await p.screenshot({ path: path.join(out, "failure.png") });
    throw e;
  } finally {
    await ctx.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
