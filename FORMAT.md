# The Verger cartridge format, version 1

A cartridge is one **zip file**. At its root is `verger.json`, the manifest. Anything
else in the zip (audio, images, documents) is media, referred to by its path
inside the zip.

    my-course.zip
    ├── verger.json
    ├── audio/day-01.mp3
    └── images/map.png

Zip rules:

- Store audio and images **uncompressed** (zip method "stored"), since they don't
  get smaller. Any file may instead be deflated. Verger copies each file into the
  phone's storage when the cartridge loads. Other compression methods are refused.
- Keep a cartridge under 4 GB (no zip64).
- Folders named `__MACOSX/` are ignored.

## verger.json

```json
{
  "verger": 1,
  "id": "short-pause",
  "title": "A Short Pause",
  "version": "2026-12-08",
  "pace": "daily",
  "seek": "nowhere",
  "words": { "step": "Day", "steps": "Days", "group": "Week", "library": "Notes", "libraryTitle": "A Short Pause" },
  "groups": [ { "id": "w1", "title": "Arriving" } ],
  "steps": [ … ],
  "library": [ … ],
  "end": { "title": "That's the week.", "text": "Every day is still here." }
}
```

| Field | | |
|---|---|---|
| `verger` | required | Always `1` for this version. |
| `id` | required | Letters, digits, `.`, `_` and `-`, starting with a letter or digit. A cartridge with the same id replaces the old one and keeps each phone's place. Change it only for a different cartridge. |
| `title` | required | Shown in Cartridges, at the top of Days, on the lock screen, and over the library and the shelf when they have no title of their own. |
| `version` | | Any string. Shown nowhere yet; useful to you. |
| `pace` | | `daily`: one step a day. A step opens the day after the one before it was done; until then it shows its title and aim and says when it opens ("Day 1 opens tomorrow."), with nothing to play or read ahead. After a step is done, Today shows a line to sit with until tomorrow. The lock is a speed limit, never a schedule: a step waits as long as it takes. Coming back after a day or more with nothing done, Today opens with "Welcome back. Day N is ready." (no count of days, nothing about being behind). `free` (default): every step is open, and the next is shown as **Next**. |
| `seek` | | Whether the listener can drag around the ring to go back and forward, and skip to the next track. `anywhere`: on every step and on the shelf. `shelf`: only on the collection's shelf; a step is heard through. `nowhere`: not at all, not even on the shelf (for a course meant to be heard in order). Default: `shelf` when `pace` is `daily`, `anywhere` when it's `free`. Going back 15 seconds always works, and a step already finished can always be dragged when it's played again, whatever `seek` says: only the first listen is heard through. Where the ring can't be dragged, touching it shows one quiet line, once each time the player opens: "Each day plays straight through the first time. After that, and in Books, you can move around freely." (with the cartridge's own words), on a cartridge with no shelf, or set to `nowhere`, "Each day plays straight through the first time. After that you can move around freely.", or on a shelf set to `nowhere`, "This plays straight through. You can always go back 15 seconds." Whatever `seek` says, picking up a saved place starts 3 seconds early, and so does pressing play after a pause of a minute or more, so the listener finds the thread again. On the shelf, an item of more than one track shows "Stop after this {unit}" under the ring: when that track ends, the place moves to the start of the next one and nothing more plays. |
| `words` | | What this cartridge calls things. Defaults: Step, Steps, Part, Library. `libraryTitle` is the small line above the library list. |
| `groups` | | Optional sections (stages, weeks, chapters), in order. |
| `steps` | required | The sequence, in order. At least one, unless the cartridge is a shelf alone (see Collections). |
| `library` | | Reference pages that sit beside the sequence (set texts, glossary, how-tos). |
| `tracks` | | Recordings that steps play in a row, or that a collection lays out. See Tracks. |
| `collection` | | A free shelf of tracks beside the sequence (the books of a long work, chapters of a book). See Collections. |
| `end` | | What Today shows once every step is done. |
| `pictures` | | Art the cartridge carries, one picture to a book or part, with where each came from. See Pictures. |
| `cover` | | The `id` of the picture for the whole cartridge: shown while anything plays that has no picture of its own. |
| `shelf` | | A word or two for the kind of cartridge, like `Family`, `Stories`, `Training` or `Faith` (see Shelf names). Once a phone holds cartridges on two or more shelves, Cartridges shows the ones begun on top, the rest under their shelf's name (`Other` for none), and finished ones folded into one row. With one shelf or none, it stays one list. |

## Steps

```json
{
  "id": "pause-3",
  "label": "Day 3",
  "short": "3",
  "title": "Read slowly",
  "group": "w1",
  "aim": "Three short lines. Read them more slowly than feels normal.",
  "audio": "audio/pause-3.mp3",
  "minutes": 12,
  "blocks": [ … ],
  "panels": [ … ],
  "links": [ { "text": "Breathing in fours", "to": "library:fours" } ]
}
```

| Field | | |
|---|---|---|
| `id` | required | Unique within the cartridge. Progress is kept by id, so keep ids stable between versions. Loose audio files are matched to steps by id (see below). |
| `label` | | "Day 3". Defaults to `words.step` and the position. |
| `short` | | A few characters shown in the step's dot on the path. Defaults to its position in the cartridge. |
| `title` | required | The step's name. |
| `group` | | A group `id`. Steps without one join the group after them (the last group, if none follows). |
| `aim` | | One or two sentences: what this step is for. |
| `carry` | | On a daily cartridge, the line to sit with until tomorrow once this step is done. If absent, the last question of the step's `after` panel. |
| `audio` | | Path of the step's recording inside the zip. It may be missing from the zip and added later on the phone; until then the step shows **Add recording**. |
| `tracks` | | Instead of `audio`: track ids from the top-level `tracks`, played one after another as one step. |
| `minutes` | | Shown beside Play until the real length is known. |
| `blocks` | | Material shown on the step itself, under the aim. |
| `panels` | | Extra pages for the step, listed as rows under the main action. |
| `links` | | Extra rows pointing at a library page (`library:id`) or another step (`step:id`). |

**The one main action.** If the step has audio, it is **Play**. When the
recording plays to its end, the step is done, and Verger opens the step's
`after` panel if it has one. A step with no audio has a **Done** button, which
opens the `after` panel first when there is one. Any step can be opened from
Days; on a daily cartridge, one not open yet only says when it opens.

### Panels

```json
{
  "id": "read",
  "title": "Reading",
  "hint": "3 lines",
  "heading": "Three lines",
  "after": false,
  "guided": {
    "moves": [["Read", "Once, slowly."], ["Notice", "Which word stays with you?"], ["Rest", "Let it sit."]],
    "dimLast": true,
    "end": "Done"
  },
  "blocks": [ … ]
}
```

- `hint` is the small text at the right of the row.
- `after: true` makes this the step's closing page: the recording opens it when
  it ends (the step already counts as done). For a step with no audio it holds
  the **Done** button. One per step.
- `guided` walks through the panel in moves: a bar for each move, its name and
  one line, with a button to the next. `dimLast` fades the panel's text on the last
  move (for a "rest" or "be quiet" move). `end` labels the final button.

### Workouts and other timed walk-throughs

A panel with `start: true` is the step's main action instead of **Done**: the
step shows **Start** (or **Carry on** if it was left part way that day), the
walk-through runs, and its last button marks the step done and opens the `after`
panel if there is one. Use it for a step that has no recording.

A move can be an object instead of `[name, line]`:

```json
"guided": {
  "advance": "tap",
  "end": "Finish",
  "moves": [
    { "name": "Squat", "line": "Set 1 of 3 · 8 reps · 135 lb", "note": "Brace before you go down." },
    { "name": "Rest", "seconds": 90, "page": "squat-cues" },
    { "name": "Plank", "line": "Hold", "seconds": 60, "advance": "auto" }
  ]
}
```

| Field | | |
|---|---|---|
| `name` | required | Shown in capitals over the move, and on the button that leads to it. |
| `line` | | The one line under the name: sets, reps, weight. |
| `set` | | Small capitals over the name, such as "Set 2 of 3". |
| `figs` | | The numbers to read at arm's length, as `[value, unit]` pairs, such as `[["8", "reps"], ["135", "lb"]]`. Shown big, in place of `line`. Keep `line` too, for older copies of Verger. The Next block shows `set` and `figs` when a move has them, and `line` when it doesn't. |
| `how` | | A short line under the numbers, such as "As many as you can" or "In 0:30 · Left". |
| `note` | | A small line under that. |
| `seconds` | | Makes the move a countdown on a ring, with what comes next under it and a quiet **Skip rest** (or **Done early** on a timed set). A soft bell rings when it runs out. The button that leads to it shows the time ("Rest 1:30"). |
| `page` | | The `id` of another panel on the same step. Its blocks show under the move instead of this panel's own. Until the step is done, the panels named this way, and the start panel, are left off the step's rows; afterwards they all stay under the day. |
| `advance` | | What happens when a countdown runs out: `tap` (default) shows the button to the next move; `auto` goes on by itself. Set it on `guided` for the whole panel, or on a move. |

A walk-through with object moves shows "3 of 24" and a thin bar instead of a
mark per move, so it can be long. One move fills the screen, with one button
that says what it does ("Done · rest 2:00"); the panel's own list of the day folds
away under **The whole workout**. The place in it is kept for the day, so leaving
and coming back carries on at the same move. While it is open the screen is kept
on where the phone allows. The countdown is a sound file made on the phone (quiet,
then the bell), so it keeps time with the screen off. On an iPhone a web page can
ring over music or ring on silent, not both, so a line under the ring lets the
listener choose: **Bell plays over music** (the default; the silent switch mutes
it) or **Bell rings on silent too** (it stops music from another app). The choice
is kept on the phone, not in the cartridge. When the time is up the screen gives
one soft flash, and a phone that can buzz (Android) buzzes; an iPhone can't be
made to buzz from a web page.

Older Verger builds still open a workout cartridge: they show its panels as rows
and the day's **Done** button, but the walk-through itself needs a build that
knows `start`.

## Tracks

When one recording serves more than one place (a chapter heard on a day of the
year and again on the shelf of its book), list it once in `tracks` and point to it
by id:

```json
"tracks": [ { "id": "MD-01-001", "src": "audio/MD-01-001.mp3", "title": "Moby-Dick 1", "seconds": 412.3 } ]
```

| Field | | |
|---|---|---|
| `id` | required | Unique among tracks. Loose audio files are matched to tracks by id, like steps. |
| `src` | required | Path of the recording inside the zip. |
| `title` | | Shown in the player while it plays ("Moby-Dick 2 · 2 of 3"). Defaults to the id. |
| `seconds` | | Its length. Give it: a step's place across several tracks is one number of seconds, and Verger uses these to find the track and the point to resume at. |
| `unit` | | The chapter (or other whole) it is part of, when one is recorded in more than one track ("Moby-Dick 32" on both halves). The shelf counts tracks that share a `unit` once, and counts it heard when every part is. Leave it off a track that is a whole chapter by itself. |

A step with `tracks` plays them in order with no gap and no tap between them, also
with the screen off, and counts as done when the last one ends. The ring and the time
left cover the whole step. There is no skipping on the daily path.

## Collections

A collection is a shelf that sits beside the sequence and is never locked: any item,
any time, even on a `daily` cartridge. It gets its own tab, named by `word`.

```json
"collection": { "word": "Books", "title": "Every book, any time", "unit": "chapter", "units": "chapters",
  "sections": [ { "title": "The Pentateuch", "items": [
    { "id": "MD-B01", "title": "Moby-Dick", "tracks": ["MD-01-001", "MD-01-002"], "note": "" } ] } ] }
```

The tab lists the sections and their items, each with how much of it has been heard.
It opens with **Continue** and the item and track last playing. Until anything has been played
from the shelf, it opens instead with **Start here** (the first item of the first section, so put
the best way in first) and, on a short shelf, folds the rest under **Choose another**; steps heard on the daily path
don't count. An item's page has
**Play** (or **Resume** where it was left) and its tracks, each playable from there;
heard ones are ticked. Playing an item goes on through its tracks with a Next button,
and next and previous on the lock screen, where `seek` lets the listener move. Each item keeps its own place, apart from
the daily path, and a track counts as heard wherever it was heard. `note` shows on
the item's page (for example, which chapter isn't recorded). `date` (`2026-12-10`, `2026-12` or
`2026`) shows in words under the item's title, on the shelf and on its page ("December 10, 2026"); on the
Start here and Continue card it takes the place of a track title that only repeats the item's.

