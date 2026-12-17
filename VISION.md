# Vision: Sacristan, Verger and cartridges

One person makes something for the people they love, most often by reading it aloud. The
recordings sound good, and the listener is ushered through it one step at a time, offline, for
decades. No server, no account, no searching for files. Words used throughout: **material** is
whatever a cartridge holds, a **recording** is audio and nothing else, a **step** is one unit of it.
Never "content".

Read this before changing any part of the suite. When a change and this page disagree, change
one of them on purpose.

## The parts

| Part | What it is | Who sees it |
|---|---|---|
| **Cartridge** | Any sequenced material, in one zip: `verger.json`, plus recordings, images or pages if it has them. Recordings are optional. A course, a book, a scripture read along a plan, a study, a training program, family recordings, later a game. Format: Verger's `FORMAT.md`. | The listener, through Verger |
| **Verger** | The player. Takes any well-formed cartridge and ushers the listener: what today's step is, what it asks, where they are. A Walkman and its tapes: the player knows nothing about any one cartridge. On a phone it holds many cartridges, grouped by shelf. | The listener |
| **Sacristan** | The studio. Start a new cartridge (a course, readings or workouts), shape and edit it in the director's view, record in short parts, and Finish: it cleans and joins the recordings and packs the cartridge. | The reader only |
| **Sacristy** | The app repository (public, MIT): Sacristan, with Verger inside it as a submodule, and the front page that explains it all (https://xyobro.github.io/sacristy/). Nothing personal in it. | Anyone |
| **Cartridges** (the folder) | The reader's own data, kept apart from the apps: each packed cartridge at the top, one READ ME, and Sources (each cartridge's scripts, plans, recordings and plain MP3s). It is the archive, and the only thing to back up besides the repository. | The reader |

### Boundaries

- **Verger** names no person, faith, title or cartridge. Every word a listener reads (Day, Stage,
  Books, prompts, closing lines) comes from the cartridge. Its code, docs, samples and tests stay
  fit to publish.
- **Sacristan** names no reader or cartridge in its code or screens. It reads everything from the
  cartridge's `cartridge.json`: title, narrator, words, prompts, prayers, plan. A built-in default
  is neutral; anything particular lives in the cartridge.
- **Cartridges** carry everything personal: the voice, the names, the faith, the dedication. They
  stay private and never go in a public repository.
- **The Cartridges folder** is the reader's own. Its READ ME FIRST may speak to the reader
  personally. No app lives in it, so an app update never touches it.

## Principles

1. **Usher, don't menu.** The next step is always one tap away. No settings menu: how a cartridge
   moves is set by its maker, and the few choices left to a phone sit where they're needed (the
   rest bell, under the ring). When a cartridge is daily, the lock is real: tomorrow's step waits
   for tomorrow. The lock is a speed limit, never a schedule. Ninety days can take a year; nothing
   in the player counts days missed, shows a streak, sets a target date or says "behind". Coming
   back is met with "Welcome back", an open shelf shows one place to start, and a daily nudge is the
   listener's choice (Remind me daily), kept by the phone's own calendar.
2. **Generic apps, personal cartridges.** The test for any change to an app: could a stranger use
   it tomorrow without seeing anything of ours?
3. **Offline and private.** Nothing is uploaded. Each device keeps its own place, and a place moves
   between devices as a small file.
4. **Built for twenty years.** Open formats only (zip, JSON, MP3). The player is one HTML file, served
   from its own address and kept in every copy of the repository. Every cartridge also exists as plain numbered MP3s that play anywhere.
   Backups follow 3-2-1.
5. **Quality you don't notice.** Level, gentle de-essing, joins inside silences over the room's own
   tone, so a day never sounds stitched. Never cut into the voice to remove noise.
6. **Dummy-proof and documented.** One place to start. Nothing to hunt for. The front page in the
   Sacristy repository is updated whenever the system changes, so anyone (the reader after a break
   included) can pick it back up.
7. **Made in Sacristan, start to finish.** Every kind of cartridge can be started from nothing in
   Sacristan, with the app guiding each step, and every part of it can be seen and changed later
   in the director's view. An LLM can help draft, but is never needed. A kind of cartridge
   Sacristan can't start yet is a gap to close, not a reason to edit files by hand.
8. **One format in the player; converters at the door.** Verger reads only `verger.json`. Text
   (`.md`, `.txt`) and pictures are converted into its blocks before packing (`tools/pages.js`);
   a lifting program in Liftoscript is converted into workout steps (`tools/liftoscript.js`);
   a PDF comes in as pictures of its pages; HTML never comes in. A new kind of input means a new
   converter, never a change to the player.
9. **Old cartridges keep working.** A format change only adds. Ids never change, so places survive
   every rebuild.

## Designing an experience

