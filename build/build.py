#!/usr/bin/env python3
"""Baut aus den modularen Quellen (src/) die Einzeldatei docs/training.html.

Aufruf:  python -I build/build.py
Die JS-Module werden in alphabetischer Reihenfolge (00-, 05-, 10- ...) eingebettet,
CSS und JS landen in src/template.html an den Markern /*{{CSS}}*/ und /*{{JS}}*/.
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "src", ROOT / "docs"

INDEX_REDIRECT = ('<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=training.html">'
                  '<title>Training</title><a href="training.html">Training öffnen</a>\n')


def read(p):
    return p.read_text(encoding="utf-8")


def build_yoga():
    """docs/yoga.html: gemeinsame Module (Config, Timer, Audio, Speicher/Sync) + src/yoga/*.js."""
    shared = [SRC / "js" / n for n in ("00-config.js", "30-timer.js", "50-audio.js", "60-storage.js")]
    ydir = SRC / "yoga"
    ycfg = ydir / "y01-config.js"
    rest = sorted(f for f in ydir.glob("y*.js") if f != ycfg)
    files = [shared[0], ycfg] + shared[1:] + rest      # y01 muss vor 60-storage geladen werden (Speicherschlüssel)
    css = read(SRC / "css" / "style.css") + read(SRC / "css" / "yoga-body.css") + read(ydir / "style.css")
    js = "\n\n".join("/* ===== %s ===== */\n%s" % (f.name, read(f)) for f in files)
    if "</script>" in js:
        raise SystemExit("JS enthält '</script>'")
    html = read(ydir / "template.html").replace("/*{{CSS}}*/", css).replace("/*{{JS}}*/", js)
    (OUT / "yoga.html").write_text(html, encoding="utf-8")
    print("OK: docs/yoga.html (%d KB, %d Module)" % (len(html.encode("utf-8")) // 1024, len(files)))


def main():
    css = read(SRC / "css" / "style.css") + read(SRC / "css" / "yoga-body.css")
    js_files = sorted((SRC / "js").glob("*.js"))
    # Yoga-Gliederpuppe (Körpermodell + Zeichner) für den wählbaren Animationsstil: vor 40-animation einbinden
    ydir = SRC / "yoga"
    ins = [i for i, f in enumerate(js_files) if f.name == "40-animation.js"][0]
    js_files[ins:ins] = [ydir / "y10-body.js", ydir / "y30-animation.js"]
    js = "\n\n".join("/* ===== %s ===== */\n%s" % (f.name, read(f)) for f in js_files)
    html = read(SRC / "template.html")
    if "</script>" in js:
        raise SystemExit("JS enthält '</script>' – bitte als '<\\/script>' schreiben")
    html = html.replace("/*{{CSS}}*/", css).replace("/*{{JS}}*/", js)
    OUT.mkdir(exist_ok=True)
    (OUT / "training.html").write_text(html, encoding="utf-8")
    (OUT / "index.html").write_text(INDEX_REDIRECT, encoding="utf-8")
    print("OK: docs/training.html (%d KB, %d Module)" % (len(html.encode("utf-8")) // 1024, len(js_files)))
    if (SRC / "yoga").exists():
        build_yoga()


if __name__ == "__main__":
    main()
