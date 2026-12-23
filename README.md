<h1 align="center">Verger</h1>

<p align="center"><b>One step at a time.</b></p>

<p align="center">
  <img src="docs/today.png" width="300"
       alt="Verger on a phone: Day 1 of a short course, with one line on what the day is for and a round play button.">
</p>

<p align="center">
  <a href="https://xyobro.github.io/verger/"><b>Open Verger</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/xYoBro/sacristy">Sacristy, the studio that makes cartridges</a>
  &nbsp;·&nbsp;
  <a href="VISION.md">What it's for</a>
</p>

<br>

Verger is a player for sequences. A sequence (a "cartridge") is one zip file: a
30-day meditation, a 90-day course, a stack of documents to review in order.
Load the cartridge and Verger walks you through it, one step at a time, always
showing where you are and what this step needs.

- **The player is public. Cartridges are private.** Verger is a single web page with
  no server and no account. A cartridge is read on your phone and kept there, in the
  browser's own storage. Nothing you load is ever uploaded.
- **Works offline** once opened, and plays audio with the screen locked.
- **Each phone keeps its own place**, so several people can work through the
  same cartridge at their own pace.
- **Easy to come back to.** Missing days is fine: the next step simply waits, and Today says
  "Welcome back" with no count of days. **Remind me daily** (under Cartridges → About this cartridge) puts one repeating
  event in the phone's own calendar, so a nudge comes with no server. A shelf nothing has been
  played from opens on one **Start here**.
- **A shelf beside the path.** A cartridge can also lay its recordings out as an
  open shelf (a series' books, a book's chapters) that plays any time, even when the
  daily path is locked, and remembers each item's place. A cartridge can also be a shelf
  alone (family recordings by year, say), with each item's date under its name. A long shelf
  (more than 12 items in two or more sections) folds each section to one row with how many it
  holds; a big one can stand behind doors, a switch between ways in (a long work: Selections, Every book).
- **Never lost.** Every screen below the tabs has one back line at its top that names where it goes and
  goes there: the screen you came from, or, opened fresh, the place the screen belongs. The phone's own
  Back agrees with it. Coming back puts you where you were (how far down a list, which stage of the
  days, which move of a guided reading), and the tab you came from stays lit.

## Use it on an iPhone

1. Open Verger in Safari.
2. Share, then **Add to Home Screen**. (Safari clears a website's storage after
   a week without a visit. A Home Screen app keeps it.)
3. Open it from the Home Screen and tap **Load a cartridge**. Pick the zip from Files
   (iCloud Drive works well).

To add a recording later, tap **Cartridges**, then the **Recordings** row (it shows
while any are missing), and pick the audio files. A file is matched to its step when its name contains the step's id
(for example `day-07_final.mp3` fills step `day-07`).

Loading a newer version of the same cartridge (same `id`) keeps your place and any
recordings you added.

Loading an update never sends anyone back: a day that's done stays done and tomorrow's stays locked, even if its recording was read again, its words changed, or days were added around it. Verger matches days, books and chapters by their ids. Only a paused moment depends on the sound: if that recording was read again, it starts from its beginning; the same reading finished again keeps the moment. A separate cartridge ID starts fresh.

File-backed copies keep separate bookmarks. When a new ZIP opens, Verger can copy matching progress from the last opened edition. This uses a small local index of IDs and ZIP directory facts, without storing the media. Older file bookmarks without this index need an exact continuity match or reopening the earlier ZIP first. Sacristan can include an optional fingerprint of MP3 frames to distinguish a metadata edit from a new recording. It conveys no proof of authorship.

To carry on another device: **Cartridges**, then **About this cartridge**, then **Move my place to another device**, then
**Send my place** (AirDrop works well). On the new device tap **Load a cartridge** and
pick the cartridge and the place file together. Recordings you added stay on each
device, so add them again there. No server is involved.

## Cartridge details and journeys

Open Cartridges, then Cartridge details and journeys. Check the version, recording count and size of the imported media. Start a new journey, then Start again, to save the current one on this device. Select a dated entry to resume it. Send my place exports the active journey, including the scroll position on long pages. Start a separate journey before importing another place if you want to keep them apart.

A replacement ZIP is checked and staged locally before switching editions. Keep enough free space for a second copy while loading. If a file is damaged, get a fresh ZIP. The earlier edition stays installed.

## Keeping it for years

Verger is built to outlast its maker. Nothing it needs lives on a server.

- **The player is one HTML file.** Keep a copy of this repository (or its zip)
  beside your cartridges. If the web address ever goes away, open `index.html` from
  that copy in a browser, or put it on any static host. An installed Home Screen
  app keeps opening the copy it already has.
