# Verger

One step at a time.

Verger is a player for sequences. A sequence (a "disc") is one zip file: a
30-day meditation, a 90-day course, a stack of documents to review in order.
Load the disc and Verger walks you through it, one step at a time, always
showing where you are and what this step needs.

- **The player is public. Discs are private.** Verger is a single web page with
  no server and no account. A disc is read on your phone and kept there, in the
  browser's own storage. Nothing you load is ever uploaded.
- **Works offline** once opened, and plays audio with the screen locked.
- **Each phone keeps its own place**, so several people can work through the
  same disc at their own pace.

## Use it on an iPhone

1. Open Verger in Safari.
2. Share, then **Add to Home Screen**. (Safari clears a website's storage after
   a week without a visit. A Home Screen app keeps it.)
3. Open it from the Home Screen and tap **Load a disc**. Pick the zip from Files
   (iCloud Drive works well).

To add a recording later, tap **Discs**, then **Recordings**, and pick the
audio files. A file is matched to its step when its name contains the step's id
(for example `day-07_final.mp3` fills step `day-07`).

Loading a newer version of the same disc (same `id`) keeps your place and any
recordings you added.

To carry on another device: **Discs**, then **Move to another device**, then
**Send my place** (AirDrop works well). On the new device tap **Load a disc** and
pick the disc and the place file together. Recordings you added stay on each
device, so add them again there. No server is involved.

## Make a disc

See [FORMAT.md](FORMAT.md). The sample disc in `samples/` is built by
`python3 tools/make_sample.py` and is a good place to start.

## Run it locally

Any static file server works:

    python3 -m http.server 8000

Then open http://localhost:8000. Tests use Playwright with Chrome:
`node test/phone.test.js` (see the top of that file for its arguments).

## License

MIT. See [LICENSE](LICENSE).
