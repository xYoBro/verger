# Designing an experience

A cartridge is any sequence someone is walked through: recordings, readings, a study, a
practice. Audio is optional. What makes it a cartridge is its **shape**: what moves the person
forward, what each step asks of them, and what surrounds each step. Design the shape first, then
record or write. This page is for a person, and it is also the brief you give an LLM.

## Three layers

1. **The path.** How the person moves: `pace` (`daily` locks each step until tomorrow; `free`
   opens them all and shows Next), `steps` in order, and `groups` (stages, weeks, parts). A
   `collection` adds a shelf beside the path for things heard any time.
2. **The step's one main action.** A recording (**Play**), several recordings in a row
   (`tracks`), or no recording at all (**Done**). One main action per step.
3. **Around the step.** Everything that frames it: the `aim` (why this step), `blocks` on the
   step, `panels` (a reading, a guided set of moves like Read, Stay, Speak, Rest), the `after`
   panel (questions once it's done), `carry` (the line to sit with until tomorrow), the `library`
   (pages returned to: prayers, how-tos, a glossary) and `links` to them.

Every field is in [FORMAT.md](FORMAT.md). Verger ignores what it doesn't know, so a cartridge can
carry more than today's player shows.

## Patterns

Start from the nearest one and change only what the content asks for.

| Pattern | Path | Main action | Around | Fits |
|---|---|---|---|---|
| **Daily course** | `daily`, groups as stages | A recording | Reading panel with guided moves, after questions, carry line, library | A course of practice over weeks |
| **Reading plan** | `daily` + shelf | Tracks (the day's readings) | After panel: guided moves and the day's question | A text read through on a plan, with every book on the shelf |
| **Book** | `free`, groups as parts | Tracks, a chapter each | Little or nothing | A book read aloud |
| **Study** | `free` or `daily` | **Done** (no audio) | Passages, lists, images, files, questions | Reading and reflection without recordings |
| **Archive** | Shelf only | Tracks | A date and a note per item | Family recordings, game nights (needs shelf-only cartridges, not built yet) |

## The brief

Answer these before anything is written. They are also the top of the LLM prompt below.

- **Who and why:** who it's for, and what they should come away with.
- **Pattern:** one of the five above, or what differs from the nearest.
- **Length and pace:** how many steps, how long each, daily or free.
- **Words:** what a step and a group are called (Day, Stage, Session, Chapter).
- **Main action:** recorded, read on screen, or both.
- **Around each step:** what comes before it (aim, a reading), what comes after (questions,
  a line to carry), and what is returned to (library pages).
- **Sources and voice:** what it may quote and from which edition; the tone; what to avoid.

## Have an LLM design it

Paste this into a capable model with [FORMAT.md](FORMAT.md) attached.

```
You are designing a cartridge for Verger, a player that walks a person through a sequence one
step at a time. The attached FORMAT.md is the exact contract; use only fields it describes.

THE BRIEF
(paste the answers from "The brief")

Work in two passes, and stop after the first for my answer.

PASS 1, the design (one page):
- The pattern, and anything that differs from it.
- The path: pace, groups with names, the number of steps in each.
- The words object.
- What surrounds a step: which panels, which guided moves, what the after panel asks, the carry
  line, the library pages.
- Two steps written out in full as JSON (the first, and one from the middle).
- Anything in the brief that is unclear or contradicts itself.

PASS 2, after I approve the design: the whole verger.json.

Rules:
- Plain text in every field. No HTML. **bold** and *italic* only.
- ids: short, lowercase, stable (day-01, s2-intro). Never reuse one for something else.
- Only name an audio path or track when it will be recorded; a step with no audio gets Done.
- Quote only from the sources in the brief, word for word, and list every quotation at the end
  so I can check it.
- Keep text short: an aim is one or two sentences, a question is one line.
```

## Formats: what a page can be made from

Verger plays one format, `verger.json`. Everything else is converted before it reaches the player,
so the player never learns a new file type and every old cartridge keeps working. Adding a format
means adding a converter, never changing Verger.

| Bring | It becomes | |
|---|---|---|
| `.md` | Blocks: the subset below | The way to write pages |
| `.txt` | Paragraphs, line breaks kept | Poems, notes, transcripts |
| `.jpg` `.png` `.webp` `.gif` | An image | Photos, maps, scanned pages |
| PDF | Not taken: export its pages as pictures | No PDF reader inside Verger, so nothing to keep updated |
| HTML | Never taken: save it as Markdown | A cartridge's page could run code beside other cartridges' places |

The Markdown subset, one piece to one block:

| Write | Becomes |
|---|---|
| `# Title` (the first one) | The page's title |
| `## Heading` | A heading |
| A paragraph (two spaces at a line's end break the line) | A paragraph |
| `- item` or `1. item` | A list |
| `> text` | Text set apart, to say or learn (a prayer, a verse) |
| `? question` | Questions for reflection |
| `![words](picture.png)` alone on a line | The picture, from inside the cartridge |
| `[words](step:id)` or `[words](library:id)` alone on a line | A link to a step or a library page |
| `**bold**`, `*italic*` | Kept |
| Code, tables, web links, HTML tags | Their words only, with a warning |

`tools/pages.js` does the converting (in a browser or with `node tools/pages.js page.md`), and
names the file's title from its name: `02 The map.md` is "The map". A file's number sets its order.

## Check it

Zip `verger.json` with any media at the zip's root and load it in Verger (**Load a cartridge**).
Verger refuses a malformed cartridge and says why. Walk the first steps on a phone before
sharing it. A cartridge made in a studio app gets the same shape from that app's settings,
so design it here first and set those settings to match.
