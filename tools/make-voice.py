#!/usr/bin/env python3
"""Nimmt alle Ansagen der Yoga-App mit einer natürlichen Cloud-Stimme auf (OpenAI-kompatibles /audio/speech).

Warum: Auf iPhone/iPad stoppt die eingebaute Sprachausgabe laufende Musik. Aufgenommene MP3s spielt die App
über WebAudio ab – das mischt sich mit Spotify/Apple Music.

Ablauf:
  1. python -I build/build.py                       (aktuelle docs/yoga.html)
  2. python -I tools/make-voice.py --dry-run        (zeigt Anzahl Sätze, Zeichen, ungefähre Kosten)
  3. python -I tools/make-voice.py --try-voices     (Hörproben verschiedener Stimmen nach tools/voice-samples/)
  4. python -I tools/make-voice.py --voice coral    (alle fehlenden Sätze aufnehmen -> docs/voice/)

Der API-Schlüssel kommt aus einer Umgebungsvariable (Standard OPENAI_API_KEY), nie von der Kommandozeile.
Bereits vorhandene Dateien werden nicht neu aufgenommen (außer mit --force). --prune löscht nicht mehr benötigte.
Keine Abhängigkeiten außer Python 3.8+ und Edge/Chrome (zum Auslesen der Sätze aus der App).
"""
import argparse
import html
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = (ROOT / "docs" / "yoga.html").as_uri()
OUT = ROOT / "docs" / "voice"
SAMPLES = ROOT / "tools" / "voice-samples"
BROWSERS = [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
            r"C:\Program Files\Google\Chrome\Application\chrome.exe"]
INSTRUCTIONS = ("Sprich Deutsch wie eine ruhige, warme Yogalehrerin: langsam, entspannt, freundlich, "
                "mit natürlichen kleinen Pausen. Keine Begeisterung, kein Werbeton. "
                "Auslassungspunkte bedeuten eine kurze, ruhige Pause.")
TRY = ["coral", "sage", "shimmer", "nova", "alloy", "ash", "ballad", "verse"]


def fnv(text):
    """FNV-1a 32 Bit über UTF-8 – identisch mit App.YVoice.hash (y45-voice.js)."""
    h = 0x811C9DC5
    for b in text.encode("utf-8"):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return "%08x" % h


def texts():
    br = next((b for b in BROWSERS if pathlib.Path(b).exists()), None)
    if not br:
        raise SystemExit("Kein Edge/Chrome gefunden")
    prof = tempfile.mkdtemp(prefix="yogavoice_")
    r = subprocess.run([br, "--headless=new", "--disable-gpu", "--user-data-dir=" + prof,
                        "--virtual-time-budget=5000", "--dump-dom", PAGE + "#texts"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180)
    m = re.search(r'<pre id="voicetexts"[^>]*>(.*?)</pre>', r.stdout, re.S)
    if not m:
        raise SystemExit("Sätze nicht gefunden – vorher python -I build/build.py ausführen")
    return json.loads(html.unescape(m.group(1)))


# --- MP3-Dauer aus den Frame-Köpfen (MPEG-1/2/2.5 Layer III) ---
BR = {1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
      2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]}
SR = {3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000]}


def mp3_seconds(data):
    i, secs = 0, 0.0
    if data[:3] == b"ID3":
        i = 10 + ((data[6] & 0x7F) << 21 | (data[7] & 0x7F) << 14 | (data[8] & 0x7F) << 7 | (data[9] & 0x7F))
    n = len(data)
    while i + 4 <= n:
        if data[i] != 0xFF or (data[i + 1] & 0xE0) != 0xE0:
            i += 1
            continue
        ver, layer = (data[i + 1] >> 3) & 3, (data[i + 1] >> 1) & 3
        bri, sri, pad = data[i + 2] >> 4, (data[i + 2] >> 2) & 3, (data[i + 2] >> 1) & 1
        if ver == 1 or layer != 1 or bri in (0, 15) or sri == 3:
            i += 1
            continue
        rate = SR[ver][sri]
        kbps = BR[1 if ver == 3 else 2][bri]
        spf = 1152 if ver == 3 else 576
        size = (144 if ver == 3 else 72) * kbps * 1000 // rate + pad
        secs += spf / rate
        i += max(size, 1)
    return round(secs, 2)