- **A cartridge is a plain zip:** `verger.json` (text, described in
  [FORMAT.md](FORMAT.md)) and ordinary MP3s and images. Anyone can open it,
  read it or rebuild it without Verger.
- **Keep the cartridges where they're backed up** (iCloud Drive, a drive in a
  drawer). The phone's copy is a convenience, not the archive.
- **A place is a small file.** **Send my place** now and then keeps a backup of
  how far someone has come.

## Make a cartridge

Design its shape first with [DESIGN.md](DESIGN.md) (patterns, a brief, and a prompt for an LLM), then
write it to [FORMAT.md](FORMAT.md). The sample cartridge in `samples/` is built by
`python3 tools/make_sample.py` and is a good place to start.

## For people working on the code

*Optional. None of this is needed to play a cartridge.*

<details>
<summary><b>Run it locally, and every test</b></summary>

### Run it locally

Any static file server works:

    python3 -m http.server 8000

Then open http://localhost:8000.

**Every test, in one go:** `npm ci --ignore-scripts`, then `CHROME=/path/to/chrome node test/all.js` (about a minute).
GitHub runs the same on every push, and publishes `main` only when it's green (`.github/workflows/publish.yml`; it needs
Settings › Pages › Source set to GitHub Actions). `test/all.js` lists each test and how many checks it must pass, so one
that quietly stops checking fails too.

**What's kept for offline:** `sw.js` keeps the player itself, and only the real one, whole. A network's sign-in page, an
error, a redirect or a page cut short never replaces it, and a network that goes quiet is waited for three seconds, no
more. When a file listed in it changes, change its `VERSION`. `test/offline.test.js` tries each of those in real Chrome.

#### The one cartridge check

`node tools/check.js "A Course.verger.zip"` runs Verger's own load check (read out of `index.html`, so the
two never drift apart) and then everything a phone would only find later: blocks Verger can't show, links and
pages that go nowhere, pictures missing from the zip. Every cartridge passes it before it is handed to a phone;
Sacristan's cartridge tests run it on every cartridge. Its test: `node test/check.test.js`.

#### The look lock

`node test/look.test.js` photographs every screen (46) of a 90-day-style course and a book-a-year reading plan
(made from `test/fixtures.js`) and compares them with the approved pictures in `test/look/`.
If anything on those screens changes, even by a pixel or a word, it fails, puts the new pictures in
`test/look/new/` and lists the changed words. Run it before and after every change to Verger. Only the
owner approves a new look, with `node test/look.test.js --approve` (`--words` compares the words alone, where fonts differ); a change that adds a new kind of
cartridge must leave every one of these screens exactly as it was.

`node test/keepup.test.js` (plain DOM) checks the welcome line after time away and only then, Start here on an
unplayed shelf, and the daily reminder's calendar file.

`node test/doors.test.js` (plain DOM) checks a shelf behind two doors: the switch and the door it remembers,
sections folded with their counts, chapters recorded in parts counted once, and a shelf without doors left as it was.

`node test/shelfalone.test.js` (plain DOM) checks a cartridge that is a shelf alone: it passes the check, opens on its
shelf with no Today or steps tab, shows each item's date, and says on Cartridges where it begins or carries on. It
also checks folding: a long shelf with no doors folds its sections with their counts, and a short one stays whole.

`node test/replay.test.js` (plain DOM) checks hearing a finished day again: it can be dragged, it keeps the day it was
first finished, and it doesn't hold back the day that's open today.

`node test/made.test.js index.html` (plain DOM) checks How this was made: the line on Cartridges shows only when
the cartridge carries a signed record, the page checks every line and signature on the phone and says so in plain
words, and a changed or missing line is caught and named.

`node test/nav.test.js` (real Chrome) checks getting around: each back line names the screen it lands on, the
phone's Back agrees, coming back keeps your place on a screen, the lit tab, removing the cartridge in use, a place
file waiting, and the workout bell on arrival and mid-rest.

`node test/workout.test.js` walks through a workout cartridge (sets, timed rests on tap and on auto, a page
during a rest, carrying on, finishing).

`node test/pictures.test.js` (real Chrome) checks a cartridge with pictures: a book's picture at the top of its
page, the round picture in the player and on the lock screen, the cartridge's own picture as the fallback, and a
cartridge without pictures looking exactly as before. `SHOTS=folder` saves its pictures of those screens.

</details>

## License

MIT. See [LICENSE](LICENSE).

Free, and always will be. If it helped you and you'd like to say thanks, [a tip on Ko-fi](https://ko-fi.com/xyobro) helps pay for the tools it's built with.
