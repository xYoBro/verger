# Vision: Sacristan, Verger and cartridges

One person makes something for the people they love, most often by reading it aloud. The
recordings sound good, and the listener is ushered through it one step at a time, offline, for
decades. No server, no account, no searching for files. Words used throughout: **material** is
whatever a cartridge holds, a **recording** is audio and nothing else, a **step** is one unit of it.

Read this before changing any part of the suite. When a change and this page disagree, change
one of them on purpose.

## The parts

| Part | What it is | Who sees it |
|---|---|---|
| **Cartridge** | Any sequenced material, in one zip: `verger.json`, plus recordings, images or pages if it has them. Recordings are optional. A course, a book, a scripture read along a plan, a study, a training program, family recordings, later a game. Format: Verger's `FORMAT.md`. | The listener, through Verger |
| **Verger** | The player. Takes any well-formed cartridge and ushers the listener: what today's step is, what it asks, where they are. A Walkman and its tapes: the player knows nothing about any one cartridge. On a phone it holds many cartridges, grouped by shelf. | The listener |
| **Sacristan** | The studio. Start a new cartridge (words to write and read aloud, a book already recorded, recordings already made, or a training program), shape and edit it on its own page, the director's view, record in short parts, and Finish: it cleans and joins the recordings and packs the cartridge. | The reader only |
| **Sacristy** | The app repository (public, MIT): Sacristan, with Verger inside it as a submodule, and the front page that explains it all (https://xyobro.github.io/sacristy/). | Anyone |
| **The Sacristy folder** | The reader's own data, kept apart from the apps, in one folder of any name in any place: **Studio** (the Inbox, and each cartridge's scripts, plans, recordings, signed record and plain MP3s) and **Cartridges** (the packed cartridges, the one to share). It is the archive, and the only thing to back up besides the repository. | The reader, and whoever they share Cartridges with |

### Boundaries

- **Verger** speaks only in the cartridge's words. Every word a listener reads (Day, Stage,
  Books, prompts, closing lines) comes from the cartridge.
- **Sacristan** reads everything from the cartridge's `cartridge.json`: title, narrator, words,
  prompts, set texts, plan. Its built-in defaults are plain, and anything particular lives in the
  cartridge.
- **Cartridges** carry everything personal: the voice, the names, the beliefs, the dedication. They
  stay with the people they were made for.
- **Verger** stands alone. A listener, often a child, never sees the studio: no screen names it or links
  to it. (The phone test proves it.)
- **The Sacristy folder** is the reader's own. Studio is theirs alone; Cartridges is the part they
  share. No app lives in it, so an app update never touches it.

## Principles

1. **Usher, don't menu.** The next step is always one tap away. No settings menu: how a cartridge
   moves is set by its maker, and the few choices left to a phone sit where they're needed (the
   rest bell, under the ring). When a cartridge is daily, the lock is real: tomorrow's step waits
   for tomorrow. The lock is a speed limit, never a schedule. Ninety days can take a year; nothing
   in the player counts days missed, shows a streak, sets a target date or says "behind". Coming
   back is met with "Welcome back", an open shelf shows one place to start, and a daily nudge is the
   listener's choice (Remind me daily), kept by the phone's own calendar.
2. **Generic apps, personal cartridges.** The test for any change to an app: could a stranger pick
   it up tomorrow and make it their own?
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
10. **Made by hand, and shown to be.** As each take is recorded, Sacristan keeps a signed record of
    how it came to be, packed in the cartridge, so anyone can check that a person read it aloud
    (Verger's How this was made, or the check page). The record only says what happened; as the
    ways of proving it get better, the record grows with them. Every LLM step stays optional, with
    a way to do it by hand beside it, and the guide puts by hand first.

## Designing an experience

A cartridge is material plus everything around it: the path (pace, steps, groups), each step's
one main action (play a recording, Start a walk-through, or Done when there is neither), what
surrounds the step (its aim, a reading, guided moves, questions afterwards, a line to carry,
library pages), and where it sits (its shelf, and how freely a listener moves through a recording).
The shape is designed before anything is recorded or written.

In Sacristan, **+ New cartridge** asks what to start from and sets out the first shape; the
**director's view** shows every step and every piece of it, with the cartridge's own settings under
Name and pace (its shelf, and Moving through: heard straight through the first time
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
put its sections behind two **doors** (a long work: Selections, and Every book in order). Any long
shelf, doors or not, folds each section to one row, so the whole shelf still fits about one screen:
sections group, folds keep it short, doors choose the way in. Examples:

- More sessions of a game campaign join that campaign's section; a new campaign is a new section
  of the same "Game nights" cartridge.
- Everyday family audio goes in one "Home life" shelf, a section per year, items by date.
- A different book read aloud is a new cartridge (rule 3).
- A talk about a reading plan is not part of the plan: new cartridge, or that cartridge's library.

### How new recordings come in

- **Intake in Sacristan.** Recordings dropped in `Studio/Inbox` are listed with their date and
  length. Each is filed by hand (File it…), or sorted with an LLM against the three questions above,
  into an existing cartridge's section or a new cartridge. A recording that holds several things is
  split at its pauses. Originals move to `Inbox/Filed`, copied and checked first.
- **Append without losing places.** Every item and step id is permanent and never reused; new
  recordings get new ids; nothing is renumbered. A daily path only grows at its end. A shelf can
  grow anywhere. Each pack bumps `version`, and Verger keeps places across reloads of the same
  cartridge id.
- **A shelf alone.** "Home life" and "Game nights" are shelves with no daily path; Verger opens on
  the shelf, with each item's date under its name.

## Where it stands (2026-12-17)

**Live**
- Verger: daily and free paths; a shelf beside the path or alone, with its own place per item,
  lists that open it (Favourites, Short reads, Stories), big shelves behind doors with their sections
  folded, and dates on items; dragging around the ring where the cartridge allows it; resuming a
  paused chapter; workouts (one move per screen, timed rests with a bell); pictures for each part of
  a cartridge, in the player and on the lock screen; shelves on the Cartridges tab once a phone holds
  two or more kinds; "Also today" for another cartridge with a step open; "Welcome back" after time
  away; Start here on a shelf not yet played from; Remind me daily (one repeating event in the
  phone's calendar); one back line on every screen; How this was made, which checks a cartridge's
  signed record on the phone.
- Sacristan: + New cartridge for all four kinds; every cartridge on its own page with the same
  outline (How it's built, Name and pace, Pictures, The path, The shelf, The library, Bring in from
  outside, Help); every piece editable and checked before saving, changed parts marked to record
  again; pages written in Sacristan or brought in from `.md`, `.txt` and pictures; the Inbox, with
  words written down on the computer, filing by hand, and sorting, splitting and shaping with an
  LLM; Pictures from Wikimedia Commons (public domain or CC0 only); the signed record of each take;
  Finish and pack.
- The front page, Sacristan's address and the check page on GitHub Pages; the Sacristy folder kept
  apart from the apps.

**Designed, not built**
- Pages from files in the Inbox: a `.md`, `.txt` or picture dropped there becomes a page on the
  shelf, beside the recordings.
- A long page keeps its place: Verger remembers how far down a long text step someone has read,
  from one visit to the next.
- Optionally, Verger marks shelf items added since the listener's last visit.
