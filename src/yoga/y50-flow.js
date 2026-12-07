/* ==========================================================================
   y50-flow.js  –  Yoga: aus einem Ablauf (Routine) die Timer-Blöcke mit gesprochenen Hinweisen bauen
   build(routine, opt) -> { blocks, total, steps }
   opt: { factor, breath (s je Atemzug), move (s Übergang), guide: 'voll'|'kurz'|'still', knee, wrist,
          watch (Hinweise zu häufigen Fehlern ansagen), keepAll (nichts weglassen – nur für die Liste der Aufnahmen) }
   Block: { duration, motion(t)->{from,to,k}, kind:'intro'|'move'|'hold'|'outro', step, cues:[{t, text, low, cut}] }
   Schritt-Felder zusätzlich: mute (keine eigene Ansage), sayShort (Ansage in der kurzen Anleitung), fixed (Atemzüge nicht mit der Länge skalieren), ms (Mindestdauer des Übergangs in s,
   damit die Ansage ausgesprochen ist, bevor die nächste Haltung beginnt), tips (ersetzt die Hinweise der Haltung),
   free (eigener Atemrhythmus, z. B. Atemübungen: keine Atemwörter, kein Herunterzählen, nur die tips des Schritts).
   Wichtige Hinweise werden zeitlich so gelegt, dass sie sich nicht überschneiden (geschätzte Sprechdauer).
   ========================================================================== */
