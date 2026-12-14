#!/usr/bin/env python3
"""Build samples/a-short-pause.zip, the small neutral cartridge that ships with Verger.

    python3 tools/make_sample.py

Needs Python 3.8+. Uses ffmpeg for the bell tracks when it's installed
(smaller MP3s), and writes plain WAV files otherwise.
"""
import io, json, math, os, shutil, struct, subprocess, sys, tempfile, wave, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "samples", "a-short-pause.zip")
RATE = 22050


def bell_track(seconds, strikes):
    """A soft bell at each strike time, silence between. Returns 16-bit mono samples."""
    n = int(seconds * RATE)
    buf = [0.0] * n
    for at in strikes:
        start = int(at * RATE)
        for i in range(min(int(7 * RATE), n - start)):
            t = i / RATE
            env = math.exp(-t * 0.9) * min(1.0, t * 200)
            v = (math.sin(2 * math.pi * 528 * t) * 0.55 + math.sin(2 * math.pi * 1320 * t) * 0.18 * math.exp(-t * 2)
                 + math.sin(2 * math.pi * 792 * t) * 0.12)
            buf[start + i] += v * env * 0.35
    return struct.pack("<%dh" % n, *(max(-32767, min(32767, int(x * 32767))) for x in buf))


def encode(samples, tmp, name):
    wav = os.path.join(tmp, name + ".wav")
    with wave.open(wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(samples)
    if shutil.which("ffmpeg"):
        mp3 = os.path.join(tmp, name + ".mp3")
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-codec:a", "libmp3lame", "-b:a", "32k", mp3], check=True)
        return mp3, ".mp3"
    return wav, ".wav"


def manifest(ext):
    return {
        "verger": 1,
        "id": "a-short-pause",
        "title": "A Short Pause",
        "version": "1",
        "pace": "daily",
        "words": {"step": "Day", "steps": "Days", "library": "Notes", "libraryTitle": "A Short Pause"},
        "steps": [
            {"id": "pause-1", "label": "Day 1", "short": "1", "title": "Arrive",
             "aim": "Sit down. Let the bell start and end one quiet minute.",
             "audio": "audio/pause-1" + ext, "minutes": 1,
             "panels": [{"id": "after", "title": "Afterwards", "hint": "1 question", "after": True,
                         "blocks": [{"t": "questions", "items": ["What did you notice first?"]}]}]},
            {"id": "pause-2", "label": "Day 2", "short": "2", "title": "Breathe in fours",
             "aim": "Count four in, four out, until the second bell.",
             "audio": "audio/pause-2" + ext, "minutes": 1,
             "links": [{"text": "Breathing in fours", "to": "library:fours"}]},
            {"id": "pause-3", "label": "Day 3", "short": "3", "title": "Read slowly",
             "aim": "Three short lines. Read them more slowly than feels normal.",
             "panels": [{"id": "read", "title": "Reading", "hint": "3 lines", "heading": "Three lines",
                         "guided": {"moves": [["Read", "Once, slowly."], ["Notice", "Which word stays with you?"], ["Rest", "Let it sit. Nothing to do."]],
                                    "dimLast": True, "end": "Done"},
                         "blocks": [{"t": "passage", "verses": [[1, "The kettle ticks as it cools."], [2, "Outside, a door closes somewhere."], [3, "Nothing here needs you for a minute."]]}]},
                        {"id": "after", "title": "Afterwards", "hint": "1 question", "after": True,
                         "blocks": [{"t": "questions", "items": ["Which word stayed?"]}]}]},
            {"id": "pause-4", "label": "Day 4", "short": "4", "title": "Listen out",
             "aim": "Name three sounds you can hear before the bell rings again.",
             "audio": "audio/pause-4" + ext, "minutes": 1},
            {"id": "pause-5", "label": "Day 5", "short": "5", "title": "Look back",
             "aim": "No recording today. Answer the two questions, then you're done.",
             "panels": [{"id": "after", "title": "Afterwards", "hint": "2 questions", "after": True,
                         "blocks": [{"t": "questions", "items": ["Which day was easiest?", "Where could a minute like this fit tomorrow?"]}]}]},
        ],
        "library": [
            {"id": "fours", "title": "Breathing in fours", "blocks": [
                {"t": "lead", "text": "A steady count gives the mind one small job."},
                {"t": "ol", "items": ["Breathe in for **four**.", "Hold for **four**.", "Breathe out for **four**.", "Hold for **four**, then begin again."]},
                {"t": "p", "text": "If four feels long, use three. The count matters less than keeping it even."}]},
            {"id": "today", "title": "Something for today", "blocks": [
                {"t": "weekday", "today": "{}", "heading": "The week", "sets": [
                    {"title": "Walk without a phone", "days": [1, 4], "when": "Monday, Thursday", "items": ["Ten minutes is enough.", "Notice where your feet land."]},
                    {"title": "Eat one meal slowly", "days": [2, 5], "when": "Tuesday, Friday", "items": ["Put the fork down between bites."]},
                    {"title": "Leave a room tidier", "days": [3, 6], "when": "Wednesday, Saturday", "items": ["One drawer, one shelf, one table."]},
                    {"title": "Rest", "days": [0], "when": "Sunday", "items": ["Nothing to add today."]}]}]},
            {"id": "words", "title": "Words to keep", "cue": True, "blocks": [
                {"t": "p", "text": "Tap **First letters** to practise saying this from memory."},
                {"t": "prayer", "text": "Slow down.\nLook up.\nBegin again."}]},
        ],
        "end": {"title": "That's the week.", "text": "Every day is still here. Open any one from Days."},
    }


def main():
    tmp = tempfile.mkdtemp()
    try:
        tracks = {"pause-1": bell_track(64, [1, 62]), "pause-2": bell_track(64, [1, 62]), "pause-4": bell_track(64, [1, 62])}
        files, ext = {}, ".mp3"
        for sid, s in tracks.items():
            path, ext = encode(s, tmp, sid)
            files["audio/" + sid + ext] = path
        os.makedirs(os.path.dirname(OUT), exist_ok=True)
        with zipfile.ZipFile(OUT, "w") as z:
            z.writestr(zipfile.ZipInfo("verger.json", (2026, 1, 1, 0, 0, 0)), json.dumps(manifest(ext), indent=1, ensure_ascii=False), zipfile.ZIP_DEFLATED)
            for arc, path in files.items():
                info = zipfile.ZipInfo(arc, (2026, 1, 1, 0, 0, 0)); info.compress_type = zipfile.ZIP_STORED
                with open(path, "rb") as f:
                    z.writestr(info, f.read())
        print(f"{os.path.relpath(OUT)}: {os.path.getsize(OUT) // 1024} KB")
    finally:
        shutil.rmtree(tmp)


if __name__ == "__main__":
    main()
