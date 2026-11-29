/* ==========================================================================
   y40-speech.js  –  Sprachausgabe (Web Speech API, eingebaute Gerätestimme)
   speak(text, {low:true})  low = unwichtig (Atemwörter): wird übersprungen, wenn gerade gesprochen wird.
   Normale Texte unterbrechen die laufende Ausgabe, damit Sprache und Bild synchron bleiben.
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

  function pick() {
    if (!voices.length) load();
    const want = get(K, '');
    return voices.filter(v => v.voiceURI === want)[0] || voices.filter(v => /de-DE|de_DE/i.test(v.lang) && v.localService)[0] || voices[0] || null;
  }
  function make(text) {
    const u = new SpeechSynthesisUtterance(text), v = pick();
    u.lang = v ? v.lang : 'de-DE'; if (v) u.voice = v;
    u.rate = parseFloat(get(KR, '0.9')) || 0.9; u.pitch = 1; u.volume = 1;
    u.onstart = () => { lastEvent = 'spricht'; unlocked = true; };
    u.onend = () => { lastEvent = 'fertig'; const i = keep.indexOf(u); if (i >= 0) keep.splice(i, 1); };
    u.onerror = e => { lastEvent = 'Fehler: ' + (e && e.error || '?'); const i = keep.indexOf(u); if (i >= 0) keep.splice(i, 1); };
    keep.push(u); if (keep.length > 8) keep.shift();
    last = u; return u;
  }
  function now(text) {
    try { if (ss.paused) ss.resume(); } catch (e) { /* ignorieren */ }
    ss.speak(make(text));
  }
  function speak(text, o) {
    o = o || {};
    if (!ss || !on || !text) return;
    try {
      if (o.low && (ss.speaking || ss.pending)) return;
      clearTimeout(timer);
      if (ss.speaking || ss.pending) { ss.cancel(); timer = setTimeout(() => now(text), 120); } else now(text);
    } catch (e) { lastEvent = 'Ausnahme: ' + e.message; }
  }
  /** Aus der Nutzergeste (Start-Tippen) aufrufen: spricht sofort und hörbar -> iOS gibt die Sprachausgabe frei. */
  function unlock(text) {
    if (!ss) return;
    try { ss.cancel(); if (ss.paused) ss.resume(); ss.speak(make(on && text ? text : 'Los geht’s')); } catch (e) { lastEvent = 'Ausnahme: ' + e.message; }
  }
  return {
    supported: !!ss, voices: () => voices, current: pick,
    speak: speak, unlock: unlock,
    cancel: () => { clearTimeout(timer); try { if (ss) ss.cancel(); } catch (e) { /* ignorieren */ } },
    pause: () => { clearTimeout(timer); try { if (ss) ss.cancel(); } catch (e) { /* ignorieren */ } },  // iOS: pause() hängt oft -> abbrechen
    resume: () => { try { if (ss && ss.paused) ss.resume(); } catch (e) { /* ignorieren */ } },
    isOn: () => on, setOn: v => { on = !!v; put(KE, on ? '1' : '0'); if (!on) try { ss.cancel(); } catch (e) { /* ignorieren */ } },
    rate: () => parseFloat(get(KR, '0.9')) || 0.9, setRate: v => put(KR, v),
    voiceId: () => get(K, ''), setVoice: id => put(K, id),
    /** Diagnose-Text für das Profil. */
    status: () => !ss ? 'Dieser Browser hat keine Sprachausgabe.' :
      'Deutsche Stimmen: ' + voices.length + (pick() ? ' (' + pick().name + ')' : ' – Standardstimme') +
      ' · Letzte Ausgabe: ' + lastEvent + (unlocked ? '' : ' · noch nicht freigeschaltet')
  };
})();