A cartridge is material plus everything around it: the path (pace, steps, groups), each step's
one main action (play a recording, Start a walk-through, or Done when there is neither), what
surrounds the step (its aim, a reading, guided moves, questions afterwards, a line to carry,
library pages), and where it sits (its shelf, and how freely a listener moves through a recording).
The shape is designed before anything is recorded or written.

In Sacristan, **Start a new cartridge** asks what kind (a course, readings or workouts) and sets
out the first shape; the **director's view** shows every step and every piece of it, with the
cartridge's own settings under What it is (its shelf, and Moving through: heard straight through the first time
or free to move). Verger's `DESIGN.md` holds the same thinking on paper: the layers, six patterns
(daily course, reading plan, book, study, workout, archive), the brief to answer, and a two-pass
prompt for an LLM, for when a draft helps.

## Not goals

- A sound editor: no multitrack, music beds or effects racks. Sacristan edits the cartridge, not
  the waveform.
- A service: no accounts, sync servers, store, analytics or ads.
- Making cartridges in Verger: the player only plays.
- Branching stories, for now. Games will come as an addition to the format, not a new player.
- Tracking training. A workout cartridge walks through the day; weights and progression stay
  with the program it came from.

## Joining a cartridge, or starting a new one

A cartridge is **one listening experience**. New recordings join an existing cartridge only when
all three answers are yes:

1. **Same listeners, same reason.** Would the same people open it for the same reason?
2. **Same way through.** Locked days (one a day), a sequence at their own pace, or an open shelf
   (any item, any time).
3. **Same name.** Does the cartridge's title still say what it holds, with the new recordings in it?

Any no means a new cartridge. When unsure, start a new one: two cartridges side by side are easy
to live with, and splitting one later costs listeners their place.

Within a shelf, **sections** do the grouping a new cartridge would otherwise do. A big shelf can
put its sections behind two **doors** (the Bible: Selections, and Every book in order). Any long
shelf, doors or not, folds each section to one row, so the whole shelf still fits about one screen:
sections group, folds keep it short, doors choose the way in. Examples:

- More sessions of a game campaign join that campaign's section; a new campaign is a new section
  of the same "Game nights" cartridge.
- Everyday family audio goes in one "Home life" shelf, a section per year, items by date.
- A different book read aloud is a new cartridge (rule 3).
- A talk about a reading plan is not part of the plan: new cartridge, or that cartridge's library.

### What the suite still needs for this (designed, not built)

- **Intake in Sacristan.** Drop recordings in `Cartridges/Sources/Inbox`. Sacristan lists each with
  its date and length, asks the three questions once per batch, and either files the batch into an
  existing cartridge (into its `Source` and the right section) or starts a new cartridge folder from
  a template (shelf, sequence or daily).
- **Append without losing places.** Every item and step id is permanent and never reused; new
  recordings get new ids; nothing is renumbered. A daily path only grows at its end. A shelf can
  grow anywhere. Each pack bumps `version`. Verger already keeps places across reloads of the same
  cartridge id.
- **Shelf-only cartridges in Verger.** Today a cartridge needs at least one step. "Home life" and
  "Game nights" want a shelf with no daily path, so Verger opens on the shelf when there are no
  steps. Optionally, Verger marks items added since the listener's last visit.
- **Pages from files.** Each `.md`, `.txt` or picture in the batch becomes a page through the
  same converter Sacristan already uses for a step's own pages (`@page`), so recordings, notes and
  photos sit together on the shelf.
- **A long page keeps its place.** Verger remembers how far down a long text step someone has read.
- **Dates on items.** Recorded date shown on each shelf item, since family audio is found by when.

## Where it stands (2026-12-14)

**Live**
- Verger: daily and free paths, a Books shelf with its own place per book, lists that open a shelf
  (Wisdom, Parables, Stories), dragging around the ring where the cartridge allows it, resuming a
  paused chapter, workouts (one move per screen, timed rests with a bell), shelves on the
  Cartridges tab once a phone holds two or more kinds, an "Also today" line for another
  cartridge with a step open, "Welcome back" after time away, Start here on a shelf not yet
  played from, Remind me daily (one repeating event in the phone's calendar), and a big shelf
  behind two doors (Selections, Every book) with its sections folded and chapters counted, not parts.
- Sacristan: Start a new cartridge (a course or workouts), the director's view for courses
  (every piece editable, checked before saving, changed parts marked to record again), Finish and
  pack, pages from `.md`, `.txt` and pictures.
- The front page and Sacristan's address on GitHub Pages; the Cartridges folder kept apart.

**Being built**
- The readings side of the director's view: the plan editor, shelf lists, a new reading cartridge
  from a folder of chapters, and asking an LLM for a draft.

**Designed, not built**
- Intake for new recordings, shelf-only cartridges, a long page keeping its place, dates on shelf
  items (above).
