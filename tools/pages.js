// Text and pictures to Verger blocks: the converter at the door.
// Verger plays one format (FORMAT.md). Plain text, Markdown and images are turned into its blocks here,
// before a cartridge is packed, so the player never learns a new file type. HTML never passes through.
//
//   const P = require("./tools/pages.js");      // or <script src="pages.js"> → window.VergerPages
//   P.fromFile("02 The map.md", text)          // → { title, blocks, warnings }
//   P.fromFile("03 Map.png")                   // → { title: "Map", blocks: [{ t: "image", ... }] }
//   node tools/pages.js page.md [more files]   // prints the blocks as JSON
//
// The Markdown it reads is a small subset, each piece mapping to one block (see DESIGN.md, "Formats"):
//   # Title           the page's title (the first one only)   ## / ###  a heading (h)
//   a paragraph       p                                       - item / 1. item  ul / ol
//   > set apart       prayer (a text to say or learn)          ? question        questions
//   ![alt](pic.png)   image, alone on its line                 [text](step:id)   link, alone on its line
//   ![alt](pic.png "A line under it")   the same image, with that line shown under it as its caption
//   **bold** *italic* kept; _x_ and __x__ become them; `code`, [text](url) and HTML tags become plain text.
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.VergerPages = make();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const IMAGES = /\.(jpe?g|png|webp|gif)$/i, TEXT = /\.(md|markdown|txt|text)$/i;

  // "02 The map.md" → "The map": the order prefix and extension are for sorting, not for reading.
  function titleOf(name) {
    const base = String(name).split(/[\\/]/).pop().replace(/\.[^.]+$/, "");
    return base.replace(/^\s*\d+[\s._-]+/, "").replace(/[_]+/g, " ").trim() || base;
  }

  // A path in a page, resolved against the page's own folder inside the cartridge ("pages/a.md" + "img/b.png").
  function resolve(base, src) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith("/")) return null;   // web addresses and absolute paths: not in the zip
    const out = (base ? base.split("/") : []);
    for (const part of decodeURIComponent(src).split("/")) {
      if (!part || part === ".") continue;
      if (part === "..") { if (!out.length) return null; out.pop(); } else out.push(part);
    }
    return out.join("/");
  }

  function inline(s, warn) {
    if (/<\/?[a-z][^>]*>/i.test(s)) { warn("HTML in the text was taken out; only its words are kept."); s = s.replace(/<\/?[a-z][^>]*>/gi, ""); }
    return s
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")                 // a picture inside a line: its words only
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")                  // a link inside a line: its words only
      .replace(/`([^`]+)`/g, "$1")
      .replace(/__(.+?)__/g, "**$1**")
      .replace(/(^|[^\w*])_(?!\s)(.+?)(?<!\s)_(?!\w)/g, "$1*$2*")
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .trim();
  }

  function fromMarkdown(text, opt = {}) {
    const warnings = [], warned = new Set(), warn = (m) => { if (!warned.has(m)) { warned.add(m); warnings.push(m); } };
    const blocks = [], base = opt.base || "";
    let title = null, para = [], list = null, quote = [], qs = null, fence = null;
    const flushPara = () => {
      if (!para.length) return;
      const text = para.map((l, i) => (i < para.length - 1 && /( {2,}|\\)$/.test(l) ? l.replace(/( {2,}|\\)$/, "") + "\n" : l + (i < para.length - 1 ? " " : ""))).join("");
      const t = inline(text.replace(/ \n/g, "\n"), warn); if (t) blocks.push({ t: "p", text: t }); para = [];
    };
    const flushList = () => { if (list) { blocks.push(list); list = null; } };
    const flushQuote = () => { if (quote.length) { const t = inline(quote.join("\n"), warn); if (t) blocks.push({ t: "prayer", text: t }); quote = []; } };
    const flushQs = () => { if (qs) { blocks.push(qs); qs = null; } };
    const flush = () => { flushPara(); flushList(); flushQuote(); flushQs(); };

    for (const raw of String(text).replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n")) {
      const line = raw.replace(/\s+$/, (m) => (/ {2,}$/.test(m) ? "  " : ""));
      if (fence) { if (/^\s*(```|~~~)/.test(line)) { blocks.push({ t: "p", text: fence.join("\n") }); fence = null; } else fence.push(line); continue; }
      if (/^\s*(```|~~~)/.test(line)) { flush(); fence = []; warn("A code block became a plain paragraph."); continue; }
      if (!line.trim()) { flush(); continue; }
      let m;
      if ((m = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) {
        flush();
        if (m[1].length === 1 && title === null && !blocks.length) title = inline(m[2], warn);
        else blocks.push({ t: "h", text: inline(m[2], warn) });
        continue;
      }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); continue; }   // a rule: the space between blocks is enough
      if ((m = line.match(/^\s*!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"([^"]*)")?\s*\)\s*$/))) {
        flush();
        const src = resolve(base, m[2]), cap = m[3] ? inline(m[3], warn) : "";
        if (src && IMAGES.test(src)) blocks.push(Object.assign({ t: "image", src, alt: inline(m[1], warn) }, cap ? { caption: cap } : {}));
        else warn(`A picture that isn't in the cartridge was left out: ${m[2]}`);
        continue;
      }
      if ((m = line.match(/^\s*\[([^\]]+)\]\(\s*((?:step|library):[^)\s]+)\s*\)\s*$/))) { flush(); blocks.push({ t: "link", text: inline(m[1], warn), to: m[2] }); continue; }
      if ((m = line.match(/^\s*>\s?(.*)$/))) { flushPara(); flushList(); flushQs(); quote.push(m[1]); continue; }
      if ((m = line.match(/^\s*\?\s+(.*)$/))) { flushPara(); flushList(); flushQuote(); (qs = qs || { t: "questions", items: [] }).items.push(inline(m[1], warn)); continue; }
      const ul = line.match(/^\s*[-*+]\s+(.*)$/), ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (ul || ol) {
        flushPara(); flushQuote(); flushQs();
        const t = ul ? "ul" : "ol";
        if (!list || list.t !== t) { flushList(); list = { t, items: [] }; }
        list.items.push(inline((ul || ol)[1], warn));
        continue;
      }
      if (list && /^\s{2,}\S/.test(raw)) { list.items[list.items.length - 1] = inline(list.items[list.items.length - 1] + " " + line.trim(), warn); continue; }
      if (/^\s*\|.*\|\s*$/.test(line)) warn("A table became plain text.");
      flushList(); flushQuote(); flushQs();
      para.push(line.trim() + (/ {2,}$/.test(line) ? "  " : ""));
    }
    if (fence) blocks.push({ t: "p", text: fence.join("\n") });
    flush();
    return { title: title || (opt.name ? titleOf(opt.name) : ""), blocks: blocks.filter((b) => b.t !== "ul" && b.t !== "ol" && b.t !== "questions" || b.items.length), warnings };
  }

  // Plain text: paragraphs at blank lines, and every line break kept (a poem stays a poem).
  function fromText(text, opt = {}) {
    const blocks = String(text).replace(/^﻿/, "").replace(/\r\n?/g, "\n").split(/\n\s*\n/)
      .map((p) => p.split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").replace(/^\n+|\n+$/g, ""))
      .filter((p) => p.trim()).map((p) => ({ t: "p", text: p }));
    return { title: opt.name ? titleOf(opt.name) : "", blocks, warnings: [] };
  }

  // One file. name: its path inside the cartridge; text: its contents (not needed for a picture).
  function fromFile(name, text) {
    const path = String(name).replace(/\\/g, "/"), base = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
    if (IMAGES.test(path)) return { title: titleOf(path), blocks: [{ t: "image", src: path, alt: titleOf(path) }], warnings: [] };
    if (/\.(md|markdown)$/i.test(path)) return fromMarkdown(text, { base, name: path });
    if (TEXT.test(path)) return fromText(text, { name: path });
    if (/\.html?$/i.test(path)) throw new Error(`${path}: HTML isn't taken. Save it as Markdown or plain text.`);
    if (/\.pdf$/i.test(path)) throw new Error(`${path}: a PDF isn't taken. Export its pages as pictures (PNG or JPEG).`);
    throw new Error(`${path}: only .md, .txt and pictures (.jpg, .png, .webp, .gif) can be pages.`);
  }

  return { fromFile, fromMarkdown, fromText, titleOf, accepts: (name) => IMAGES.test(name) || TEXT.test(name) };
});

if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
  const fs = require("fs"), P = module.exports, out = [];
  for (const f of process.argv.slice(2)) {
    try { out.push(Object.assign({ file: f }, P.fromFile(f, /\.(md|markdown|txt|text)$/i.test(f) ? fs.readFileSync(f, "utf8") : ""))); }
    catch (e) { console.error(e.message); process.exitCode = 1; }
  }
  console.log(JSON.stringify(out, null, 1));
}
