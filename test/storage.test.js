// Run with node test/storage.test.js <empty output directory>. All files are synthetic.
const { chromium } = require("playwright-core"),
  F = require("./fixtures"),
  fs = require("fs"),
  path = require("path"),
  http = require("http"),
  assert = require("assert/strict");
const dir = path.resolve(process.argv[2]),
  before = !!process.env.BEFORE;
const server = http.createServer((req, res) => {
  if (req.url !== "/") {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader("Content-Type", "text/html");
  res.end(fs.readFileSync(before ? path.join(dir, "before.html") : path.join(__dirname, "../index.html")));
});
const write = (n, b) => {
  let f = path.join(dir, n + ".zip");
  fs.writeFileSync(f, b);
  return f;
};
const small = write("Illustrated", F.picturedZip()),
  bad = write("Broken", Buffer.from("not a zip"));
const m = structuredClone(F.pictured);
m.title = "Revised pictures";
const entries = {};
for (const t of m.tracks) entries[t.src] = F.wav(t.seconds);
for (const p of m.pictures) {
  entries[p.src] = F.png(480, 640, p.seed);
  entries[p.square] = F.png(300, 300, p.seed);
}
for (let i = 0; i < 12; i++) {
  const p = { ...m.pictures[0], id: "plate" + i, src: "plates/" + i + ".png" };
  m.pictures.push(p);
  entries[p.src] = F.png(1152, 1536, 10 + i);
}
const large = write("Illustrated revision", F.zip({ "verger.json": JSON.stringify(m), ...entries }));
async function measure(page) {
  return page.evaluate(async () => {
    const d = await new Promise((ok, no) => {
      const r = indexedDB.open("verger");
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    const get = (s, k) =>
      new Promise((ok, no) => {
        const r = d.transaction(s).objectStore(s)[k]();
        r.onsuccess = () => ok(r.result);
        r.onerror = () => no(r.error);
      });
    const [keys, values, discs] = await Promise.all([
      get("media", "getAllKeys"),
      get("media", "getAll"),
      get("discs", "getAll"),
    ]);
    d.close();
    const sum = (temp) =>
      keys.reduce((v, k, i) => v + (k.startsWith("@") === temp ? values[i].size || 0 : 0), 0);
    return {
      leases: keys.filter((k) => k.startsWith("@lease/")).length,
      stored: sum(false),
      stage: sum(true),
      usage: (await navigator.storage.estimate()).usage,
      title: discs[0]?.manifest.title,
      progress: JSON.parse(localStorage.getItem("verger.v1") || "{}").prog?.["fixture-pictures"]?.pos?.marker,
    };
  });
}
(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  let origin = "http://127.0.0.1:" + server.address().port;
  const ctx = await chromium.launchPersistentContext("", {
    executablePath: process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    serviceWorkers: "block",
    args: ["--disable-background-networking"],
  });
  try {
    await ctx.route("**/*", (r) =>
      r
        .request()
        .url()
        .startsWith(origin + "/")
        ? r.continue()
        : r.abort(),
    );
    console.log(ctx.browser().version(), fs.statSync(small).size, fs.statSync(large).size);
    const newPage = async (noLocks = false) => {
      const p = await ctx.newPage();
      p.setDefaultTimeout(15000);
      p.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
      await p.addInitScript((disable) => {
        window.showOpenFilePicker=undefined;
        if (disable) Object.defineProperty(navigator, "locks", { value: undefined });
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (value, key) {
          if (String(key).startsWith("@") && window.fail) throw new DOMException("storage test", window.fail);
          const r = put.apply(this, arguments);
          if (window.block && String(key).includes("plates/8.png"))
            r.transaction.addEventListener("complete", () => (window.held = true));
          if (String(key).startsWith("@"))
            r.transaction.addEventListener("abort", () => (window.aborted = r.transaction.error?.name));
          return r;
        };
        const transaction = IDBDatabase.prototype.transaction;
        IDBDatabase.prototype.transaction = function (names) {
          if (Array.isArray(names) && window.stopAtPromotion) {
            const t = transaction.apply(this, arguments);
            t.objectStore("discs").get("fixture-pictures").onsuccess = () => t.abort();
            return t;
          }
          return transaction.apply(this, arguments);
        };
        const read = Blob.prototype.arrayBuffer;
        Blob.prototype.arrayBuffer = function () {
          if (window.held)
            return new Promise((ok) => {
              window.resume = () => {
                window.held = false;
                ok(read.call(this));
              };
            });
          if (window.space) throw Error("Invalid space in header");
          return read.apply(this, arguments);
        };
      }, noLocks);
      await p.goto(origin);
      await p.waitForSelector("#app > *");
      return p;
    };
    const cdp = await ctx.newCDPSession(ctx.pages()[0]);
    await cdp.send("Storage.overrideQuotaForOrigin", { origin, quotaSize: 3000000 });
    let page = await newPage();
    const pick = async (f, button) => {
      if (button) {
        const wait = page.waitForEvent("filechooser");
        await page.locator(button).first().click();
        await (await wait).setFiles(f);
      } else await page.setInputFiles(before?"#pickDisc":"#pickOffline", f);
      await page.waitForFunction(() => document.querySelector("#busy").classList.contains("hidden"));
    };
    const err = async () => {
      const el = page.locator(before ? "#toast.show" : "#importProblem:not(.hidden)");
      await el.waitFor();
      const msg = await el.innerText();
      console.log(msg.replaceAll("\n", " "));
      return msg;
    };
    await pick(small, "[data-act=disc]");
    await page.waitForFunction(() => document.body.innerText.includes("A Plan With Pictures"));
    await page.waitForFunction(() => [...document.images].some((i) => i.naturalWidth > 0));
    const prior = await measure(page);
    console.log("installed", prior);
    assert(prior.stored);
    await page.evaluate(() => {
      const s = JSON.parse(localStorage["verger.v1"]);
      s.prog["fixture-pictures"] = { done: {}, pos: { marker: 17 } };
      localStorage["verger.v1"] = JSON.stringify(s);
    });
    await page.reload();
    await page.waitForSelector("#app > *");
    const keep = async () => {
      const a = await measure(page);
      assert.equal(a.title, prior.title);
      assert.equal(a.stored, prior.stored);
      assert.equal(a.progress, 17);
      assert.equal(a.stage, 0);
    };

    console.log(await cdp.send("Storage.getUsageAndQuota", { origin }));
    await pick(large);
    const real = await err();
    console.log("quota override abort", await page.evaluate(() => window.aborted));
    await keep();
    await cdp.send("Storage.overrideQuotaForOrigin", { origin });
    await page.evaluate(() => (window.space = true));
    await pick(bad);
    const incidental = await err();
    await keep();
    await page.evaluate(() => (window.space = false));
    if (before) {
      assert.match(incidental, /out of room/);
      return;
    }
    assert.match(real, /QuotaExceededError/);
    assert.match(real, /Previous copy kept/);
    assert.match(incidental, /Invalid space/);
    assert.doesNotMatch(incidental, /storage limit/);
    await page.waitForTimeout(4000);
    assert(await page.isVisible("#importProblem"));
    await page.screenshot({ path: path.join(dir, "archive.png") });
    for (const name of ["SecurityError", "UnknownError", "QuotaExceededError"]) {
      await page.evaluate((n) => (window.fail = n), name);
      await pick(small, "#retryImport");
      const msg = await err();
      assert(msg.includes(name));
      await keep();
      if (name === "QuotaExceededError") {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.click("#importProblem summary");
        assert.doesNotMatch(await page.innerText("#importProblem code"), /Illustrated|storage test/);
        await page.screenshot({ path: path.join(dir, "quota.png") });
      }
    }
    await page.evaluate(() => (window.fail = null));
    await pick(bad);
    assert.match(await err(), /Reading ZIP/);
    await keep();
    await page.close();
    // Use a separate origin without a quota override or any pre-existing data.
    const server2 = http.createServer(server.listeners("request")[0]);
    await new Promise((ok) => server2.listen(0, "127.0.0.1", ok));
    server2.unref();
    origin = "http://127.0.0.1:" + server2.address().port;
    page = await newPage(true);
    await page.evaluate(() => (window.fail = "QuotaExceededError"));
    await pick(small);
    assert.doesNotMatch(await err(), /Previous copy kept/);
    await page.evaluate(() => (window.fail = null));
    // Quota actions read directly. A new offline installation is explicit.
    await pick(small, "#retryImport");
    assert.equal((await measure(page)).title, undefined);
    await page.waitForFunction(() => JSON.parse(localStorage["verger.v1"]).current.startsWith("@zip-"));
    await page.goto(origin + "/#/shelf");
    await page.click("[data-act=unmount]");
    await page.waitForSelector("[data-act=unmount]", {state:"detached"});
    await page.click("[data-act=edit]");await page.click("[data-act=unlink]");
    await pick(small, "[data-act=disc]");
    assert.equal((await measure(page)).title, prior.title);
    assert(!(await page.isVisible("#importProblem")));
    await page.evaluate(() => {
      const s = JSON.parse(localStorage["verger.v1"]);
      s.prog["fixture-pictures"] = { done: {}, pos: { marker: 17 } };
      localStorage["verger.v1"] = JSON.stringify(s);
    });
    await page.reload();
    await page.waitForSelector("#app > *");
    await page.evaluate(() => (window.stopAtPromotion = true));
    await pick(large);
    assert.match(await err(), /Promoting edition/);
    await keep();
    await page.evaluate(() => {
      window.stopAtPromotion = false;
      window.block = true;
    });
    await page.setInputFiles(before?"#pickDisc":"#pickOffline", large);
    await page.waitForFunction(() => window.held);
    const pending = await measure(page);
    console.log("staged before crash", pending);
    assert(pending.stage > 3000000);
    const active = page;
    page = await newPage(true);
    await pick(bad);
    await err();
    assert.equal((await measure(page)).stage, pending.stage);
    await active.waitForFunction(() => !!window.resume);
    const orphan = await measure(page);
    console.log("after close", orphan);
    assert.equal(orphan.progress, 17);
    assert.equal(orphan.leases, 1);
    await page.evaluate(() => {
      const now = Date.now();
      Date.now = () => now + 86401000;
    });
    await pick(bad);
    await err();
    await keep();
    assert.equal((await measure(page)).leases, 0);
    await active.evaluate(() => window.resume());
    await active.waitForSelector("#importProblem:not(.hidden)");
    await keep();
    await active.close();
    console.log(
      "PASS other tab retained, abandoned media recovered after simulated 24 hours, stale promotion rolled back",
    );
    await page.evaluate(() => (window.fail = "SecurityError"));
    await pick(large);
    await err();
    await page.evaluate(() => (window.fail = null));
    await pick(large, "#retryImport");
    let result = await measure(page);
    console.log("after retry", result);
    assert.equal(result.stage, 0);
    assert.equal(result.leases, 0);
    assert.equal(result.title, m.title);
    assert.equal(result.progress, 17);
    await page.evaluate(() => {
      Storage.prototype.setItem = function () {
        throw new DOMException("blocked", "QuotaExceededError");
      };
    });
    await pick(small);
    const final = await err();
    assert.match(final, /was installed/);
    assert.doesNotMatch(final, /Previous copy kept/);
    assert.equal((await measure(page)).title, prior.title);
    assert.equal((await measure(page)).progress, 17);
    await page.click("#retryImport");
    await page.waitForSelector("#app > *");
    assert.equal((await measure(page)).progress, 17);
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      });
    });
    await page.reload();
    assert.match(await err(), /Website storage is unavailable/);
    console.log("PASS synthetic storage, recovery and progress");
  } finally {
    await ctx.close();
  }
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.close());
