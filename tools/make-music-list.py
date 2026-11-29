#!/usr/bin/env python3
"""Erstellt docs/music/manifest.json aus den MP3-Dateien in docs/music/ (Hintergrundmusik der Yoga-App).

Ablauf:
  1. Entspannungsmusik mit einem KI-Musikdienst erzeugen (z. B. Suno, Udio, ElevenLabs Music, Stable Audio)
     und als MP3 nach docs/music/ legen. Prompt-Beispiel:
       "Calm ambient yoga music, soft warm pads, slow, no drums, no vocals, seamless, 60 bpm, 5 minutes"
     Besser ohne Gesang und Schlagzeug; 3-8 Minuten je Stück, 96-128 kbps (klein genug für die App).
  2. python -I tools/make-music-list.py
  3. Neue Dateien und manifest.json committen und pushen.
Der Dateiname (ohne .mp3) wird als Name des Stücks verwendet. Nur zur Nutzung mit passender Lizenz des Dienstes.
"""
import json
import pathlib

OUT = pathlib.Path(__file__).resolve().parent.parent / "docs" / "music"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    tracks = [{"file": p.name, "name": p.stem.replace("_", " ").replace("-", " ")} for p in sorted(OUT.glob("*.mp3"))]
    (OUT / "manifest.json").write_text(json.dumps({"tracks": tracks}, ensure_ascii=False, indent=1), "utf-8")
    mb = sum(p.stat().st_size for p in OUT.glob("*.mp3")) / 1e6
    print("%d Stück(e), %.1f MB -> %s" % (len(tracks), mb, OUT / "manifest.json"))


if __name__ == "__main__":
    main()