def tts(args, key, text, voice):
    body = {"model": args.model, "voice": voice, "input": text, "response_format": "mp3", "speed": args.speed}
    if args.instructions and "tts-1" not in args.model:
        body["instructions"] = args.instructions
    hdr = {"Content-Type": "application/json"}
    if args.auth == "api-key":
        hdr["api-key"] = key
    else:
        hdr["Authorization"] = "Bearer " + key
    for attempt in range(5):
        try:
            req = urllib.request.Request(args.url, data=json.dumps(body).encode("utf-8"), headers=hdr, method="POST")
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            msg = e.read()[:300].decode("utf-8", "replace")
            if e.code in (429, 500, 502, 503, 504) and attempt < 4:
                time.sleep(2 ** attempt * 2)
                continue
            raise SystemExit("HTTP %s: %s" % (e.code, msg))
        except urllib.error.URLError:
            if attempt < 4:
                time.sleep(2 ** attempt * 2)
                continue
            raise


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default="https://api.openai.com/v1/audio/speech")
    ap.add_argument("--key-env", default="OPENAI_API_KEY", help="Name der Umgebungsvariable mit dem Schlüssel")
    ap.add_argument("--auth", choices=["bearer", "api-key"], default="bearer", help="api-key für Azure OpenAI")
    ap.add_argument("--model", default="gpt-4o-mini-tts")
    ap.add_argument("--voice", default="coral")
    ap.add_argument("--speed", type=float, default=0.95)
    ap.add_argument("--instructions", default=INSTRUCTIONS)
    ap.add_argument("--threads", type=int, default=4)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--try-voices", action="store_true", help="Hörproben nach tools/voice-samples/")
    ap.add_argument("--force", action="store_true", help="alles neu aufnehmen (z. B. nach Stimmwechsel)")
    ap.add_argument("--prune", action="store_true", help="nicht mehr benötigte MP3s löschen")
    args = ap.parse_args()

    all_texts = texts()
    chars = sum(len(t) for t in all_texts)
    mf = OUT / "manifest.json"
    man = json.loads(mf.read_text("utf-8")) if mf.exists() else {"files": {}}
    if man.get("voice") != args.voice and man.get("files") and not args.force and not args.try_voices and not args.dry_run:
        raise SystemExit("Vorhandene Aufnahmen sind mit Stimme '%s' – für einen Wechsel --force angeben" % man.get("voice"))
    todo = [t for t in all_texts if args.force or not (OUT / (fnv(t) + ".mp3")).exists()]
    print("%d Sätze, %d Zeichen gesamt; aufzunehmen: %d (%d Zeichen)" % (len(all_texts), chars, len(todo), sum(len(t) for t in todo)))
    if args.dry_run:
        print("Kosten grob: gpt-4o-mini-tts ca. 0,015 $/1000 Zeichen -> ca. %.2f $" % (sum(len(t) for t in todo) / 1000 * 0.015))
        return
    key = os.environ.get(args.key_env)
    if not key:
        raise SystemExit("Umgebungsvariable %s ist leer" % args.key_env)

    if args.try_voices:
        SAMPLES.mkdir(parents=True, exist_ok=True)
        sample = ("Komm in den herabschauenden Hund. Schiebe die Hüften nach hinten oben … "
                  "und atme ruhig ein … und aus. Achte darauf: Die Schultern bleiben weg von den Ohren.")
        for v in TRY:
            try:
                (SAMPLES / (v + ".mp3")).write_bytes(tts(args, key, sample, v))
                print("Probe:", SAMPLES / (v + ".mp3"))
            except SystemExit as e:
                print(v, "->", e)
        return

    OUT.mkdir(parents=True, exist_ok=True)
    files = {} if args.force else dict(man.get("files", {}))
    lock, done = threading.Lock(), [0]

    def one(t):
        data = tts(args, key, t, args.voice)
        h = fnv(t)
        (OUT / (h + ".mp3")).write_bytes(data)
        with lock:
            files[h] = mp3_seconds(data)
            done[0] += 1
            if done[0] % 25 == 0 or done[0] == len(todo):
                print("  %d/%d" % (done[0], len(todo)))
                save(files, args)

    try:
        with ThreadPoolExecutor(max_workers=args.threads) as ex:
            list(ex.map(one, todo))
    finally:
        # Dauer auch für schon vorhandene Dateien ergänzen
        for t in all_texts:
            h = fnv(t)
            p = OUT / (h + ".mp3")
            if h not in files and p.exists():
                files[h] = mp3_seconds(p.read_bytes())
        save(files, args)

    if args.prune:
        need = {fnv(t) for t in all_texts}
        gone = [p for p in OUT.glob("*.mp3") if p.stem not in need]
        for p in gone:
            p.unlink()
        for h in [h for h in files if h not in need]:
            del files[h]
        save(files, args)
        print("Gelöscht:", len(gone))
    print("Fertig:", len(files), "Ansagen in", OUT)


def save(files, args):
    keep = {h: s for h, s in sorted(files.items()) if (OUT / (h + ".mp3")).exists()}
    (OUT / "manifest.json").write_text(json.dumps({"voice": args.voice, "model": args.model, "files": keep},
                                                  ensure_ascii=False, indent=0), "utf-8")


if __name__ == "__main__":
    main()
