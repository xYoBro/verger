# Designing an experience

A cartridge is any sequence someone is walked through: recordings, readings, a study, a
practice. Recordings are optional. What makes it a cartridge is its **shape**: what moves the
person forward, what each step asks of them, and what surrounds each step. Design the shape first,
then record or write.

The usual way is in Sacristan: **+ New cartridge** asks what to start from (words you write, then read
aloud; a book you've already recorded; recordings you already have; a training program) and sets out a
first shape, and the **director's view** shows every step and every piece of it to change. This page is the thinking behind those screens, and the brief to give an LLM
when a draft helps.

## Three layers

1. **The path.** How the person moves: `pace` (`daily` locks each step until tomorrow; `free`
   opens them all and shows Next), `steps` in order, and `groups` (stages, weeks, parts). A
   `collection` adds a shelf beside the path for things heard any time. A big shelf can stand
   behind two or more `doors` (say chosen readings, and everything in order), its sections folded. A long
   shelf (more than 12 items in two or more named sections) folds by itself, doors or not, so name
   sections well: on the phone the headings are what a listener sees first; a thing
   recorded in pieces gives each piece the same `unit` so it counts once (FORMAT.md, Collections).
2. **The step's one main action.** A recording (**Play**), several recordings in a row
   (`tracks`), a walk-through (**Start**: a panel with `start: true`), or nothing to play (**Done**). One main action per step.
3. **Around the step.** Everything that frames it: the `aim` (why this step), `blocks` on the
   step, `panels` (a reading, a guided set of moves like Read, Stay, Speak, Rest), the `after`
   panel (questions once it's done), `carry` (the line to sit with until tomorrow), the `library`
   (pages returned to: set texts, how-tos, a glossary) and `links` to them.

Every field is in [FORMAT.md](FORMAT.md). Verger ignores what it doesn't know, so a cartridge can
carry more than today's player shows.

## Patterns

Start from the nearest one and change only what the material asks for.

| Pattern | Path | Main action | Around | Fits |
|---|---|---|---|---|
| **Daily course** | `daily`, groups as stages | A recording | Reading panel with guided moves, after questions, carry line, library | A course of practice over weeks |
| **Reading plan** | `daily` + shelf | Tracks (the day's readings) | After panel: guided moves and the day's question | A text read through on a plan, with every book on the shelf |
| **Book** | `free`, groups as parts | Tracks, a chapter each | Little or nothing | A book read aloud |
| **Study** | `free` or `daily` | **Done** (no audio) | Passages, lists, images, files, questions | Reading and reflection without recordings |
| **Workout** | `free`, groups as weeks | **Start**: a walk-through of sets and timed rests | Pages shown during rests, kept under the day afterwards; an after panel if wanted | A training program: what to do and how long to rest (see the recipe below) |
| **Archive** | Shelf only | Tracks | A date and a note per item | Family recordings, game nights (a shelf alone: FORMAT.md, Collections) |

## The brief

Answer these before anything is written. They are also the top of the LLM prompt below.

- **Who and why:** who it's for, and what they should come away with.
- **Pattern:** one of the six above, or what differs from the nearest.
- **Length and pace:** how many steps, how long each, daily or free.
- **Words:** what a step and a group are called (Day, Stage, Session, Chapter).
- **Shelf:** a word or two for its kind, so it sits with its kind once a phone holds many: one of the starters
  (Family, Stories, Training, Faith) or one already in use, and a new one only when none fits (FORMAT.md, Shelf names).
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
| PDF | Not a page: export its pages as pictures, or carry it whole as a `file` block (FORMAT.md, Blocks), which opens on tap | No PDF reader inside Verger, so nothing to keep updated |
| HTML | Never taken: save it as Markdown | A cartridge's page could run code beside other cartridges' places |

The Markdown subset, one piece to one block:

| Write | Becomes |
|---|---|
| `# Title` (the first one) | The page's title |
| `## Heading` | A heading |
| A paragraph (two spaces at a line's end break the line) | A paragraph |
| `- item` or `1. item` | A list |
| `> text` | Text set apart, to say or learn (a poem, a pledge, a prayer) |
| `? question` | Questions for reflection |
| `![words](picture.png)` alone on a line | The picture, from inside the cartridge |
| `![words](picture.png "A line")` alone on a line | The picture, with that line under it |
| `[words](step:id)` or `[words](library:id)` alone on a line | A link to a step or a library page |
| `**bold**`, `*italic*` | Kept |
| Code, tables, web links, HTML tags | Their words only. Code blocks, tables and HTML tags come with a warning |

`tools/pages.js` does the converting (in a browser or with `node tools/pages.js page.md`), and
names the file's title from its name: `02 The map.md` is "The map". A file's number sets its order.

## Recipe: a workout

A workout is a bolt-on. It uses the same steps, panels and guided moves as a course; nothing else
in Verger changes for it, and it never tracks or changes the weights (progression stays wherever the
program came from, such as Liftosaur).

**From a program.** Write the program in Liftoscript (Liftosaur's plain text, or the plain workouts
file below) and let `tools/liftoscript.js` make the steps. Don't write workout moves by hand.

```
# Week 1
## Push
// Pause at the bottom
/// page: Bench cues.md
Bench Press / 3x8 / 95lb / 90s
Plank / 3x1 45s|30s auto
```

- One step per day (`lift-w01-d1`: week 1, day 1), a group per week when there's more than one.
  Ids come from the week and day, so editing a day's exercises keeps its place on the phone.
- `// lines` above an exercise show as its note on the first set; above a day, as the day's aim.
- `/// page: file.md` (hidden from Liftosaur) shows that page during the rests after the exercise,
  and lists it under the day once the workout is done. The page goes through `tools/pages.js` like any other.
- A rest with no time given is 2:00. Timed sets (`45s|30s`) count down; `auto` moves on by itself.
  The whole cartridge can be set to `auto` (move on after every rest) or `tap` (wait for a tap: the default).
- Supersets take one set of each in turn, then rest. Warm-ups come first, with a minute's rest unless given.
- Progression, logging and scripts are left out, with a note saying so.

**The plain workouts file.** `L.toText(...)` writes the program as plain Liftoscript, one exercise a
line, with reuse, repeats and templates written out. It reads back to the same program, so it can be
edited by hand in a text editor if the original program file is ever gone. Only one file is the
source at a time: the program, or the plain file, never both.

**One day, worked through.** `Bench Press / 2x8 / 95lb / 90s` then `Dips / 1x10` gives these moves:

| Move | Shows | Button to it |
|---|---|---|
| Bench Press | Set 1 of 2 · 8 reps · 95 lb, and the note | **Start** on the day |
| Rest | A 1:30 ring; under Next, Bench Press, Set 2 of 2 · 8 reps · 95 lb; the page if one is named | Done · rest 1:30 |
| Bench Press | Set 2 of 2 · 8 reps · 95 lb | Bench Press (after the bell) |
| Rest | A 1:30 ring, "Next: Dips · Set 1 of 1" | Rest 1:30 |
| Dips | Set 1 of 1 · 10 reps | Dips |
| | | **Finish**: the day is done |

## Check it

Sacristan checks a cartridge every time it opens it and before every change it saves. For a packed
cartridge, run `node tools/check.js "A Course.verger.zip"`: Verger's own load check, plus anything a
phone would trip on later. Then load it in Verger (**Load a cartridge**): Verger
refuses a malformed cartridge and says why. Walk the first steps on a phone before sharing it.
A design drafted here goes into Sacristan through the director's view: the steps and pieces, and
under Name and pace the shelf and Moving through (heard straight through the first time, or free to move).
