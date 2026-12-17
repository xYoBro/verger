// The converter at the door: text, Markdown and pictures become Verger blocks, and nothing else gets in.
//   node test/pages.test.js
const fs = require("fs"), path = require("path"), P = require("../tools/pages.js");
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const known = new Set([...html.matchAll(/case "([a-z]+)"/g)].map((m) => m[1]));
const allKnown = (bs) => bs.every((b) => known.has(b.t));

const md = P.fromFile("pages/02 The map.md", [
  "# The map", "", "Where the party starts.  ", "Second line, same paragraph.", "", "## Places",
  "- The inn", "- The *old* bridge", "  over the river", "", "1. Rest", "2. Go", "",
  "> Our Father, who art in heaven,", "> hallowed be thy name.", "", "? What did you notice?", "? Where next?", "",
  "![The valley](../img/valley.png)", "![From the web](https://example.com/x.png)", "[Back to day 1](step:day-01)", "",
  "Text with <b>tags</b>, `code`, a [link](https://example.com), __strong__ and _soft_.", "", "---", "", "| a | b |", "",
  "```", "raw *line*", "```"].join("\n"));
ok(md.title === "The map", "the first # is the page's title");
const t = md.blocks.map((b) => b.t).join(",");
ok(t === "p,h,ul,ol,prayer,questions,image,link,p,p,p", "each piece becomes one block: " + t);
ok(md.blocks[0].text === "Where the party starts.\nSecond line, same paragraph.", "two trailing spaces break the line");
ok(md.blocks[2].items[1] === "The *old* bridge over the river", "a list item's indented line joins it, italic kept");
ok(md.blocks[4].text === "Our Father, who art in heaven,\nhallowed be thy name.", "a quote is set apart, line by line");
ok(md.blocks[5].items.length === 2, "? lines are questions");
ok(md.blocks[6].src === "img/valley.png" && md.blocks[6].alt === "The valley", "a picture's path is resolved inside the cartridge");
ok(md.blocks[7].to === "step:day-01", "a link to a step stays a link");
ok(md.blocks[8].text === "Text with tags, code, a link, **strong** and *soft*.", "HTML, code and web links become plain words");
ok(md.warnings.some((w) => /HTML/.test(w)) && md.warnings.some((w) => /isn't in the cartridge/.test(w)) && md.warnings.some((w) => /table/.test(w)), "what was changed is said");
ok(allKnown(md.blocks), "every block is one Verger already shows");

const txt = P.fromFile("01 Arrive.txt", "Line one\nline two\n\n\nThird paragraph  \n");
ok(txt.title === "Arrive" && txt.blocks.length === 2 && txt.blocks[0].text === "Line one\nline two", "plain text keeps its line breaks, splits at blank lines");
const img = P.fromFile("photos/03 Night one.JPG");
ok(img.title === "Night one" && img.blocks[0].t === "image" && img.blocks[0].src === "photos/03 Night one.JPG", "a picture is a page of its own");

for (const [f, re] of [["a.html", /HTML isn't taken/], ["b.pdf", /pictures/], ["c.docx", /only \.md/]]) {
  let msg = ""; try { P.fromFile(f, "x"); } catch (e) { msg = e.message; } ok(re.test(msg), f + " is turned away with a reason");
}
const cap = P.fromMarkdown('![The ford](ford.jpg "Where we crossed, *at dawn*")').blocks[0];
ok(cap.t === "image" && cap.caption === "Where we crossed, *at dawn*" && cap.alt === "The ford", "a picture can carry a line under it: its caption");
ok(!("caption" in P.fromMarkdown("![The ford](ford.jpg)").blocks[0]), "with no caption, the block is just as before");
ok(/case "image": return b\.caption \? `<figure/.test(html) && /figcaption>\$\{inline\(b\.caption\)\}/.test(html), "Verger shows the caption under the picture");
ok(P.fromMarkdown("![x](../../etc/passwd.png)").blocks.length === 0, "a path can't climb out of the cartridge");
ok(P.fromMarkdown("").blocks.length === 0 && P.fromMarkdown("# Only a title").title === "Only a title", "empty pages are fine");
console.log(fails ? `${fails} FAILED` : "ALL PASS"); process.exitCode = fails ? 1 : 0;
