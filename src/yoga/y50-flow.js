/* ==========================================================================
   y50-flow.js  –  Yoga: aus einem Ablauf (Routine) die Timer-Blöcke mit gesprochenen Hinweisen bauen
   build(routine, opt) -> { blocks, total, steps }
   opt: { factor, breath (s je Atemzug), move (s Übergang), guide: 'voll'|'kurz'|'still', knee, wrist }
   Block: { duration, motion(t)->{from,to,k}, kind:'intro'|'move'|'hold'|'outro', step, cues:[{t, text, low}] }
   ========================================================================== */
App.YFlow = (function () {
  const D = () => App.YData;
  /* Atemwörter als kleine Phrasen: einzelne Wörter klingen bei Gerätestimmen flach und abgehackt */
  const WORDS = { ein: 'und ein …', aus: 'und aus …' };

  function steps(routine, factor) {
    return routine.steps.map(s => {
      const b = s.b === 0 ? 0 : Math.max(2, Math.round(s.b * factor));
      return Object.assign({}, s, { b: b });
    });
  }

  function build(routine, opt) {
    opt = Object.assign({ factor: 1, breath: 6, move: 4, guide: 'voll', knee: false, wrist: false }, opt);
    const st = steps(routine, opt.factor), blocks = [], pose = id => D().byId[id], full = opt.guide === 'voll', quiet = opt.guide === 'still';
    const first = st[0].p;
    const still = id => () => ({ from: id, to: id, k: 1 });
    // Einleitung (Sprache vor dem ersten Halten)
    blocks.push({ kind: 'intro', step: -1, duration: quiet ? 3 : 12, motion: still(first), cues: quiet ? [] : [{ t: 0.3, text: routine.intro }] });
    let prev = first;
    st.forEach((s, i) => {
      const P = pose(s.p), spoken = quiet ? '' : full ? (s.say || P.say) : P.de + (s.side ? ', ' + s.side : '') + '.';
      const mv = s.b === 0 ? opt.breath * (s.m || 0.5) : (prev === s.p ? 0 : (s.m ? s.m * opt.breath : opt.move));
      if (mv > 0) {
        const from = prev, to = s.p;
        blocks.push({ kind: 'move', step: i, duration: mv, motion: t => ({ from: from, to: to, k: t / mv }), cues: spoken ? [{ t: 0.1, text: spoken, cut: true }] : [] });
      }
      if (s.b > 0) {
        const dur = s.b * opt.breath, cues = [];
        if (mv === 0 && spoken) cues.push({ t: 0.1, text: spoken, cut: true });
        if (!quiet) {
          const hints = [];
          if (opt.knee && P.kneeHint) hints.push(P.kneeHint);
          if (opt.wrist && P.wristHint) hints.push(P.wristHint);
          if (full && hints.length) cues.push({ t: opt.breath * 1.5, text: hints.join(' ') });
          if (full) (P.tips || []).forEach(tp => { if (tp[0] < s.b - 1) cues.push({ t: tp[0] * opt.breath + opt.breath * 0.15, text: tp[1] }); });
          for (let n = 0; n < s.b; n++) {
            const left = s.b - n;
            if (n > 0 && s.b >= 4 && left <= 3 && left >= 2 && full) cues.push({ t: n * opt.breath + opt.breath * 0.05, text: left === 3 ? 'Noch drei Atemzüge.' : 'Noch zwei Atemzüge.', low: true });
            if (full && n > 0) { cues.push({ t: n * opt.breath + opt.breath * 0.1, text: WORDS.ein, low: true }); cues.push({ t: n * opt.breath + opt.breath * 0.5, text: WORDS.aus, low: true }); }
          }
          if (!full && s.b >= 4) cues.push({ t: dur - opt.breath * 1.5, text: 'Noch ein Atemzug.', low: true });
        }
        cues.sort((a, b) => a.t - b.t);
        blocks.push({ kind: 'hold', step: i, duration: dur, motion: still(s.p), cues: cues });
      }
      prev = s.p;
    });
    blocks.push({ kind: 'outro', step: st.length, duration: quiet ? 3 : 14, motion: still(prev), cues: quiet ? [] : [{ t: 0.3, text: routine.outro }] });
    blocks.forEach(b => { b.cues.forEach(c => { c.t = Math.min(c.t, Math.max(0, b.duration - 0.2)); }); });
    return { blocks: blocks, steps: st, total: blocks.reduce((a, b) => a + b.duration, 0) };
  }

  /** Sekunden, die der Ablauf mit den gegebenen Einstellungen dauert (ohne Aufbauen der Blöcke zu brauchen). */
  const seconds = (routine, opt) => build(routine, opt).total;

  return { build: build, seconds: seconds };
})();
