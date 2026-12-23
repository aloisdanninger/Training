/* ==========================================================================
   12-data-modes.js  –  DATEN: Trainingsstile (TrainingMode)
   Ein Modus beschreibt, wie Übungen in zeitliche Blöcke zerlegt werden.
   Block = { type: 'prepare'|'work'|'rest', label, duration (s), exercise,
             motion(t) -> { p: 0..1 Bewegungsfortschritt, cue: Phasentext },
             sound: Signal beim Start, endSound: Signal am Ende }
   Zwei Bauarten:
     buildBlocks(ex, ctx)   – pro Übung (Kieser, Klassisch, Dehnen); ctx.offset = Anpassung in s (Schwierigkeitsbewertung)
     buildAll(entries)      – für das ganze Programm auf einmal (Zirkel); entries = [{ ex, offset }]
   Die Dauer-Parameter kommen aus den Einstellungen: App.Data.modeById(id, settings).
   Neuen Stil ergänzen = neuen Eintrag in MODES + Zweig in modeById + Regler in App.Config/UI.
   ========================================================================== */
App.Data.MODES = (function () {
  const C = App.Config;
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const ease = x => x * x * (3 - 2 * x);
  const dur = (secs, off) => Math.max(C.minSeconds, secs + (off || 0));

  /** Kieser: 4 s Belastung · 2 s Halten · 4 s Rückbewegung · 2 s Halten, wiederholt bis `total` s. */
  function kieserMotion(t) {
    const s = t % 12;
    if (s < 4) return { p: s / 4, cue: 'Belastung' };
    if (s < 6) return { p: 1, cue: 'Halten' };
    if (s < 10) return { p: 1 - (s - 6) / 4, cue: 'Rückbewegung' };
    return { p: 0, cue: 'Halten' };
  }

  /** Klassisch/Zirkel: kontinuierliche Wiederholungen, eine Wiederholung dauert 5 s (langsam, kontrolliert). */
  function loopMotion(t) { const k = (t % 5) / 5; return { p: k < 0.5 ? ease(k * 2) : ease(2 - k * 2), cue: 'Los!' }; }

  /** HIIT: zügiges Tempo, eine Wiederholung dauert 2 s. */
  function fastMotion(t) { const k = (t % 2) / 2; return { p: k < 0.5 ? ease(k * 2) : ease(2 - k * 2), cue: 'Gas geben!' }; }

  /** Dehnung: langsam in die Dehnung gleiten (9 s), dann halten. */
  function stretchMotion(t) { return { p: ease(clamp01(t / 9)), cue: t < 9 ? 'In die Dehnung gehen' : 'Halten & ruhig atmen' }; }

  /** Mobilität (dynamisch): langsame, kontrollierte Wiederholungen, eine Wiederholung dauert 6 s. */
  function warmMotion(t) { const k = (t % 3) / 3; return { p: k < 0.5 ? ease(k * 2) : ease(2 - k * 2), cue: 'Locker bewegen' }; }   // Warm-up Cardio: lockerer 3-s-Takt
  function mobilityMotion(t) { const k = (t % 6) / 6; return { p: k < 0.5 ? ease(k * 2) : ease(2 - k * 2), cue: 'Langsam & kontrolliert' }; }

  /** Faszienrolle: 4 langsame Rollbewegungen à 6 s, dann 6 s an einem Druckpunkt halten (Zyklus 30 s). */
  function rollMotion(t) {
    const s = t % 30, k = (s % 6) / 6;
    return s < 24 ? { p: k < 0.5 ? ease(k * 2) : ease(2 - k * 2), cue: 'Langsam rollen' } : { p: 0, cue: 'Druckpunkt halten & atmen' };
  }

  /** Vorbereitungsphase: Die Animation der Übung läuft schon durch (Vorschau der Bewegung), Text bleibt "Gleich geht es los". */
  const prepare = (ex, secs, motion) => ({ type: 'prepare', label: 'Bereit machen', duration: secs, exercise: ex, sound: null,
    motion: t => ({ p: motion(t).p, cue: 'Gleich geht es los' }) });
  const work = (ex, label, secs, motion) => ({ type: 'work', label: label, duration: secs, exercise: ex, sound: 'double', endSound: 'double', motion: motion });
  const rest = (ex, label, secs, cue) => ({ type: 'rest', label: label, duration: secs, exercise: ex, sound: null, motion: () => ({ p: 0, cue: cue }) });

  function kieser(total) {
    return {
      id: 'kieser', short: 'Kieser', label: 'Kieser ' + total + ' Sekunden', kind: 'strength',
      buildBlocks: (ex, ctx) => [prepare(ex, C.prepareSeconds, kieserMotion), work(ex, 'Belastung', dur(total, ctx && ctx.offset), kieserMotion)]
    };
  }

  /** Klassisch: `sets` Sätze à `secs` Sekunden mit kurzer Pause. */
  function classic(sets, secs) {
    return {
      id: 'classic', short: 'Klassisch', label: 'Klassisch ' + sets + ' × ' + secs + ' s', kind: 'strength',
      buildBlocks: function (ex, ctx) {
        const out = [prepare(ex, C.prepareSeconds, loopMotion)];
        for (let s = 1; s <= sets; s++) {
          out.push(work(ex, 'Satz ' + s + ' / ' + sets, dur(secs, ctx && ctx.offset), loopMotion));
          if (s < sets) out.push(rest(ex, 'Pause', C.classic.rest, 'Pause'));
        }
        return out;
      }
    };
  }

  /**
   * Zirkel: alle Übungen nacheinander je `secs` Sekunden, kurzer Wechsel dazwischen,
   * nach jeder Runde eine längere Pause. Eine Übung gilt nach ihrer Arbeitsphase in der letzten Runde als erledigt.
   */
  function circuit(rounds, secs, o) {
    o = o || {};
    const tr = o.transition != null ? o.transition : C.circuit.transition, rr = o.roundRest != null ? o.roundRest : C.circuit.roundRest;
    const motion = o.motion || loopMotion, trLabel = o.transitionLabel || 'Wechsel';
    return {
      id: o.id || 'circuit', short: o.short || 'Zirkel', label: o.label || 'Zirkel ' + rounds + ' Runden × ' + secs + ' s', kind: 'strength',
      buildAll: function (entries) {
        const n = entries.length, out = [];
        const tag = (b, i, end, next) => { b.exerciseIndex = i; b.exerciseCount = n; b.exerciseEnd = !!end; b.nextEx = next; return b; };
        out.push(tag(prepare(entries[0].ex, C.prepareSeconds, motion), 0, false, n > 1 ? entries[1].ex : null));
        for (let r = 1; r <= rounds; r++) {
          for (let i = 0; i < n; i++) {
            const lastOfAll = r === rounds && i === n - 1;
            const next = i + 1 < n ? entries[i + 1] : (r < rounds ? entries[0] : null);
            out.push(tag(work(entries[i].ex, 'Runde ' + r + ' / ' + rounds, dur(secs, entries[i].offset), motion), i, r === rounds, next && next.ex));
            if (lastOfAll) continue;
            if (i + 1 < n) out.push(tag(rest(entries[i + 1].ex, trLabel, tr, 'Weiter: ' + entries[i + 1].ex.name), i + 1, false, entries[i + 1].ex));
            else out.push(tag(rest(entries[0].ex, 'Pause', rr, 'Pause vor Runde ' + (r + 1)), 0, false, entries[0].ex));
          }
        }
        return out;
      }
    };
  }

  /** HIIT: wie Zirkel, aber Belastung/Pause im Intervall, zügiges Tempo und längere Rundenpause. */
  function hiit(rounds, work, pause) {
    return circuit(rounds, work, { id: 'hiit', short: 'HIIT', label: 'HIIT ' + rounds + ' × (' + work + ' s / ' + pause + ' s Pause)',
      transition: pause, roundRest: C.hiit.roundRest, motion: fastMotion, transitionLabel: 'Pause' });
  }

  App.Data.modeFactories = { kieser: kieser, classic: classic, circuit: circuit, hiit: hiit };
  return [
    kieser(C.kieser.def),
    classic(C.classic.sets.def, C.classic.seconds.def),
    circuit(C.circuit.rounds.def, C.circuit.seconds.def),
    {
      id: 'stretch', short: 'Dehnen', label: 'Dehnen', kind: 'stretch',
      buildBlocks: function (ex, ctx) {
        const m = ex.dynamic ? mobilityMotion : stretchMotion;      // Mobilität = Bewegung, Dehnung = gleiten + halten
        return [prepare(ex, 12, m), work(ex, ex.dynamic ? 'Mobilität' : 'Dehnen', (ctx && ctx.secondsEach) || 60, m)];
      }
    },
    {
      id: 'warmup', short: 'Warm-up', label: 'Warm-up', kind: 'warmup',      // Cardio (locker) zuerst, danach dynamische Mobilität
      buildBlocks: function (ex, ctx) {
        const m = ex.dynamic ? mobilityMotion : warmMotion;
        return [prepare(ex, 8, m), work(ex, ex.dynamic ? 'Mobilität' : 'Aufwärmen', (ctx && ctx.secondsEach) || 30, m)];
      }
    },
    {
      id: 'foam', short: 'Faszienrolle', label: 'Faszienrolle', kind: 'foam',
      buildBlocks: (ex, ctx) => [prepare(ex, 12, rollMotion), work(ex, 'Rollen', (ctx && ctx.secondsEach) || ex.secondsEach || 60, rollMotion)]
    }
  ];
})();

/** Modus per ID; `st` = Einstellungen (kieserSeconds, classicSets, classicSeconds, circuitRounds, circuitSeconds, hiitRounds, hiitWork, hiitRest). */
App.Data.modeById = function (id, st) {
  const C = App.Config, f = App.Data.modeFactories; st = st || {};
  if (id === 'kieser') return f.kieser(st.kieserSeconds || C.kieser.def);
  if (id === 'classic') return f.classic(st.classicSets || C.classic.sets.def, st.classicSeconds || C.classic.seconds.def);
  if (id === 'circuit') return f.circuit(st.circuitRounds || C.circuit.rounds.def, st.circuitSeconds || C.circuit.seconds.def);
  if (id === 'hiit') return f.hiit(st.hiitRounds || C.hiit.rounds.def, st.hiitWork || C.hiit.work.def, st.hiitRest || C.hiit.rest.def);
  if (id === 'reference') return f.kieser(C.reference.seconds);      // Referenztraining: immer gleicher Stil
  return App.Data.MODES.filter(m => m.id === id)[0];
};
