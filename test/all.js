// Every check Verger must pass before it's published, in one go. GitHub runs this on every push (publish.yml).
//   npm ci --ignore-scripts, then:  CHROME=/path/to/chrome node test/all.js
// Each test runs on its own, a few at once; results are told in order. A test that fails, skips, stops early or passes
// fewer checks than it should (at least, below) fails the release, so a check that quietly stops checking is noticed.
const { spawn } = require("node:child_process"), http = require("node:http"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const ROOT = path.resolve(__dirname, ".."), CHROME = process.env.CHROME; if (!CHROME) { console.error("Set CHROME to the path of a Chrome."); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "verger-")), dir = (n) => { const d = path.join(tmp, n); fs.mkdirSync(d); return d; };
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".webmanifest": "application/manifest+json", ".zip": "application/zip" };
// This folder, at / and at /verger/ (each test uses one or the other)
const server = http.createServer((req, res) => {
  const name = decodeURIComponent(req.url.split(/[?#]/)[0]).replace(/^\/verger\//, "/").replace(/\/$/, "/index.html"), file = path.normalize(path.join(ROOT, name));
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.setHeader("Content-Type", TYPES[path.extname(file)] || "application/octet-stream"); fs.createReadStream(file).pipe(res);
});
const TESTS = [   // name, at least this many checks, arguments
  ["check", 19], ["liftoscript", 42], ["pages", 21],
  ["shelf", 11, "index.html"], ["tracks", 56, "index.html"], ["keepup", 32, "index.html"], ["doors", 21, "index.html"], ["replay", 9, "index.html"], ["shelfalone", 28, "index.html"], ["made", 17, "index.html"],
  // in real Chrome
  ["offline", 26], ["phone", 88, () => { const d = path.join(tmp, "phone"); require("node:child_process").execFileSync(process.execPath, [path.join(__dirname, "phone-disc.js"), d]); return [d + "/disc2.zip", d + "/loose"]; }],
  ["nav", 33], ["pictures", 20], ["workout", 27], ["update", 32], ["look", 46, "--words"],
  ["continuity", 7, () => [dir("continuity")]], ["storage", 2, () => [dir("storage")]], ["file-mode", 2, () => [dir("file")]],
];
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r)); const port = server.address().port;
  const env = { ...process.env, CHROME, PLAYWRIGHT: "playwright-core", URL: `http://127.0.0.1:${port}/`, PORT: String(port) };
  const run = ([name, least, args]) => new Promise((done) => {
    const list = typeof args === "function" ? args() : args ? [args] : [], child = spawn(process.execPath, [path.join("test", name + ".test.js"), ...list], { cwd: ROOT, env }); let out = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), 180000);
    child.stdout.on("data", (d) => (out += d)); child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => { clearTimeout(timer); const n = (re) => (out.match(re) || []).length, pass = n(/^PASS/gm), bad = n(/^(FAIL|SKIP)/gm); done({ name, good: code === 0 && !bad && pass >= least, pass, bad, code, least, out }); });
  });
  const results = []; let next = 0;
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, os.cpus().length - 1)) }, async () => { while (next < TESTS.length) { const k = next++; results[k] = await run(TESTS[k]); } }));
  server.close(); server.closeAllConnections();
  for (const r of results) { console.log(`${r.good ? "ok  " : "FAIL"} ${r.name} (${r.pass} pass)`); if (!r.good) console.log(`  exit ${r.code}, ${r.bad} failed, at least ${r.least} checks expected\n` + r.out.split("\n").filter((l) => !/^PASS/.test(l)).slice(-40).join("\n")); }
  const bad = results.filter((r) => !r.good).length, total = results.reduce((n, r) => n + r.pass, 0);
  console.log(bad ? `RED: ${bad} of ${results.length} tests failed` : `GREEN: ${total} checks passed`); process.exitCode = bad ? 1 : 0;
})();
