// Liftoscript to Verger workout steps: a converter at the door, like pages.js.
// Liftoscript is the plain-text program format of Liftosaur (liftosaur.com/doc/liftoscript). Verger never reads it:
// this turns a program into ordinary Verger steps (FORMAT.md, "Workouts") before a cartridge is packed.
// Only what to do and how long to rest is taken. Progression, logging and scripts stay with Liftosaur.
//
//   const L = require("./tools/liftoscript.js");     // or <script src="liftoscript.js"> → window.VergerLiftoscript
//   const prog = L.parse(text)                       // → { weeks: [{ title, notes, days: [{ title, notes, exercises }] }], warnings }
//   L.toText(prog, "program.liftoscript")            // → the plain workouts file (a Liftoscript subset) to read and edit by hand
//   L.toSteps(prog, { rest: 120, advance: "tap", pages }) // → { groups, steps, warnings } ready for verger.json
//   node tools/liftoscript.js program.liftoscript    // prints the plain workouts file
//
// Read: # Week and ## Day headers; Name, Equipment / sets / weight / rest; 3x8, 3x8-12, 1x5+ (as many as you can),
// 1x5 135lb, 80%, @8, 90s rest, 60s|30s timed sets (and auto), 30s+|60s count-up holds, (Label) on sets,
// warmup:, superset:, ...Name[week:day] reuse, Name[1-5] repeats, label: Name, A | ! B variations, used: none
// templates, // notes (shown), /// comments (hidden), and \ line continuation. progress:, update: and {~ ~} scripts
// are skipped. One addition of our own, hidden from Liftosaur: "/// page: Squat cues.md" above an exercise shows
// that page during the rests after it.
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.VergerLiftoscript = make();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const keyOf = (ex) => (ex.label ? ex.label + ":" : "") + ex.name.toLowerCase();

  // One set group ("3x8-12 135lb @8 90s (Main)") → that many sets.
  function setGroup(src, warn, where) {
    const m = src.match(/^(\d+)\s*x\s*(\d+)(?:\s*-\s*(\d+))?(\+)?/i);
    if (!m) { warn(`${where}: "${src}" isn't a set (like 3x8), so it was skipped.`); return []; }
    const set = { reps: Number(m[2]) };
    if (m[3]) set.to = Number(m[3]);
    if (m[4]) set.plus = true;
    Object.assign(set, values(src.slice(m[0].length), warn, where));
    return Array.from({ length: Number(m[1]) }, () => clone(set));
  }
  // The values that can follow a set or stand in a shared section: weight, percent, RPE, timers, a label, auto.
  function values(src, warn, where) {
    const v = {};
    let rest = src.replace(/\(([^)]{1,8})\)/, (_, l) => { v.label = l.trim(); return " "; });
    for (const tok of rest.trim().split(/\s+/).filter(Boolean)) {
      let m;
      if ((m = tok.match(/^(\d+(?:\.\d+)?)(lb|kg)\+?$/i))) v.weight = { n: Number(m[1]), unit: m[2].toLowerCase() };
      else if ((m = tok.match(/^(\d+(?:\.\d+)?)%\+?$/))) v.weight = { n: Number(m[1]), unit: "%" };
      else if ((m = tok.match(/^@(\d+(?:\.\d+)?)\+?$/))) v.rpe = Number(m[1]);
      else if ((m = tok.match(/^(\d+)s(\+)?\|(?:(\d+)s|\?)$/))) { v.seconds = Number(m[1]); if (m[2]) v.up = true; if (m[3] != null) v.rest = Number(m[3]); }
      else if ((m = tok.match(/^(\d+)s$/))) v.rest = Number(m[1]);
      else if (/^auto$/i.test(tok)) v.auto = true;
      else if (tok === "?+") {} // Liftosaur asks for the weight; nothing to show
      else warn(`${where}: "${tok}" wasn't understood, so it was left out.`);
    }
    return v;
  }
  function fill(sets, v, override) {
    for (const s of sets) for (const [k, x] of Object.entries(v)) if (override || s[k] === undefined) s[k] = clone(x);
  }

  function parse(text) {
    const warnings = [], warn = (w) => { if (!warnings.includes(w)) warnings.push(w); };
    const src = String(text).replace(/\r\n?/g, "\n").replace(/\{~[\s\S]*?~\}/g, "{}").replace(/\\\n\s*/g, " ");
    const weeks = [];
    let week = null, day = null, notes = [], page = null, skipped = 0;
    const newWeek = (title) => { week = { title, notes, days: [] }; weeks.push(week); day = null; };
    const newDay = (title) => { if (!week) newWeek(`Week ${weeks.length + 1}`); day = { title, notes, exercises: [] }; week.days.push(day); };
    src.split("\n").forEach((raw, n) => {
      const line = raw.trim(), where = `Line ${n + 1}`;
      if (!line) { notes = []; page = null; return; }
      if (line.startsWith("///")) { const m = line.match(/^\/\/\/\s*page:\s*(.+)$/i); if (m) page = m[1].trim(); return; }
      if (line.startsWith("//")) { const t = line.slice(2).trim(); if (!t) notes = []; else if (!t.startsWith("...")) notes.push(t); return; }
      if (/^#\s/.test(line)) { newWeek(line.slice(1).trim()); notes = []; page = null; return; }
      if (/^##\s/.test(line)) { newDay(line.slice(2).trim()); notes = []; page = null; return; }
      if (line.startsWith("#")) { warn(`${where}: a heading needs # for a week or ## for a day.`); return; }
      if (!day) newDay(`Day ${((week && week.days.length) || 0) + 1}`);
      const ex = exercise(line, warn, where);
      if (ex) { ex.notes = notes; if (page) ex.page = page; if (ex.skip) skipped += ex.skip; delete ex.skip; day.exercises.push(ex); }
      notes = []; page = null;
    });
    if (skipped) warn("Progression (progress: and update:) stays in Liftosaur; it was left out here.");
    resolve(weeks, warn);
    return { weeks, warnings };
  }

  function exercise(line, warn, where) {
    const parts = line.split("/").map((x) => x.trim());
    let head = parts.shift(), m;
    const ex = { name: "", sets: [] };
    if ((m = head.match(/^([a-z][\w-]*):\s+(.+)$/i))) { ex.label = m[1]; head = m[2]; }
    // variations: "Split Squat | ! Bulgarian Split Squat" → the one marked !, else the first
    const opts = head.split("|").map((x) => x.trim()), pick = opts.find((x) => x.startsWith("!")) || opts[0];
    head = pick.replace(/^!\s*/, "");
    if ((m = head.match(/\[([^\]]*)\]\s*$/))) {
      head = head.slice(0, m.index).trim();
      const r = m[1].split(",").pop().trim(), w = r.match(/^(\d+)(?:-(\d+))?$/);
      if (w && m[1].includes(",") || (w && w[2])) ex.weeks = [Number(w[1]), Number(w[2] || w[1])];
    }
    const [name, equip] = head.split(",").map((x) => x.trim());
    ex.name = name; if (equip) ex.equipment = equip;
    if (!ex.name) { warn(`${where}: a line with no exercise name was skipped.`); return null; }
    const schemes = [];
    let shared = {}, skip = 0;
    for (const p of parts) {
      if (!p) continue;
      if ((m = p.match(/^warmup:\s*(.*)$/i))) { ex.warmup = /^none$/i.test(m[1].trim()) ? [] : m[1].split(",").flatMap((g) => setGroup(g.trim(), warn, where)); }
      else if ((m = p.match(/^superset:\s*(\S+)/i))) ex.superset = m[1];
      else if (/^(progress|update):/i.test(p)) skip++;
      else if (/^used:\s*none$/i.test(p)) ex.template = true;
      else if (/^id:/i.test(p)) {}
      else if ((m = p.match(/^\.\.\.\s*(.+?)(?:\[(\d+)(?::(\d+))?\])?$/))) ex.reuse = m[3] ? { name: m[1].trim(), week: Number(m[2]), day: Number(m[3]) } : m[2] ? { name: m[1].trim(), day: Number(m[2]) } : { name: m[1].trim() };
      else if (/^!?\s*\d+\s*x\s*\d/i.test(p)) schemes.push(p);
      else if (/^[a-z]+:/i.test(p)) warn(`${where}: "${p}" wasn't understood, so it was left out.`);
      else Object.assign(shared, values(p, warn, where));
    }
    const scheme = schemes.find((x) => x.startsWith("!")) || schemes[0];
    if (scheme) ex.sets = scheme.replace(/^!\s*/, "").split(",").flatMap((g) => setGroup(g.trim(), warn, where));
    ex.shared = shared;
    if (!ex.reuse) { fill(ex.sets, shared); delete ex.shared; }
    if (!ex.sets.length && !ex.reuse && !ex.template) warn(`${where}: ${ex.name} has no sets.`);
    ex.skip = skip;
    return ex;
  }

  // Repeats (Name[1-5]) and reuse (...Name[week:day]); templates (used: none) are only sources.
  function resolve(weeks, warn) {
    const find = (name, w, d) => {
      const key = name.toLowerCase(), wk = weeks[w];
      const days = !wk ? [] : d != null ? [wk.days[d]].filter(Boolean) : wk.days;
      for (const day of days) for (const ex of day.exercises) if (keyOf(ex) === key || ex.name.toLowerCase() === key) return ex;
      return null;
    };
    weeks.forEach((wk, w) => wk.days.forEach((day, d) => day.exercises.forEach((ex) => {
      if (!ex.weeks) return;
      for (let x = ex.weeks[0]; x <= ex.weeks[1]; x++) {
        if (x - 1 === w) continue;
        const to = weeks[x - 1];
        if (!to) { warn(`${ex.name} repeats into week ${x}, which isn't in the program.`); continue; }
        while (to.days.length <= d) to.days.push({ title: `Day ${to.days.length + 1}`, notes: [], exercises: [] });
        const there = to.days[d].exercises.find((e) => keyOf(e) === keyOf(ex));
        if (!there) { const c = clone(ex); delete c.weeks; to.days[d].exercises.push(c); }
        else if (!there.sets.length && !there.reuse) { there.sets = clone(ex.sets); if (there.shared) fill(there.sets, there.shared, true); if (!there.warmup && ex.warmup) there.warmup = clone(ex.warmup); }
      }
      delete ex.weeks;
    })));
    weeks.forEach((wk, w) => wk.days.forEach((day, d) => {
      for (const ex of day.exercises) {
        if (!ex.reuse) continue;
        const r = ex.reuse;
        let from = find(r.name, r.week != null ? r.week - 1 : w, r.day != null ? r.day - 1 : null);
        for (let b = w - 1; !from && r.week == null && b >= 0; b--) from = find(r.name, b, r.day != null ? r.day - 1 : null); // e.g. a template set out in week 1
        if (!from) { warn(`${ex.name} reuses ${r.name}, which wasn't found.`); }
        else {
          if (!ex.sets.length) ex.sets = clone(from.sets);
          if (ex.warmup === undefined && from.warmup) ex.warmup = clone(from.warmup);
        }
        fill(ex.sets, ex.shared || {}, true);
        delete ex.reuse; delete ex.shared;
      }
    }));
    for (const wk of weeks) for (const day of wk.days) {
      day.exercises = day.exercises.filter((ex) => !ex.template);
      for (const ex of day.exercises) delete ex.shared;
    }
  }

  // ---------- the plain workouts file ----------
  const num = (n) => String(Math.round(n * 100) / 100);
  function setText(s) {
    let t = `${s.reps}${s.to ? "-" + s.to : ""}${s.plus ? "+" : ""}`;
    if (s.weight) t += " " + num(s.weight.n) + s.weight.unit;
    if (s.rpe != null) t += " @" + num(s.rpe);
    if (s.seconds) t += ` ${s.seconds}s${s.up ? "+" : ""}|${s.rest != null ? s.rest + "s" : "?"}`;
    else if (s.rest != null) t += ` ${s.rest}s`;
    if (s.auto) t += " auto";
    if (s.label) t += ` (${s.label})`;
    return t;
  }
  function groups(sets) {
    const out = [];
    for (const s of sets) { const t = setText(s), last = out[out.length - 1]; if (last && last.t === t) last.n++; else out.push({ t, n: 1 }); }
    return out.map((g) => g.t.replace(/^/, g.n + "x")).join(", ");
  }
  function toText(prog, madeFrom) {
    const L = [];
    if (madeFrom) L.push(`/// Made from ${madeFrom}. Edit that file to change the workouts: this one is written again from it.`, "");
    else L.push("/// The workouts. Edit by hand: # Week, ## Day, then one exercise a line, as Name / sets / rest (see DESIGN.md).", "");
    for (const wk of prog.weeks) {
      for (const n of wk.notes || []) L.push("// " + n);
      L.push("# " + wk.title, "");
      for (const day of wk.days) {
        for (const n of day.notes || []) L.push("// " + n);
        L.push("## " + day.title);
        for (const ex of day.exercises) {
          for (const n of ex.notes || []) L.push("// " + n);
          if (ex.page) L.push("/// page: " + ex.page);
          const parts = [(ex.label ? ex.label + ": " : "") + ex.name + (ex.equipment ? ", " + ex.equipment : "")];
          if (ex.sets.length) parts.push(groups(ex.sets));
          if (ex.warmup) parts.push("warmup: " + (ex.warmup.length ? groups(ex.warmup) : "none"));
          if (ex.superset) parts.push("superset: " + ex.superset);
          L.push(parts.join(" / "));
        }
        L.push("");
      }
    }
    return L.join("\n").replace(/\n+$/, "\n");
  }

  // ---------- Verger steps ----------
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  function weightText(w, warm) {
    if (!w) return "";
    if (w.unit === "%") return warm ? `${num(w.n)}% of your working weight` : `${num(w.n)}% of your max`;
    return `${num(w.n)} ${w.unit}`;
  }
  function setLine(s, k, n, warm) {
    const bits = [`${warm ? "Warm-up" : "Set"} ${k} of ${n}`];
    const reps = () => `${s.reps}${s.to ? "–" + s.to : ""}${s.plus ? "+" : ""} rep${s.reps === 1 && !s.to && !s.plus ? "" : "s"}`;
    if (s.seconds && s.up) bits.push(`hold as long as you can, at least ${mmss(s.seconds)}`);
    else if (s.seconds && (s.reps > 1 || s.plus || s.to)) bits.push(`${reps()} in ${mmss(s.seconds)}${s.plus ? " (as many as you can)" : ""}`);   // a timed set with a rep target
    else if (s.seconds) bits.push(mmss(s.seconds));   // a hold, a round, an interval: the timer says the rest
    else bits.push(`${s.reps}${s.to ? "–" + s.to : ""}${s.plus ? "+" : ""} rep${s.reps === 1 && !s.to && !s.plus ? "" : "s"}${s.plus ? " (as many as you can)" : ""}`);
    if (s.weight && s.weight.n) bits.push(weightText(s.weight, warm));   // 0 lb is bodyweight, or no weight at all: left unsaid
    if (s.rpe != null) bits.push(`RPE ${num(s.rpe)}`);
    if (s.label && !redundant(s)) bits.push(s.label);
    return bits.join(" · ");
  }
  // A label that only repeats "as many as you can" (Max, AMRAP) is left out.
  const redundant = (s) => s.plus && /^(max|amrap|as many as (you )?can)$/i.test(String(s.label || "").trim());
  // The same set in parts, for the big glance-from-the-bench numbers: set ("Set 3 of 3"), figs ([["5+", "reps"],
  // ["152.5", "lb"]]) and how ("As many as you can"). A plain timer has no figs: the ring shows it.
  function setParts(s, k, n, warm) {
    const out = { set: `${warm ? "Warm-up" : "Set"} ${k} of ${n}`, figs: [] }, how = [];
    const r = `${s.reps}${s.to ? "–" + s.to : ""}${s.plus ? "+" : ""}`, word = s.reps === 1 && !s.to && !s.plus ? "rep" : "reps";
    if (s.seconds && s.up) { out.figs.push([mmss(s.seconds) + "+", "hold"]); how.push("As long as you can"); }
    else if (s.seconds && (s.reps > 1 || s.plus || s.to)) { out.figs.push([r, word]); how.push(`In ${mmss(s.seconds)}${s.plus ? ", as many as you can" : ""}`); }
    else if (!s.seconds) { out.figs.push([r, word]); if (s.plus) how.push("As many as you can"); }
    if (s.weight && s.weight.n) {
      if (s.weight.unit === "%") out.figs.push([num(s.weight.n) + "%", warm ? "of working" : "of max"]);
      else out.figs.push([num(s.weight.n), s.weight.unit]);
    }
    if (s.rpe != null) out.figs.push([num(s.rpe), "RPE"]);
    if (s.label && !redundant(s)) how.push(s.label);
    if (how.length) out.how = how.join(" · ");
    if (!out.figs.length) delete out.figs;
    return out;
  }
  const title = (ex) => ex.name + (ex.equipment ? ` (${ex.equipment.toLowerCase()})` : "");

  // A day's exercises → guided moves. Supersets take one set of each in turn before resting.
  function dayMoves(day, o, pageId, warn) {
    const moves = [], rounds = [];
    for (let j = 0; j < day.exercises.length; j++) {
      const ex = day.exercises[j], group = [ex];
      while (ex.superset && day.exercises[j + 1] && day.exercises[j + 1].superset === ex.superset) group.push(day.exercises[++j]);
      rounds.push(group);
    }
    rounds.forEach((group) => {
      const page = (ex) => (ex.page ? pageId(ex.page) : null);
      // a web link in a note ("[Demo](https://…)") is left out: Verger plays offline and opens nothing on the web
      const note = (ex) => {
        const t = (ex.notes || []).join(" "), bare = t.replace(/\s*\[[^\]]*\]\((?:https?:)?\/\/[^)]*\)/g, "").trim();
        if (bare !== t.trim()) warn("Web links in exercise notes (like Demo videos) were left out: Verger plays offline.");
        return bare || undefined;
      };
      for (const ex of group) (ex.warmup || []).forEach((s, k) => {
        moves.push(clean({ name: title(ex), line: setLine(s, k + 1, ex.warmup.length, true), ...setParts(s, k + 1, ex.warmup.length, true), note: k === 0 ? note(ex) : undefined }));
        moves.push(clean({ name: "Rest", seconds: s.rest != null ? s.rest : 60, page: page(ex) || undefined, advance: o.advance === "auto" ? "auto" : undefined }));
      });
      const most = Math.max(...group.map((ex) => ex.sets.length));
      for (let k = 0; k < most; k++) group.forEach((ex, g) => {
        const s = ex.sets[k]; if (!s) return;
        const auto = s.auto || o.advance === "auto";
        moves.push(clean({ name: title(ex), line: setLine(s, k + 1, ex.sets.length), ...setParts(s, k + 1, ex.sets.length), note: k === 0 && !(ex.warmup || []).length ? note(ex) : undefined, seconds: s.seconds && !s.up ? s.seconds : undefined, advance: s.seconds && !s.up && auto ? "auto" : undefined }));
        const lastInRound = g === group.length - 1 || !group.slice(g + 1).some((x) => x.sets[k]);
        const rest = s.rest != null ? s.rest : lastInRound ? o.rest : 0;
        if (rest > 0) moves.push(clean({ name: "Rest", seconds: rest, page: page(ex) || undefined, advance: auto ? "auto" : undefined }));
      });
    });
    while (moves.length && moves[moves.length - 1].name === "Rest") moves.pop();   // nothing to rest for after the last set
    return moves;
  }
  function clean(m) { for (const k of Object.keys(m)) if (m[k] === undefined) delete m[k]; return m; }

  // opts: prefix for step ids ("lift"), rest when none is given (120 s), advance ("tap" or "auto"),
  // pages(name) → { title, blocks } for a "/// page:" file, or null if it isn't there.
  function toSteps(prog, opts = {}) {
    const o = Object.assign({ prefix: "lift", rest: 120, advance: "tap", pages: () => null }, opts);
    const warnings = [], warn = (w) => { if (!warnings.includes(w)) warnings.push(w); };
    const groupsOut = [], steps = [], many = prog.weeks.length > 1;
    prog.weeks.forEach((wk, w) => {
      const gid = `${o.prefix}-w${String(w + 1).padStart(2, "0")}`;
      if (many) groupsOut.push({ id: gid, title: wk.title.replace(/^week\s*\d+\s*[-–:·]?\s*/i, "") || (wk.notes || [])[0] || "Training" });
      wk.days.forEach((day, d) => {
        const id = `${gid}-d${d + 1}`, panels = [], pageIds = new Map();
        const pageId = (name) => {
          if (pageIds.has(name)) return pageIds.get(name);
          const pg = o.pages(name); if (!pg) { warn(`The page "${name}" wasn't found, so it was left out.`); pageIds.set(name, undefined); return undefined; }
          const pid = "page-" + (pageIds.size + 1); pageIds.set(name, pid);
          panels.push({ id: pid, title: pg.title || name, blocks: pg.blocks || [] });
          return pid;
        };
        const step = { id, label: `Day ${d + 1}`, title: day.title.match(/^day\s*\d+$/i) ? day.exercises.map((e) => e.name).slice(0, 3).join(", ") || "Rest day" : day.title };
        if (many) step.group = gid;
        if (day.notes && day.notes.length) step.aim = day.notes.join(" ");
        if (day.exercises.length) {
          const moves = dayMoves(day, o, pageId, warn);
          const list = day.exercises.map((ex) => `${title(ex)}: ${ex.sets.length} set${ex.sets.length === 1 ? "" : "s"}`);
          panels.unshift({ id: "workout", title: "Workout", hint: `${day.exercises.length} exercise${day.exercises.length === 1 ? "" : "s"}`, start: true,
            guided: { advance: o.advance === "auto" ? "auto" : "tap", end: "Finish", moves }, blocks: [{ t: "ul", items: list }] });
          step.panels = panels;
        }
        steps.push(step);
      });
    });
    return { groups: groupsOut, steps, warnings };
  }

  return { parse, toText, toSteps };
});

if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
  const fs = require("fs"), L = module.exports, f = process.argv[2];
  if (!f) { console.error("node tools/liftoscript.js program.liftoscript"); process.exit(2); }
  const p = L.parse(fs.readFileSync(f, "utf8"));
  process.stdout.write(L.toText(p, f.split(/[\\/]/).pop()));
  for (const w of p.warnings) console.error(w);
}
