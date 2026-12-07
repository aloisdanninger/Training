/* ==========================================================================
   y46-music.js  –  Hintergrundmusik in der App (Web Audio), umschaltbar
   Warum: Die eingebaute Gerätestimme (iOS) hält die Musik anderer Apps an. Läuft die Musik in der App selbst,
   gibt es keine fremde App, die gestoppt werden könnte, und die App kann die Musik bei Ansagen leiser stellen.
   Modi (Speicher 'yoga-bgm'):
     extern  – Musik einer anderen App (Spotify …) läuft nebenbei, die App spielt nichts (Audio-Sitzung 'ambient')
     ambient – Klangflächen live erzeugt: weiche Akkorde (D-Dur-Folge), ferne Glockentöne, leichter Wind. Keine Dateien.
     tracks  – eigene Musikstücke: docs/music/*.mp3 + music/manifest.json (erzeugt tools/make-music-list.py)
     off     – keine Musik
   start()/pause()/resume()/stop() steuert die Einheit, duck(s) senkt die Lautstärke für s Sekunden (Ansage).
   ========================================================================== */
App.YMusic = (function () {
  const KM = 'yoga-bgm', KV = 'yoga-bgm-vol';
  const MODES = [['extern', 'Andere App'], ['ambient', 'Ambient'], ['tracks', 'Musikstücke'], ['off', 'Aus']];
  const DUCK = 0.3;
  let ctx = null, vol = null, duck = null, bus = null, rev = null, live = [], timers = [], duckT = 0, running = false;
  let man = null, el = null, elSrc = null, ti = 0, stopT = 0, muted = false;   // muted: Musik für die laufende Einheit abgeschaltet (nicht gespeichert)
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) { /* ignorieren */ } };

  /** Gespeicherter Modus; ältere Einstellung 'yoga-music' (0 = aus) wird übernommen. */
  function mode() {
    const m = get(KM, null);
    if (m && MODES.some(x => x[0] === m)) return m;
    return get('yoga-music', '1') === '0' ? 'off' : 'extern';
  }
  const session = m => m === 'extern' ? 'ambient' : 'playback';
  function applySession() {
    App.Config.audioSession = session(mode());
    try { if (navigator.audioSession) navigator.audioSession.type = App.Config.audioSession; } catch (e) { /* optional */ }
  }
  const volume = () => Math.max(0, Math.min(1, parseFloat(get(KV, '0.5')) || 0));

  if (window.fetch && location.protocol !== 'file:') {
    fetch('music/manifest.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(m => { if (m && m.tracks && m.tracks.length) man = m; }).catch(() => {});
  }

  function context() {
    if (!ctx || ctx.state === 'closed') {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      vol = ctx.createGain(); duck = ctx.createGain(); duck.connect(vol); vol.connect(ctx.destination);
      rev = null; elSrc = null;
    }
    vol.gain.value = volume() * 1.4;
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  }
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const later = (fn, s) => { const t = setTimeout(fn, s * 1000); timers.push(t); };

  /** Hall: erzeugtes Rauschen mit abklingender Hüllkurve (3,5 s). */
  function reverb(c) {
    const n = Math.floor(c.sampleRate * 3.5), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    const cv = c.createConvolver(); cv.buffer = b; return cv;
  }

  /* ---------------- Ambient ---------------- */
  const CHORDS = [[38, 50, 54, 57, 64], [47, 50, 54, 57, 61], [43, 50, 55, 59, 66], [45, 52, 57, 59, 64]];   // Dmaj9, Bm7, Gmaj7, Asus2
  const BELLS = [69, 71, 74, 76, 78, 81, 83];
  let chordIdx = 0;

  function voice(c, out, note, life) {
    const t = c.currentTime, f = hz(note), low = note < 45, lv = low ? 0.05 : 0.026;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lv, t + 6); g.gain.setValueAtTime(lv, t + life); g.gain.linearRampToValueAtTime(0, t + life + 8);
    g.connect(out);
    (low ? ['sine'] : ['sine', 'triangle']).forEach((type, i) => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = (i ? 6 : -5) + (Math.random() * 4 - 2);
      o.connect(g); o.start(t); o.stop(t + life + 8.5); live.push(o);
    });
  }
  function bell(c, out) {
    const t = c.currentTime, note = BELLS[Math.floor(Math.random() * BELLS.length)], g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 6);
    g.connect(out);
    [1, 2.01].forEach((m, i) => { const o = c.createOscillator(), h = c.createGain(); o.type = 'sine'; o.frequency.value = hz(note) * m; h.gain.value = i ? 0.15 : 1; o.connect(h); h.connect(g); o.start(t); o.stop(t + 6.2); live.push(o); });
  }
  function startAmbient(c) {
    bus = c.createGain(); bus.gain.setValueAtTime(0, c.currentTime); bus.gain.linearRampToValueAtTime(1, c.currentTime + 4); bus.connect(duck);
    if (!rev) rev = reverb(c);
    const revIn = c.createGain(); revIn.gain.value = 0.9; const revOut = c.createGain(); revOut.gain.value = 0.7;
    revIn.connect(rev); rev.connect(revOut); revOut.connect(bus);
    const pad = c.createBiquadFilter(); pad.type = 'lowpass'; pad.frequency.value = 1100; pad.Q.value = 0.3;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.045; lg.gain.value = 380; lfo.connect(lg); lg.connect(pad.frequency); lfo.start(); live.push(lfo);
    const dry = c.createGain(); dry.gain.value = 0.6; pad.connect(dry); dry.connect(bus); pad.connect(revIn);
    const bellOut = c.createGain(); bellOut.gain.value = 1; bellOut.connect(revIn);
    // leiser Wind
    const nb = c.createBuffer(1, c.sampleRate * 5, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0, last = 0; i < nd.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = last * 3.2; }
    const ns = c.createBufferSource(); ns.buffer = nb; ns.loop = true;
    const nf = c.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 700;
    const ng = c.createGain(); ng.gain.value = 0.05;
    const wl = c.createOscillator(), wg = c.createGain(); wl.frequency.value = 0.07; wg.gain.value = 0.03; wl.connect(wg); wg.connect(ng.gain); wl.start();
    ns.connect(nf); nf.connect(ng); ng.connect(bus); ns.start(); live.push(ns, wl);
    // Akkordfolge und Glocken
    const nextChord = () => {
      if (!running) return;
      CHORDS[chordIdx % CHORDS.length].forEach(n => voice(c, pad, n, 15));
      chordIdx++; later(nextChord, 14);
    };
    const nextBell = () => { if (!running) return; bell(c, bellOut); later(nextBell, 6 + Math.random() * 7); };
    chordIdx = Math.floor(Math.random() * CHORDS.length);
    nextChord(); later(nextBell, 5);
  }

  /* ---------------- Musikstücke ---------------- */
  function playTrack(c) {
    if (!man) return;
    if (!el) { el = new Audio(); el.preload = 'auto'; el.onended = () => { ti = (ti + 1) % man.tracks.length; if (running && mode() === 'tracks') { el.src = 'music/' + man.tracks[ti].file; el.play().catch(() => {}); } }; }
    if (!elSrc) { elSrc = c.createMediaElementSource(el); elSrc.connect(duck); }
    if (!el.src || el.ended) el.src = 'music/' + man.tracks[ti].file;
    el.play().catch(() => {});
  }

  function start() {
    const m = mode();
    if (m !== 'ambient' && m !== 'tracks') return;
    if (muted) return;   // während der Einheit abgeschaltet
    applySession();
    if (running) return;
    const c = context(); running = true; duck.gain.value = 1;
    if (m === 'ambient') startAmbient(c); else { if (man && man.tracks.length && ti === 0) ti = Math.floor(Math.random() * man.tracks.length); playTrack(c); }
    watch();
  }

  /* Wächter: Eine Ansage (Gerätestimme) kann auf iPhone/iPad den Audiokontext unterbrechen ('interrupted'/'suspended')
     oder das Musikstück anhalten, ohne dass die Musik von selbst wieder anläuft. Solange die Musik laufen soll,
     wird sie deshalb jede Sekunde geprüft und wieder aufgenommen; bleibt der Kontext stumm, wird er neu aufgebaut. */
  let wd = 0, stuck = 0;
  let spokeAt = 0;
  function revive() {
    if (!running || !ctx) return;
    /* Nie während einer Ansage und kurz danach: Den Audiokanal zurückzuholen würde die letzten Silben abschneiden.
       Erst wenn der Satz ganz zu Ende gesprochen ist, kommt die Musik wieder. */
    if (App.Speech && App.Speech.busy()) { spokeAt = Date.now(); return; }
    if (Date.now() - spokeAt < 500) return;
    if (ctx.state !== 'running') {
      applySession();
      try { ctx.resume(); } catch (e) { /* ignorieren */ }
      if (++stuck >= 4) { stuck = 0; rebuild(); return; }
    } else stuck = 0;
    if (mode() === 'tracks' && el && el.paused && !el.ended && el.src) el.play().catch(() => {});
  }
  function watch() {
    clearInterval(wd); wd = setInterval(revive, 1000); stuck = 0;
    if (ctx) ctx.onstatechange = () => { if (running && ctx && ctx.state !== 'running') setTimeout(revive, 200); };
  }
  /** Kontext verworfen und die Musik neu begonnen (Notlösung, wenn der Kontext nach einer Unterbrechung stumm bleibt). */
  function rebuild() {
    const c = ctx, o = live; running = false; clearInterval(wd);
    timers.forEach(clearTimeout); timers = []; live = []; bus = null; ctx = null; elSrc = null;
    o.forEach(n => { try { n.stop(); } catch (e) { /* ignorieren */ } });
    if (el) { try { el.pause(); el.removeAttribute('src'); el.load(); } catch (e) { /* ignorieren */ } }
    try { if (c) { c.onstatechange = null; c.close(); } } catch (e) { /* ignorieren */ }
    start();
  }
  /** Ausblenden und alles abbauen. */
  function stop() {
    if (!running) return; running = false; clearInterval(wd);
    timers.forEach(clearTimeout); timers = [];
    const c = ctx, b = bus, o = live; live = []; bus = null;
    try { if (b) { b.gain.cancelScheduledValues(c.currentTime); b.gain.setValueAtTime(b.gain.value, c.currentTime); b.gain.linearRampToValueAtTime(0, c.currentTime + 1.5); } } catch (e) { /* ignorieren */ }
    if (el) { try { el.pause(); } catch (e) { /* ignorieren */ } }
    stopT = setTimeout(() => { o.forEach(n => { try { n.stop(); } catch (e) { /* ignorieren */ } }); try { if (b) b.disconnect(); } catch (e) { /* ignorieren */ } }, 1800);
  }
  /** Für die Dauer einer Ansage leiser (s Sekunden), dann sanft wieder lauter. */
  function lower(s) {
    if (!running || !ctx) return;
    clearTimeout(duckT);
    duck.gain.cancelScheduledValues(ctx.currentTime); duck.gain.setTargetAtTime(DUCK, ctx.currentTime, 0.25);
    /* wieder lauter erst, wenn wirklich zu Ende gesprochen ist (die Schätzung der Sprechdauer kann zu kurz sein) */
    const release = () => {
      if (!ctx || !duck) return;
      if (App.Speech && App.Speech.busy()) { duckT = setTimeout(release, 300); return; }
      duck.gain.cancelScheduledValues(ctx.currentTime); duck.gain.setTargetAtTime(1, ctx.currentTime, 0.9);
    };
    duckT = setTimeout(release, Math.max(1, s) * 1000);
  }

  return {
    MODES: MODES, mode: mode, volume: volume, start: start, stop: stop, pause: stop, resume: start, duck: lower,
    setMode: m => { const was = running; if (was) stop(); put(KM, m); applySession(); if (was && (m === 'ambient' || m === 'tracks')) setTimeout(start, 50); },
    setVolume: v => { put(KV, v); if (vol) vol.gain.value = volume() * 1.4; },
    /** Musik der laufenden Einheit aus-/einschalten (Einstellung bleibt unverändert). */
    muted: () => muted, setMuted: v => { muted = !!v; if (muted) stop(); },
    inApp: () => { const m = mode(); return m === 'ambient' || m === 'tracks'; },
    playing: () => running, tracks: () => man ? man.tracks.length : 0, session: session
  };
})();