**A shelf alone.** A cartridge can be a collection with no steps at all (family recordings in sections by
year, a set of talks): leave `steps` out, or empty, and give the collection at least one item. It opens on
its shelf, with no Today and no steps tab, only the shelf, the library if it has one, and Cartridges. On
the Cartridges list it says where it carries on ("Continue: First snow") or where it begins, and it is
never listed as finished.

**Shelf words.** The *shelf* is everything in `collection`: items that play any time, never locked.
A *section* is a heading that groups items (a year, a campaign, a book of a series). A *fold* is how a
long shelf shows on the phone: each section is one row with how many it holds, and opens with a tap.
A *door* is a switch at the top of a big shelf between two or more ways into it. Sections group,
folds keep a long shelf to about one screen, doors choose. Folding needs nothing set: Verger folds a
shelf by itself when it holds more than 12 items in two or more named sections, and shows a short
shelf whole. Doors are set by the cartridge, and a shelf behind doors always folds.

**Folding.** On a long shelf without doors, the tab shows Start here or Continue, then every section
folded, each counted in the collection's `unit`/`units` words ("8 recordings"). Choose another isn't
shown, since the folded sections already fit about one screen. Sections open closed, and an untitled
section's items stay in view. One section, or 12 items or fewer, is one plain list, as above.

