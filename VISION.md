# Vision: Sacristan, Verger and cartridges

One person makes something for the people they love, most often by reading it aloud. The
recordings sound good, and the listener is ushered through it one step at a time, offline, for
decades. No server, no account, no searching for files.

Read this before changing any part of the suite. When a change and this page disagree, change
one of them on purpose.

## The parts

| Part | What it is | Who sees it |
|---|---|---|
| **Cartridge** | Any sequenced experience, in one zip: `verger.json`, plus recordings, images or documents if it has them. Audio is optional. A course, a book, a scripture read along a plan, a study, family recordings, later a game. Format: Verger's `FORMAT.md`. | The listener, through Verger |
| **Verger** | The player. Takes any well-formed cartridge and ushers the listener: what today's step is, what it asks, where they are. A Walkman and its tapes: the player knows nothing about any one cartridge. | The listener |
| **Sacristan** | The studio. The reader records in short parts, Finish cleans and joins them, Pack writes the cartridge. One voice, one mic, one button to finish. | The reader only |
| **Sacristy** | The app repository: Sacristan, with Verger inside it as a submodule, and the guide to how it all fits. Published as web pages; nothing personal in it. | Anyone |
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

1. **Usher, don't menu.** The next step is always one tap away. No settings. When a cartridge is
   daily, the lock is real: tomorrow's step waits for tomorrow.
2. **Generic apps, personal cartridges.** The test for any change to an app: could a stranger use
   it tomorrow without seeing anything of ours?
3. **Offline and private.** Nothing is uploaded. Each device keeps its own place, and a place moves
   between devices as a small file.
4. **Built for twenty years.** Open formats only (zip, JSON, MP3). The player is one HTML file, served
   from its own address and kept in every copy of the repository. Every cartridge also exists as plain numbered MP3s that play anywhere.
   Backups follow 3-2-1.
5. **Quality you don't notice.** Level, gentle de-essing, joins inside silences over the room's own
   tone, so a day never sounds stitched. Never cut into the voice to remove noise.
6. **Dummy-proof and documented.** One place to start. Nothing to hunt for. The guide in the Sacristy
   repository is updated whenever the system changes, so anyone (the reader after a break included) can pick it back up.
7. **One format in the player; converters at the door.** Verger reads only `verger.json`. Text
   (`.md`, `.txt`) and pictures are converted into its blocks before packing (`tools/pages.js`);
   a PDF comes in as pictures of its pages; HTML never comes in. A new kind of input means a new
   converter, never a change to the player.
8. **Old cartridges keep working.** A format change only adds. Ids never change, so places survive
   every rebuild.

## Designing an experience

A cartridge is content plus everything around it: the path (pace, steps, groups), each step's one
main action (play a recording, or Done when there is none), and what surrounds the step (its aim, a
reading, guided moves, questions afterwards, a line to carry, library pages, a shelf). The shape
is designed before anything is recorded or written. Verger's `DESIGN.md` holds the layers, five
patterns (daily course, reading plan, book, study, archive), the brief to answer, and a two-pass
prompt that has an LLM propose the design and then write `verger.json`. Sacristan reads the same
shape from each cartridge's settings, so a recorded cartridge is designed the same way.

## Not goals

- A recording studio or editor: no multitrack, music beds or effects racks.
- A service: no accounts, sync servers, store, analytics or ads.
- Making cartridges in Verger: the player only plays.
- Branching stories, for now. Games will come as an addition to the format, not a new player.

## Joining a cartridge, or starting a new one

A cartridge is **one listening experience**. New recordings join an existing cartridge only when
all three answers are yes:

1. **Same listeners, same reason.** Would the same people open it for the same reason?
2. **Same way through.** Locked days (one a day), a sequence at their own pace, or an open shelf
   (any item, any time).
3. **Same name.** Does the cartridge's title still say what it holds, with the new recordings in it?

Any no means a new cartridge. When unsure, start a new one: two cartridges side by side are easy
to live with, and splitting one later costs listeners their place.

Within a shelf, **sections** do the grouping a new cartridge would otherwise do. Examples:

- More sessions of a game campaign join that campaign's section; a new campaign is a new section
  of the same "Game nights" cartridge.
- Everyday family audio goes in one "Home life" shelf, a section per year, items by date.
- A different book read aloud is a new cartridge (rule 3).
- A talk about a reading plan is not part of the plan: new cartridge, or that cartridge's library.

### What the suite needs for this (design only, not built)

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
  same converter, so recordings, notes and photos sit together on the shelf.
- **A long page keeps its place.** Verger remembers how far down a long text step someone has read.
- **Dates on items.** Recorded date shown on each shelf item, since family audio is found by when.
