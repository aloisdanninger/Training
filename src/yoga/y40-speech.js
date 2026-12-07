/* ==========================================================================
   y40-speech.js  –  Sprachausgabe (Web Speech API, eingebaute Gerätestimme)
   speak(text, {low, cut})  low = unwichtig (Atemwörter): wird übersprungen, wenn gerade gesprochen wird.
   cut = Haltungswechsel: unterbricht die laufende Ausgabe (Sprache bleibt synchron zum Bild).
   Andere Hinweise werden angehängt (höchstens einer wartet), damit kein Satz mittendrin abbricht.
   iOS/iPadOS:
     - Die erste Ausgabe muss HÖRBAR aus einer Nutzergeste kommen (stumme/leere Texte schalten nicht frei)
       -> unlock(text) beim Start-Tippen spricht direkt den ersten Satz.
     - Utterances werden festgehalten (sonst räumt Safari sie weg und die Ausgabe bricht ab).
     - Nach cancel() kurz warten, sonst verschluckt iOS die nächste Ausgabe; hängende Queue wird zurückgesetzt.
   status() liefert Diagnose für das Profil ("Stimme testen").
   ========================================================================== */
App.Speech = (function () {
  const ss = window.speechSynthesis, K = 'yoga-voice', KR = 'yoga-speech-rate', KE = 'yoga-speech-on';
  let voices = [], on = true, unlocked = false, last = null, lastEvent = '–', timer = 0;
  const keep = [];
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) { /* ignorieren */ } };
  on = get(KE, '1') !== '0';

  function load() { try { voices = (ss && ss.getVoices() || []).filter(v => /^de/i.test(v.lang)); } catch (e) { voices = []; } }
  if (ss) { load(); try { ss.addEventListener('voiceschanged', load); } catch (e) { ss.onvoiceschanged = load; } }

  /** Qualität einer Stimme: Premium/verbessert vor Standard, Spaßstimmen (Grandpa, Rocko …) ganz hinten. */
  const FUN = /\b(grandpa|grandma|opa|oma|eddy|flo|reed|rocko|sandy|shelley|albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|junior|ralph|fred|kathy)\b/i;
  function score(v) {
    const n = (v.name || '') + ' ' + (v.voiceURI || '');
    let s = 0;
    if (/premium/i.test(n)) s += 40; else if (/enhanced|erweitert|verbessert/i.test(n)) s += 30;
    if (/anna|petra|helena|marlene|vicki|katja|sabine|ilse/i.test(n)) s += 6;   // ruhige Frauenstimmen bevorzugt
    if (/de-DE|de_DE/i.test(v.lang)) s += 3;
    if (v.localService) s += 2;
    if (FUN.test(n)) s -= 100;
    return s;
  }
  function ranked() { if (!voices.length) load(); return voices.slice().sort((a, b) => score(b) - score(a)); }
  const base = v => (v.name || '').replace(/\s*\(.*\)$/, '').trim().toLowerCase();
  /** Gewählte Stimme; eine von Hand gewählte einfache Stimme wird automatisch durch ihre Premium-/verbesserte
      Fassung ersetzt, und durch die beste natürliche Stimme, wenn es bei der Wahl noch keine gab. */
  function pick() {
    const r = ranked(), best = r[0] || null, raw = get(K, ''), sep = raw.lastIndexOf('|');
    const want = sep >= 0 ? raw.slice(0, sep) : raw, hadNatural = sep >= 0 ? raw.slice(sep + 1) === '1' : false;
    const v = r.filter(x => x.voiceURI === want)[0];
    if (!v) return best;
    if (score(v) >= 30) return v;
    const twin = r.filter(x => x !== v && base(x) === base(v) && score(x) >= 30)[0];
    if (twin) return twin;
    if (!hadNatural && best && score(best) >= 30) return best;
    return v;
  }
  const hasNatural = () => ranked().some(v => score(v) >= 30);
  /* Ersatzweg (iPad): Startet eine Ausgabe mit gewählter Stimme nicht, wird ohne Stimmobjekt (nur lang) wiederholt
     und das für diese Sitzung gemerkt. */
  let plain = false, wd = 0;
  function make(text, noVoice) {
    const u = new SpeechSynthesisUtterance(text), v = noVoice || plain ? null : pick();
    u.lang = v ? v.lang : 'de-DE'; if (v) u.voice = v;
    u.rate = parseFloat(get(KR, '0.85')) || 0.85; u.pitch = 1; u.volume = 1;
    u.onstart = () => { u._started = true; clearTimeout(wd); lastEvent = 'spricht' + (v ? '' : ' (Standardstimme)'); unlocked = true; if (!v && noVoice) plain = true; };
    u.onend = () => { lastEvent = 'fertig'; const i = keep.indexOf(u); if (i >= 0) keep.splice(i, 1); };
    u.onerror = e => { lastEvent = 'Fehler: ' + (e && e.error || '?'); const i = keep.indexOf(u); if (i >= 0) keep.splice(i, 1); };
    keep.push(u); if (keep.length > 8) keep.shift();
    last = u; return u;
  }
  function go(text) {
    const u = make(text), busy = ss.speaking || ss.pending;
    ss.speak(u);
    if (busy) return;   // wartet in der Warteschlange -> Start kommt später, kein Wächter
    clearTimeout(wd);
    if (!plain && u.voice) wd = setTimeout(() => {
      if (u._started || last !== u) return;
      lastEvent = 'Stimme startet nicht – Ersatz';
      try { ss.cancel(); } catch (e) { /* ignorieren */ }
      setTimeout(() => { try { ss.speak(make(text, true)); } catch (e) { /* ignorieren */ } }, 120);
    }, 1800);
  }
  function now(text) {
    try { if (ss.paused) ss.resume(); } catch (e) { /* ignorieren */ }
    go(text);
  }
  /* Aufgenommene Stimme (y45) hat Vorrang: mischt sich mit Musik. Fehlt ein Satz, wird er im Musikmodus
     übersprungen (die Gerätestimme würde die Musik stoppen), sonst von der Gerätestimme gesprochen. */
  const rec = () => App.YVoice && App.YVoice.active() ? App.YVoice : null;
  const musicMode = () => !App.Config || App.Config.audioSession !== 'playback';
  function speak(text, o) {
    o = o || {};
    if (!on || !text) return;
    const V = rec();
    if (V) { if (V.has(text)) { V.speak(text, o); return; } if (musicMode()) { lastEvent = 'Satz fehlt in der Aufnahme'; return; } }
    if (!ss) return;
    try {
      const busy = ss.speaking || ss.pending;
      if (o.low && busy) return;
      /* Nur ein Haltungswechsel (cut) unterbricht; andere Hinweise reihen sich ein, damit Sätze ganz ausgesprochen werden */
      if (busy && o.cut) { clearTimeout(timer); ss.cancel(); timer = setTimeout(() => now(text), 120); }
      else if (busy) { if (ss.pending) return; go(text); }
      else now(text);
    } catch (e) { lastEvent = 'Ausnahme: ' + e.message; }
  }
  /** Aus der Nutzergeste (Start-Tippen) aufrufen: spricht sofort und hörbar -> iOS gibt die Sprachausgabe frei. */
  function unlock(text) {
    const V = rec();
    if (V) { V.unlock(); unlocked = true; lastEvent = 'Aufnahme'; speak(on && text ? text : App.YVoice.EXTRA.start, { cut: true }); return; }
    if (!ss) return;
    /* nur abbrechen, wenn wirklich etwas läuft: cancel() direkt vor speak() verschluckt auf dem iPad die Ausgabe */
    try {
      clearTimeout(timer);
      if (ss.speaking || ss.pending) ss.cancel();
      if (ss.paused) ss.resume();
      go(on && text ? text : 'Los geht’s');
    } catch (e) { lastEvent = 'Ausnahme: ' + e.message; }
  }
  return {
    supported: !!ss, voices: ranked, current: pick, quality: v => score(v) >= 30 ? 'natürlich' : FUN.test(v.name || '') ? 'Effektstimme' : 'Standard',
    speak: speak, unlock: unlock,
    cancel: () => { clearTimeout(timer); if (App.YVoice) App.YVoice.stop(); try { if (ss && (ss.speaking || ss.pending)) ss.cancel(); } catch (e) { /* ignorieren */ } },
    pause: () => { clearTimeout(timer); if (App.YVoice) App.YVoice.stop(); try { if (ss && (ss.speaking || ss.pending)) ss.cancel(); } catch (e) { /* ignorieren */ } },  // iOS: pause() hängt oft -> abbrechen
    recorded: () => !!rec(),
    /** Es wird gerade gesprochen (oder steht an) – dann darf die Musik den Audiokanal nicht zurückholen. */
    busy: () => { try { return !!(ss && (ss.speaking || ss.pending)) || !!(App.YVoice && App.YVoice.busy()); } catch (e) { return false; } },
    resume: () => { try { if (ss && ss.paused) ss.resume(); } catch (e) { /* ignorieren */ } },
    isOn: () => on, setOn: v => { on = !!v; put(KE, on ? '1' : '0'); if (!on) try { ss.cancel(); } catch (e) { /* ignorieren */ } },
    rate: () => parseFloat(get(KR, '0.85')) || 0.85, setRate: v => put(KR, v),
    voiceId: () => get(K, '').replace(/\|[01]$/, ''), setVoice: id => put(K, id + '|' + (hasNatural() ? '1' : '0')),
    hasNatural: hasNatural, isNatural: v => !!v && score(v) >= 30,
    /** Diagnose-Text für das Profil. */
    status: () => rec() ? 'Aufgenommene Stimme' + (App.YVoice.name() ? ' (' + App.YVoice.name() + ')' : '') + ' · ' + App.YVoice.count() + ' Ansagen · Letzte Ausgabe: ' + lastEvent + (App.YVoice.error() ? ' · Fehler: ' + App.YVoice.error() : '') :
      !ss ? 'Dieser Browser hat keine Sprachausgabe.' :
      'Deutsche Stimmen: ' + voices.length + (pick() ? ' (' + pick().name + ')' : ' – Standardstimme') +
      ' · Letzte Ausgabe: ' + lastEvent + (unlocked ? '' : ' · noch nicht freigeschaltet') + (plain ? ' · Ersatzweg aktiv' : '')
  };
})();