A big shelf can stand behind **doors**: two or more ways into it, such as chosen readings and
every book in order. Name them in `doors`, and give each section the `door` it stands behind:

```json
"doors": [ { "id": "sel", "title": "Selections", "item": "reading", "items": "readings" },
           { "id": "books", "title": "Every book", "item": "book", "items": "books" } ],
"sections": [ { "title": "Wisdom", "door": "sel", "items": [ … ] }, { "title": "The Pentateuch", "door": "books", "items": [ … ] } ]
```

With two or more doors in use, the tab shows Start here or Continue, then a switch with one button
for each door, then that door's sections, each folded to one row that says how many it holds (in the door's
`item`/`items` words) and opens with a tap. Verger remembers the door last used; sections open closed.
Choose another isn't shown, since the folded sections already fit about one screen. A section that
names no door, or one that isn't there, stands behind the first. With one door or none, the shelf
folds or not by its length, as above.

## Pictures

A cartridge can carry pictures: one for each book of a shelf, part of a course or recording, and one for
the whole cartridge. They show quietly, in five places, so the rest of Verger stays as it is:

- **The player**: the picture of what is playing sits inside the ring, a circle under the play button.
  On a day of several tracks, it changes with each track's picture.
- **The lock screen**: the same picture, in place of Verger's icon.
- **An item's page on the shelf**: the item's picture, whole, at the top, with its title, artist and year under it.
- **Today, only when the picture is new**: the day a book or group brings its picture (Exodus after weeks
  of Genesis), that picture sits whole above the day, centred, with a small line, "Exodus begins". A step's own
  picture shows on its day. Every other day stays text, and the cover alone never shows here. The picture
  takes up to the full width and a third of the screen's height; on a long day or a small phone it gives way,
  down to a fifth, so the play button stays in view. A picture is never shown larger than its own size.
