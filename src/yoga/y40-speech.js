/* ==========================================================================
   y40-speech.js  –  Sprachausgabe (Web Speech API, eingebaute Gerätestimme)
   speak(text, {low:true})  low = unwichtig (Atemwörter): wird übersprungen, wenn gerade gesprochen wird.
   Normale Texte unterbrechen die laufende Ausgabe, damit Sprache und Bild synchron bleiben.
   iOS: erste Ausgabe muss aus einer Nutzergeste kommen -> unlock() beim Start-Tippen.
   ========================================================================== */
App.Speech = (function () {
  const ss = window.speechSynthesis, K = 'yoga-voice', KR = 'yoga-speech-rate', KE = 'yoga-speech-on';
  let voices = [], on = true;
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) { /* ignorieren */ } };
  on = get(KE, '1') !== '0';

  function load() { try { voices = (ss && ss.getVoices() || []).filter(v => /^de/i.test(v.lang)); } catch (e) { voices = []; } }
  if (ss) { load(); try { ss.addEventListener('voiceschanged', load); } catch (e) { ss.onvoiceschanged = load; } }

  function pick() {
    const want = get(K, '');
    return voices.filter(v => v.voiceURI === want)[0] || voices.filter(v => /de-DE|de_DE/i.test(v.lang) && v.localService)[0] || voices[0] || null;
  }
  function speak(text, o) {
    o = o || {};
    if (!ss || !on || !text) return;
    try {
      if (o.low && (ss.speaking || ss.pending)) return;
      const u = new SpeechSynthesisUtterance(text), v = pick();
      u.lang = v ? v.lang : 'de-DE'; if (v) u.voice = v;
      u.rate = parseFloat(get(KR, '0.9')) || 0.9; u.pitch = 1; u.volume = 1;
      if (ss.speaking || ss.pending) { ss.cancel(); setTimeout(() => ss.speak(u), 80); } else ss.speak(u);
    } catch (e) { /* ignorieren */ }
  }
  return {
    supported: !!ss, voices: () => voices, current: pick,
    speak: speak,
    cancel: () => { try { if (ss) ss.cancel(); } catch (e) { /* ignorieren */ } },
    pause: () => { try { if (ss) ss.pause(); } catch (e) { /* ignorieren */ } },
    resume: () => { try { if (ss) ss.resume(); } catch (e) { /* ignorieren */ } },
    /** Stumme Mini-Ausgabe aus der Nutzergeste, schaltet iOS die Sprachausgabe frei. */
    unlock: function () { try { if (ss) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; ss.speak(u); } } catch (e) { /* ignorieren */ } },
    isOn: () => on, setOn: v => { on = !!v; put(KE, on ? '1' : '0'); if (!on) try { ss.cancel(); } catch (e) { /* ignorieren */ } },
    rate: () => parseFloat(get(KR, '0.9')) || 0.9, setRate: v => put(KR, v),
    voiceId: () => get(K, ''), setVoice: id => put(K, id)
  };
})();