App.YFlow = (function () {
  const D = () => App.YData;
  /* Atemwörter als kleine Phrasen: einzelne Wörter klingen bei Gerätestimmen flach und abgehackt */
  const WORDS = { ein: 'und ein …', aus: 'und aus …' };
  /** geschätzte Sprechdauer in Sekunden (ca. 13 Zeichen/s bei Tempo 0,85). */
  function speechSecs(text) {
    const rd = App.YVoice && App.YVoice.active() ? App.YVoice.duration(text || '') : null;
    if (rd) return rd + 0.4;   // aufgenommene Stimme: echte Dauer
    const r = App.Speech && App.Speech.rate ? App.Speech.rate() : 0.85;
    return (text || '').length / 13 * (0.85 / r) + 0.8;
  }

  function steps(routine, factor) {
    return routine.steps.map(s => {
      const b = s.b === 0 ? 0 : s.fixed ? s.b : Math.max(2, Math.round(s.b * factor));
      return Object.assign({}, s, { b: b });
    });
  }

  /** Wichtige Hinweise (nicht low) nacheinander legen; was nicht mehr in den Block passt, entfällt. */
  function space(cues, startFree, dur, keepAll) {
    let free = startFree;
    const out = [];
    cues.sort((a, b) => a.t - b.t).forEach(c => {
      if (c.low) { out.push(c); return; }
      if (c.cut) { out.push(c); free = c.t + speechSecs(c.text); return; }
      const t = Math.max(c.t, free);
      if (t + speechSecs(c.text) > dur + 1 && !keepAll) return;
      out.push(Object.assign(c, { t: t })); free = t + speechSecs(c.text) + 0.6;
    });
    return out.sort((a, b) => a.t - b.t);
  }

  function build(routine, opt) {
    opt = Object.assign({ factor: 1, breath: 6, move: 4, guide: 'voll', knee: false, wrist: false, watch: false }, opt);
    const st = steps(routine, opt.factor), blocks = [], pose = id => D().byId[id], full = opt.guide === 'voll', quiet = opt.guide === 'still';
    const first = st[0].p;
    const still = id => () => ({ from: id, to: id, k: 1 });
    // Einleitung (Sprache vor dem ersten Halten)
    blocks.push({ kind: 'intro', step: -1, duration: quiet ? 3 : Math.max(12, speechSecs(routine.intro) + 1.5), motion: still(first), cues: quiet ? [] : [{ t: 0.3, text: routine.intro }] });
    let prev = first;
    st.forEach((s, i) => {
      const P = pose(s.p), spoken = quiet || s.mute ? '' : full ? (s.say || P.say) : s.sayShort || P.de + (s.side ? ', ' + s.side : '') + '.';   // mute: gehört zur vorigen Ansage (z. B. Katze/Kuh im Wechsel)
      let mv = s.b === 0 ? opt.breath * (s.m || 0.5) : (prev === s.p ? 0 : (s.m ? s.m * opt.breath : opt.move));
      if (mv > 0 && s.ms && spoken && full) mv = Math.max(mv, s.ms);
      let carry = 0;   // Sprechzeit, die vom Übergang in das Halten hineinreicht
      if (mv > 0) {
        const from = prev, to = s.p;
        blocks.push({ kind: 'move', step: i, duration: mv, motion: t => ({ from: from, to: to, k: t / mv }), cues: spoken ? [{ t: 0.1, text: spoken, cut: true }] : [] });
        if (spoken) carry = Math.max(0, 0.1 + speechSecs(spoken) - mv);
      }
      if (s.b > 0) {
        let dur = s.b * opt.breath;
        if (s.ms && mv === 0 && spoken && full) dur = Math.max(dur, s.ms + opt.breath);
        const cues = [];
        if (mv === 0 && spoken) cues.push({ t: 0.1, text: spoken, cut: true });
        if (!quiet) {
          const hints = [];
          if (opt.knee && P.kneeHint) hints.push(P.kneeHint);
          if (opt.wrist && P.wristHint) hints.push(P.wristHint);
          if (full && hints.length) cues.push({ t: opt.breath * 1.5, text: hints.join(' ') });
          if (full) (s.tips || (s.free ? [] : P.tips) || []).forEach(tp => { if (tp[0] < s.b - 1) cues.push({ t: tp[0] * opt.breath + opt.breath * 0.15, text: tp[1] }); });
          /* Hinweise zu häufigen Fehlern: ab dem zweiten Atemzug, jeweils mit etwas Abstand */
          if (opt.watch && !s.free && P.practice && P.practice.watch && s.b >= 3) {
            const W = P.practice.watch, gap = Math.max(1.5, (s.b - 1.5) / (W.length + 0.5));
            W.forEach((w, k) => { const at = (1.3 + k * gap) * opt.breath; if (at < dur - opt.breath) cues.push({ t: at, text: (k === 0 ? 'Achte darauf: ' : '') + w }); });
          }
          for (let n = 0; n < s.b && !s.free; n++) {
            const left = s.b - n;
            if (n > 0 && s.b >= 4 && left <= 3 && left >= 2 && full) cues.push({ t: n * opt.breath + opt.breath * 0.05, text: left === 3 ? 'Noch drei Atemzüge.' : 'Noch zwei Atemzüge.', low: true });
            if (full && n > 0) { cues.push({ t: n * opt.breath + opt.breath * 0.1, text: WORDS.ein, low: true }); cues.push({ t: n * opt.breath + opt.breath * 0.5, text: WORDS.aus, low: true }); }
          }
          if (!full && s.b >= 4 && !s.free) cues.push({ t: dur - opt.breath * 1.5, text: 'Noch ein Atemzug.', low: true });
        }
        blocks.push({ kind: 'hold', step: i, duration: dur, motion: still(s.p), cues: space(cues, carry, dur, opt.keepAll) });
      }
      prev = s.p;
    });
    blocks.push({ kind: 'outro', step: st.length, duration: quiet ? 3 : Math.max(14, speechSecs(routine.outro) + 3), motion: still(prev), cues: quiet ? [] : [{ t: 0.3, text: routine.outro }] });
    /* Durchgehender Atemtakt: jeder Block dauert ein Vielfaches eines halben Atemzugs und beginnt auf einem vollen
       Atemzug (nur halbe Flow-Bewegungen wie Kuh/Katze dürfen mitten im Atemzug, beim Ausatmen, beginnen).
       So passt die Atemanzeige (Gesamtzeit modulo Atemzug) überall zu „ein … aus“ und läuft nie neu an. */
    const br = opt.breath, half = br / 2;
    let t = 0;
    blocks.forEach((b, i) => {
      const s = st[b.step], halfMove = b.kind === 'move' && s && s.b === 0 && ((s.m || 0.5) * 2) % 2 === 1;
      const r = t % br;
      if (i > 0 && !halfMove && r > 0.01 && br - r > 0.01) { blocks[i - 1].duration += br - r; t += br - r; }
      b.duration = Math.max(1, Math.ceil(b.duration / half - 0.02)) * half; t += b.duration;
    });
    blocks.forEach(b => { if (b.kind === 'move') { const m0 = b.motion(0), d = b.duration; b.motion = x => ({ from: m0.from, to: m0.to, k: Math.min(1, x / d) }); } });
    blocks.forEach(b => { b.cues.forEach(c => { c.t = Math.min(c.t, Math.max(0, b.duration - 0.2)); }); });
    return { blocks: blocks, steps: st, total: blocks.reduce((a, b) => a + b.duration, 0) };
  }

  /** Sekunden, die der Ablauf mit den gegebenen Einstellungen dauert (ohne Aufbauen der Blöcke zu brauchen). */
  const seconds = (routine, opt) => build(routine, opt).total;

  return { build: build, seconds: seconds, speechSecs: speechSecs };
})();