- **The Cartridges screen**: each cartridge's cover, its `square` version, small beside its name.

A picture shown large is never cut: a tall portrait, a wide photo and a square engraving each keep their shape.
Books, Days and every list stay text, so they read like a table of contents.

```json
"pictures": [ { "id": "gen", "src": "pictures/gen.jpg", "square": "pictures/gen-square.jpg",
  "title": "The Great Wave off Kanagawa", "artist": "Katsushika Hokusai", "year": "1831", "focus": [50, 30],
  "source": "https://commons.wikimedia.org/wiki/File:001.The_Creation_of_Light.jpg", "licence": "Public domain" } ],
"cover": "ezra"
```

| Field | | |
|---|---|---|
| `id` | required | Unique among pictures. |
| `src` | required | The picture in the zip (JPEG), about 1200 pixels on its long side. Shown whole on the item's page and on Today. |
| `square` | | A square version (about 600 by 600) for the ring, the lock screen and the cover on the Cartridges screen. Without it, the ring cuts `src` to a square around `focus`, and the lock screen gets `src` as it is. |
| `title`, `artist`, `year` | | The line under the picture on an item's page: "The Great Wave off Kanagawa · Katsushika Hokusai, 1831". |
| `alt` | | What the picture shows, for VoiceOver. Defaults to `title`. |
| `focus` | | `[across, down]`, each 0 to 100: the point to keep in view when the picture is cut to fit. Default `[50, 35]` on the page, the middle in the ring. |
| `source` | required by the check | Where the picture came from: its page (for art, its Wikimedia Commons page) or "Own picture". |
| `licence` | required by the check | Under what terms it may be shared: "Public domain", "CC0" or the like. |

