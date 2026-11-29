/* ==========================================================================
   y45-voice.js  –  Aufgenommene Stimme: Ansagen als MP3 (docs/voice/<hash>.mp3), abgespielt über WebAudio
   Warum: Auf iOS stoppt die eingebaute Sprachausgabe (speechSynthesis) laufende Musik (Spotify, Apple Music).
   WebAudio mit Audio-Sitzung 'ambient' mischt sich dagegen darüber – wie die Signaltöne der Kraft-App.
   Die Dateien erzeugt tools/make-voice.py (einmalig, Cloud-Stimme); voice/manifest.json listet sie mit Dauer.
   Ohne Manifest (oder ausgeschaltet) bleibt alles bei der Gerätestimme (y40).
   speak(text, {low, cut}) hat dieselbe Bedeutung wie in y40: low = nur wenn frei, cut = unterbricht, sonst einreihen.
   texts() liefert ALLE Sätze, die die App sprechen kann (für die Aufnahme).
   ========================================================================== */
App.YVoice = (function () {
  const KEY = 'yoga-rec-voice';
  let man = null, ctx = null, master = null, cur = null, pending = null, lastErr = '';
  const raw = new Map(), dec = new Map(), recent = [];
  /** Sätze außerhalb der Abläufe (Profil, Haltungen). */
  const EXTRA = { start: 'Los geht’s', sample: 'So klinge ich. Atme ruhig ein … und wieder aus.', test: 'Guten Morgen. Atme ein und lass mit dem Ausatmen die Schultern sinken.' };

  /** FNV-1a (32 Bit) über die UTF-8-Bytes – identisch in tools/make-voice.py. */
  function hash(text) {
    const b = new TextEncoder().encode(text); let h = 0x811c9dc5;
    for (let i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  const on = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } };
  const has = text => !!(man && man.files && man.files[hash(text)] != null);
  const active = () => !!man && on();

  function load() {
    if (!window.fetch || location.protocol === 'file:') return;
    fetch('voice/manifest.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(m => { if (m && m.files) man = m; }).catch(() => {});
  }
  load();

  function context() {
    try { if (navigator.audioSession) navigator.audioSession.type = (App.Config && App.Config.audioSession) || 'ambient'; } catch (e) { /* optional */ }
    if (!ctx || ctx.state === 'closed') { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination); }
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  }
  /** Aus einer Nutzergeste: Audio freischalten (iOS) – kurzer stiller Puffer. */
  function unlock() {
    try { const c = context(), s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(master); s.start(0); } catch (e) { lastErr = e.message; }
  }

  function fetchRaw(h) {
    if (!raw.has(h)) raw.set(h, fetch('voice/' + h + '.mp3').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).catch(e => { raw.delete(h); lastErr = e.message; return null; }));
    return raw.get(h);
  }
  /** Dekodierter Puffer (nur die letzten paar bleiben im Speicher, die MP3-Daten bleiben alle). */
  function buffer(text) {
    const h = hash(text);
    if (!dec.has(h)) {
      dec.set(h, fetchRaw(h).then(ab => ab && new Promise((ok, no) => context().decodeAudioData(ab.slice(0), ok, no))).catch(e => { dec.delete(h); lastErr = 'Dekodieren: ' + (e && e.message || e); return null; }));
      recent.push(h); if (recent.length > 12) { const old = recent.shift(); if (recent.indexOf(old) < 0) dec.delete(old); }
    }
    return dec.get(h);
  }
  /** Alle Sätze einer Einheit im Hintergrund laden (komprimiert, klein). */
  function preload(texts) { if (!active()) return; texts.filter(has).forEach(t => fetchRaw(hash(t))); }

  function stopCur() {
    const c = cur; cur = null;
    if (c && c.src) { try { const t = ctx.currentTime; c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0.0001, t + 0.08); c.src.stop(t + 0.1); } catch (e) { /* schon zu Ende */ } }
  }
  function begin(text) {
    const token = { text: text }; cur = token;
    buffer(text).then(buf => {
      if (cur !== token) return;               // inzwischen unterbrochen
      if (!buf) { cur = null; next(); return; }
      const c = context(), src = c.createBufferSource(), g = c.createGain();
      src.buffer = buf; src.connect(g); g.connect(master);
      src.onended = () => { if (cur === token) { cur = null; next(); } };
      token.src = src; token.g = g; src.start();
    });
  }
  function next() { if (pending) { const p = pending; pending = null; begin(p); } }
  function speak(text, o) {
    o = o || {};
    const busy = !!cur;
    if (o.low && busy) return;
    if (busy && o.cut) { stopCur(); pending = null; begin(text); }
    else if (busy) { if (!pending) pending = text; }
    else begin(text);
  }
  function stop() { pending = null; stopCur(); }

  /** Alle Sätze, die die App sprechen kann (Abläufe in allen Varianten, Probeübungen, feste Sätze). */
  function texts() {
    const set = new Set(Object.keys(EXTRA).map(k => EXTRA[k])), D = App.YData, F = App.YFlow;
    const add = f => f.blocks.forEach(b => b.cues.forEach(c => set.add(c.text)));
    const combos = []; [false, true].forEach(knee => [false, true].forEach(wrist => [false, true].forEach(watch => combos.push({ knee: knee, wrist: wrist, watch: watch, keepAll: true }))));
    D.ROUTINES.forEach(r => App.Config.yoga.lengths.forEach(l => ['voll', 'kurz'].forEach(g => combos.forEach(c => add(F.build(r, Object.assign({ factor: l.factor, guide: g }, c)))))));
    D.POSES.forEach(p => {
      set.add(p.de + '. ' + p.how.join(' '));
      [4, 6, 8, 12].forEach(n => combos.forEach(c => add(F.build(App.YPractice.build(p.id, { breaths: n }), Object.assign({ factor: 1, guide: 'voll' }, c)))));
    });
    return Array.from(set).filter(Boolean).sort();
  }

  return {
    EXTRA: EXTRA, hash: hash, texts: texts, has: has, active: active, on: on,
    setOn: v => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* ignorieren */ } if (!v) stop(); },
    available: () => !!man, count: () => man ? Object.keys(man.files).length : 0, name: () => man && man.voice ? man.voice : '',
    /** tatsächliche Sprechdauer (s) einer Aufnahme oder null */
    duration: text => { const d = man && man.files[hash(text)]; return typeof d === 'number' && d > 0 ? d : null; },
    unlock: unlock, preload: preload, speak: speak, stop: stop, busy: () => !!cur, error: () => lastErr
  };
})();