Name a picture with `"picture": "<id>"` on a collection item, a track, a step or a group. What shows:

- on the shelf: the item's picture, then the playing track's, then `cover`;
- on a step: the step's picture, then the playing track's, then its group's, then `cover`.

So a reading plan that gives each track its book's picture shows Moby-Dick while Moby-Dick plays and
Walden when the day turns to Walden. A cartridge with no pictures looks exactly as before. On the
phone, a picture whose file is missing, or a name that points at no picture, is left out. The check makes a missing
file one to fix, and notes a name that points at nothing.
Keep to one artist or one kind of picture in a cartridge, so the pictures belong together.

## Library pages

```json
{ "id": "fours", "title": "Breathing in fours", "cue": false, "blocks": [ … ] }
```

`cue: true` adds a **First letters** switch that reduces each `prayer` block to
the first letter of each word, for learning a text by heart.

## Blocks

All text is plain text. Verger never renders HTML from a cartridge. Inside text,
`**bold**` and `*italic*` work, and a newline breaks the line.

| `t` | Fields | |
|---|---|---|
| `p` | `text` | A paragraph. |
| `lead` | `text` | A larger opening paragraph. |
| `h` | `text` | A small heading. |
| `note` | `text` | Small, quiet text. |
| `source` | `text` | Small text at the end: where it comes from. |
| `prayer` | `text` | A text set apart, to say or learn. |
| `ol`, `ul` | `items` | Numbered or bulleted list of strings. |
| `facts` | `items` | Pairs `[term, text]`. |
| `questions` | `items` | Large, spaced questions for reflection. |
| `passage` | `ref`, `verses` | A reading. `verses` is a list of `[number, text]`; `null` leaves a gap between sections; a `null` number leaves the line unnumbered. |
| `link` | `text`, `to` | `library:id` or `step:id`. |
| `weekday` | `sets`, `today`, `heading` | Material that changes with the day of the week. Each set has `title`, `days` (0 = Sunday … 6 = Saturday), `when` and `items`. Today's set is shown first in a card; `today` is a pattern for its title, with `{}` standing for the set's title. |
| `image` | `src`, `alt`, `caption` (optional) | An image from the zip. A caption is a short line shown under it. |
| `file` | `src`, `title` | A document from the zip (PDF, text), opened on tap. |

Verger ignores blocks it doesn't know, so a cartridge made for a later version still
opens. `tools/check.js` marks such a block as one to fix, since this copy of Verger shows nothing for it.

## Adding media later

Recordings often come after the text. A step can name its `audio` path before
the file exists. On the phone, **Add recording** on a step, **Add recordings** on a shelf item, or the
**Recordings for…** row in Cartridges (shown while any are missing) takes any number of audio
files and files each under the step whose `id` appears in its name (the longest
matching id wins), so `day-07_v2.mp3` fills step `day-07`. Track ids are matched the
same way.

## Made by hand

A cartridge may carry a folder `Made by hand/` with a signed record of how its recordings were made:
`log.jsonl` (one line per take, each signed with the studio's key and tied to the line before it),
`key.txt` (the studio's public key) and `How this was made.txt` (the same record in plain words).
Sacristan writes it as each take is recorded; its README describes each line.

Verger plays the cartridge the same with or without it. When the record is there,
**Cartridges → How {title} was made** (the cartridge's own title, such as How The Bible was made) checks every line and signature on the phone and says what the
record shows and what it can't. Matching each recording to its line needs every file hashed, so that
is done on a computer at xyobro.github.io/sacristy/check.

## What stays on the phone

Cartridges and media are kept in the browser's IndexedDB; progress, positions and
lengths in localStorage, per cartridge id. Nothing is sent anywhere. Removing a cartridge
in Cartridges (Edit, then Remove, then Remove? to confirm) deletes the cartridge and its media on that phone; its
place stays, so loading the cartridge again picks up where it left off.

## Moving your place

**Cartridges**, then **About this cartridge**, then **Move my place to another device**, then **Send my place** makes one small
file, `<cartridge title> - my place.json`, and hands it to the system share sheet
(AirDrop, Messages, Save to Files) or downloads it where sharing files isn't
offered. It holds only progress, never the cartridge. (Its `disc` field is the cartridge's
id; it keeps that name from before cartridges were called cartridges.)

```json
{ "verger-place": 1, "disc": "<cartridge id>", "title": "<cartridge title>",
  "saved": "<ISO time>", "done": { "<step id>": "<YYYY-MM-DD>" },
  "pos": { "<step id>": <seconds> },
  "c": { "heard": { "<track id>": "<YYYY-MM-DD>" }, "at": { "<item id>": { "k": <track index>, "t": <seconds>, "at": <ms time> } }, "last": "<item id>" } }
```

`c` is there only for a cartridge with a collection.

**Load a cartridge** takes cartridges and place files together or one at a time, in
either order. A place for a cartridge that isn't on the device yet waits for it.
Places merge: a step done on either device stays done, and a resume position is
kept only for steps not yet done. On a collection, heard tracks join and each item
keeps whichever place is newer.

## Where you are

Verger always draws your place as a path. Today and the player show the
stretch you're on as dots on a line. Days shows one stage per screen (each
group, or tens of steps for a long cartridge without groups) as a winding trail:
the walked part solid, the rest dotted, the next step ringed. Above it, a small
line with a point for every stage shows the whole sequence and where you are.
Swipe sideways or tap a point to move between stages; Days opens on yours.
Tapping the small path on Today or a step's page opens Days at that stage.
Steps outside any group join the stage after them.
Each stage's trail has its own shape, drawn from the cartridge's id and the stage,
so it looks the same every time and on every phone, and never shifts as you go.
The shape is chosen so no label touches the line or the edge of the screen.

## Where things live

Up to five tabs: **Today** (the next step), the steps (named by the cartridge, e.g. Days),
the collection if the cartridge has one (e.g. Books), the library if it has one, and **Cartridges**. Cartridges is one list of every cartridge
on this device: the one in use first, then the others by when they were last
used, then ones not begun, then finished ones. Each row says what comes next.
Tap a row to switch to that cartridge. Below the list: recordings still missing from
the cartridge in use, **Load a cartridge** and **About this cartridge**. Open About for moving your place, **Remind me daily**, and **How {title} was made**
when the cartridge carries that record.
The reminder is opt-in and needs no server: the listener picks a time and Verger hands the phone
one calendar file (`Verger reminder.ics`) with a single event, named only "Verger", repeating daily
at that time on the phone's own clock, with an alert. The phone's calendar does the reminding,
offline. To change or stop it, edit or delete that event in the calendar. Edit removes a cartridge.
When more than one cartridge is on the device, Today shows the cartridge's title as a
link to Cartridges.

## Shelf names

A shelf is a word or two for the kind of cartridge. Verger takes any name, and sorts the shelves by it. Four are
the starters, and most cartridges fit one of them:

| Shelf | For |
|---|---|
| `Family` | Home life, game nights, recordings of and for the family |
| `Stories` | Books and stories read aloud |
| `Training` | Workouts and other practice of the body |
| `Faith` | Prayer, sacred texts, teaching and readings, in any tradition |

Make a new one when none of these fits, like `Courses` or `Music`. Spell it the same way on every cartridge that
sits on it: "Courses" on one and "Lessons" on the next make two shelves. Sacristan's shelf box helps with this. It
offers the starters and every shelf a cartridge there already sits on, and a new name that differs from one of
them only in capitals or spaces goes onto that one. Keep to a few: a phone with many shelves is harder to read.

