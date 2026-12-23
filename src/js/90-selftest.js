/* ==========================================================================
   90-selftest.js  –  Eingebauter Selbsttest. Aufruf: training.html#selftest
   Ergebnis steht in <pre id="selftest"> und im Seitentitel ("SELFTEST PASS/FAIL").
   Läuft ohne Testframework, auch headless (siehe tests/run-selftest.py).
   ========================================================================== */
App.SelfTest = (function () {
  function run() {
    const out = [], fails = [];
    const check = (name, ok, info) => { out.push((ok ? 'PASS ' : 'FAIL ') + name + (info ? ' – ' + info : '')); if (!ok) fails.push(name); };
    const D = App.Data, C2 = App.Config;

    // 1. Datenmodell: Pflichtfelder
    const req = ['id', 'name', 'category', 'subCategory', 'targetMuscles', 'difficulty', 'equipment', 'description', 'instructions', 'svgAnimation'];
    const all = D.EXERCISES.concat(D.STRETCHES);
    const nH = D.EXERCISES.filter(e => e.category === 'hiit').length;
    check('Anzahl Übungen = 122 (davon 24 HIIT), keine TRX-Übungen', D.EXERCISES.length === 122 && nH === 24 && !D.EXERCISES.some(e => e.equipment.some(q => /trx/i.test(q))), D.EXERCISES.length + '/' + nH);
    check('Neue Übungen (7-Minuten-Workout, Tragen, Unterschenkel, Schulter) vorhanden',
      ['dampflok', 'trizepsheben', 'liegestuetz_rotation', 'farmers_carry', 'suitcase_carry', 'dead_hang', 'scapular_pushup', 'wadenheben', 'tibialis_raise', 'copenhagen_plank',
        'bear_crawl', 'single_leg_glute_bridge', 'push_up_plus'].every(id => D.byId[id]) && ['m_9090_switch', 'm_open_book', 'm_knee_to_wall', 'm_wgs'].every(id => D.byId[id] && D.byId[id].dynamic));
    check('Attribute: jede Kraft-/HIIT-Übung hat Bewegungsmuster, Position, Belastung', D.EXERCISES.every(e => e.pattern && D.PATTERN_LABEL[e.pattern] && e.position && D.LOAD_LABEL[e.load] && e.flags),
      D.EXERCISES.filter(e => !e.pattern).map(e => e.id).join());
    check('Attribute: Beispiele', D.byId.burpee.flags.jump && !D.byId.dampflok.flags.jump && D.byId.liegestuetz.flags.wrist && D.byId.kb_press.load === 'KB' &&
      D.byId.goblet_squat.load === 'KH/KB' && D.byId.plank.position === 'Stütz' && D.byId.dead_bug.position === 'Rückenlage' && D.byId.suitcase_carry.flags.unilateral);
    check('Mindestens 7 Kettlebell-Übungen', D.EXERCISES.filter(e => e.equipment.some(q => /kettlebell/i.test(q))).length >= 7);
    check('Liegestütz-Aufbau vorhanden (Wand, Knie, Negativ, Schräg)', ['wand_liegestuetz', 'knie_liegestuetz', 'negativ_liegestuetz', 'schraeg_liegestuetz'].every(id => D.byId[id] && D.byId[id].subCategory === 'Drücken'));
    check('Anzahl Dehn-/Mobilitätsübungen = 35', D.STRETCHES.length === 35, D.STRETCHES.length);
    check('Pflichtfelder vollständig', all.every(e => req.every(k => e[k] != null && e[k] !== '')));
    check('IDs eindeutig', new Set(all.map(e => e.id)).size === all.length);
    check('Posen vorhanden und endlich', all.every(function (e) {
      return [e.svgAnimation.a, e.svgAnimation.b].every(function (p) {
        const j = App.Pose.joints(App.Pose.resolve(p)); return [j.head, j.neck].concat(j.near.arm, j.near.leg).every(q => isFinite(q[0]) && isFinite(q[1]));
      });
    }));
    check('Dehnprogramme referenzieren existierende Übungen', D.STRETCH_PROGRAMS.length === 6 && D.STRETCH_PROGRAMS.every(p => p.exerciseIds.length >= 5 && p.exerciseIds.every(id => D.byId[id] && D.byId[id].category === 'stretch')));
    const mb = D.modeById('stretch').buildBlocks(D.byId.m_9090_switch, { secondsEach: 45 }), sb0 = D.modeById('stretch').buildBlocks(D.byId.st_brust, {});
    const sm = App.Programs.buildStretch(['mob_hip', 'mob_spine', 'stretch_upper']);
    check('Mehrere Dehnprogramme: verbunden, ohne doppelte Übungen', sm.exerciseIds.length === new Set(sm.exerciseIds).size && sm.exerciseIds.length >= 12 && sm.exerciseIds.length <= 17 && sm.items.length === sm.exerciseIds.length, sm.exerciseIds.length);
    let shOk = true, diff = false;
    for (let i = 0; i < 60; i++) {
      const a = App.Programs.buildStretch(['stretch_upper']).exerciseIds, b = App.Programs.buildStretch(['mob_hip']).exerciseIds;
      if (a.slice().sort().join() !== D.STRETCH_PROGRAMS[0].exerciseIds.slice().sort().join() || b.length !== 6 || new Set(b).size !== 6 || !b.every(id => D.STRETCH_PROGRAMS[4].exerciseIds.indexOf(id) >= 0)) shOk = false;
      if (a.join() !== D.STRETCH_PROGRAMS[0].exerciseIds.join()) diff = true;
    }
    check('Dehnen: zufällige Reihenfolge, Mobilität zieht 6 aus dem Pool', shOk && diff);
    check('Dehnprogramm merkt seine Programme (Neu würfeln)', sm.programIds.join() === 'mob_hip,mob_spine,stretch_upper');
    check('Faszienrolle: 14 Übungen (Ober 4, Rumpf 4, Unter 6), Rolle als Material, eigener Modus', D.FOAM.length === 14 &&
      ['upper', 'core', 'lower'].map(k => D.FOAM.filter(e => e.area === k).length).join() === '4,4,6' && D.FOAM.every(e => D.byId[e.id] === e && e.equipment[0] === 'Faszienrolle' && e.svgAnimation.anchor === 'roller') &&
      D.modeById('foam').kind === 'foam' && D.modeById('foam').buildBlocks(D.byId.fr_lat, { secondsEach: 90 })[1].duration === 90 && D.modeById('foam').buildBlocks(D.byId.fr_waden, {})[0].duration === 12);
    let foOk = true, foInfo = '';
    for (let i = 0; i < 100 && foOk; i++) {
      const fg = App.Programs.buildFoam(['full']), fu = App.Programs.buildFoam(['lower', 'upper']), fx = App.Programs.buildFoam(['full', 'core', 'lower', 'upper']);
      const ar = p => p.exerciseIds.map(id => D.byId[id].area);
      if (fg.exerciseIds.length !== 6 || ar(fg).join() !== 'lower,lower,core,core,upper,upper') { foOk = false; foInfo = fg.exerciseIds.join(); }
      if (fu.exerciseIds.length !== 9 || ar(fu).filter(a => a === 'core').length) { foOk = false; foInfo = fu.exerciseIds.join(); }
      if (fx.exerciseIds.length !== 13 || new Set(fx.exerciseIds).size !== 13) { foOk = false; foInfo = 'alle: ' + fx.exerciseIds.length; }
    }
    check('Faszienrolle: Ganzkörper je 2 (unten -> oben), Bereiche kombinierbar, keine Doppelten', foOk, foInfo);
    const fz = App.Programs.buildFoam(['lower']), fzb = App.Programs.buildBlocks(fz, D.modeById('foam'));
    check('Faszienrolle: 60 s (einseitig 60 s je Seite), Rollen + Druckpunkt halten', fz.items.every(it => it.secondsEach === 60) &&
      fzb.filter(b => b.exerciseEnd).length === fz.exerciseIds.length && fzb[1].motion(3).p === 1 && /Druckpunkt halten & atmen$/.test(fzb[1].motion(26).cue));
    check('Dehnen: 12 s Vorbereitung zwischen den Übungen', D.modeById('stretch').buildBlocks(D.byId.st_brust, {})[0].duration === 12);
    check('Mobilität: dynamisch wiederholt (6 s), Dehnung gleitet und hält', mb[1].duration === 45 && mb[1].motion(3).p === 1 && mb[1].motion(6).p === 0 && sb0[1].motion(30).p === 1);
    const R = D.REFERENCE.map(id => D.byId[id]), subs = R.map(e => e.subCategory);
    check('Referenztraining: 12 Übungen, je 4 aus Oberkörper/Rumpf/Unterkörper, alle Unterkategorien',
      R.length === 12 && R.every(Boolean) && ['upper', 'core', 'lower'].every(c => R.filter(e => e.category === c).length === 4) &&
      ['Drücken', 'Ziehen', 'Arme', 'Bauch', 'Rücken', 'Seitliche Stabilität', 'Knie dominant', 'Hüftdominant', 'Stabilität'].every(s => subs.indexOf(s) >= 0));
    const rp = App.Programs.buildProgram({ areaIds: ['hiit'], programType: 'reference' });
    check('Referenztraining ignoriert Bereichsauswahl, fester Stil Kieser 90 s', rp.type === 'reference' && rp.exerciseIds.join() === D.REFERENCE.join() &&
      App.Programs.totalSeconds(D.modeById('reference').buildBlocks(D.byId.plank)) === 100);
    check('HIIT steht links/zuerst', D.AREAS[0].id === 'hiit');

    // 2. Zufallsregeln (Unterkategorien bzw. Bewegungsmuster) – 300 Ziehungen
    let rulesOk = true, rulesInfo = '';
    for (let i = 0; i < 300 && rulesOk; i++) {
      D.AREAS.forEach(function (a) {
        const p = App.Programs.buildProgram({ areaIds: [a.id], programType: 'random', history: [] }), n = App.Programs.slotCount(a);
        if (p.exerciseIds.length !== n || new Set(p.exerciseIds).size !== n) rulesOk = false;
        a.slots.forEach(s => { if (p.exerciseIds.filter(id => s.pat ? s.pat.indexOf(D.byId[id].pattern) >= 0 : D.byId[id].subCategory === s.sub).length < s.n) { rulesOk = false; rulesInfo = a.id + ' ' + (s.sub || s.pat) + ': ' + p.exerciseIds; } });
      });
    }
    check('Zufallsmodus hält Regeln ein (HIIT 5, Ganzkörper 6, Ober-/Unterkörper/Rumpf je 5)', rulesOk && D.AREAS.map(a => App.Programs.slotCount(a)).join() === '5,6,5,5,5', rulesInfo);
    check('Ganzkörper: Squat/Lunge, Drücken, Hüftbeuge, Ziehen, Tragen, Rumpf; mit Oberkörper keine Doppelten', (function () {
      for (let i = 0; i < 100; i++) {
        const p = App.Programs.buildProgram({ areaIds: ['upper', 'full'], programType: 'random', history: [] });
        if (p.exerciseIds.length !== 11 || new Set(p.exerciseIds).size !== 11 || p.areaOf.slice(0, 6).join() !== 'full,full,full,full,full,full' || D.byId[p.exerciseIds[4]].pattern !== 'carry') return false;
      }
      return true;
    })());
    // Beispiel: Ganzkörper · ohne Springen · nur 1 Kettlebell
    const kbOnly = { noJump: true, kneeFriendly: false, wristFriendly: false, gear: { KH: false, KB: true, Band: false, Stange: false, Stuhl: false } };
    let fOk = true, fInfo = '';
    for (let i = 0; i < 200 && fOk; i++) {
      const p = App.Programs.buildProgram({ areaIds: ['hiit', 'full', 'upper', 'core', 'lower'], programType: 'random', history: [], filter: kbOnly });
      p.exerciseIds.forEach(id => { const e = D.byId[id]; if (e.flags.jump || /hantel(?!.*kettlebell)|stange|band|bank|stuhl|stufe/i.test(e.equipment.filter(q => !/optional|kettlebell/i.test(q)).join(' ')) || !App.Programs.allowed(e, kbOnly)) { fOk = false; fInfo = id; } });
      if (p.exerciseIds.length !== 26 || new Set(p.exerciseIds).size !== 26) { fOk = false; fInfo = 'Anzahl ' + p.exerciseIds.length; }
    }
    check('Rahmenbedingungen: ohne Springen + nur Kettlebell werden eingehalten, Bereiche trotzdem voll', fOk, fInfo);
    const kp = App.Programs.buildProgram({ areaIds: ['full'], programType: 'random', history: [], filter: kbOnly, rnd: (function () { let x = 7; return () => (x = (x * 9301 + 49297) % 233280) / 233280; })() });
    check('Beispiel Ganzkörper mit Kettlebell: Tragen mit Kettlebell, kein Sprung', kp.exerciseIds.length === 6 && D.byId[kp.exerciseIds[4]].load === 'KB' && kp.exerciseIds.every(id => !D.byId[id].flags.jump), kp.exerciseIds.join());
    check('Knieschonend / Handgelenke schonen filtern', !App.Programs.allowed(D.byId.jump_lunge, { kneeFriendly: true }) && !App.Programs.allowed(D.byId.liegestuetz, { wristFriendly: true }) &&
      App.Programs.allowed(D.byId.schulterdruecken, { wristFriendly: true, gear: { KH: true } }) && !App.Programs.allowed(D.byId.schulterdruecken, { gear: { KH: false } }) &&
      App.Programs.allowed(D.byId.goblet_squat, { gear: { KH: false, KB: true } }) && App.Programs.allowed(D.byId.single_leg_deadlift, { gear: {} }));
    check('Mehrfachauswahl: 4 Bereiche = 20 Übungen in fester Reihenfolge, HIIT zuerst',
      (function () { const p = App.Programs.buildProgram({ areaIds: ['lower', 'upper', 'hiit', 'core'], programType: 'random', history: [] });
        return p.exerciseIds.length === 20 && p.areaIds.join() === 'hiit,upper,core,lower' && p.exerciseIds.slice(0, 5).every(id => D.byId[id].category === 'hiit'); })());

    // 2b. Bewertung und Befestigung
    check('Referenztraining ohne Band/TRX', R.every(e => !e.needsAnchor));
    let anchorOk = true;
    for (let i = 0; i < 200; i++) D.AREAS.forEach(a => { if (App.Programs.buildProgram({ areaIds: [a.id], programType: 'random', history: [] }).exerciseIds.some(id => D.byId[id].needsAnchor)) anchorOk = false; });
    check('Zufallsmodus schlägt keine befestigten Band-Übungen vor', anchorOk && D.EXERCISES.filter(e => e.needsAnchor).length === 2 && !D.byId.band_pull_apart.needsAnchor);
    check('Gewichtsauswahl: alle Kräftigungsübungen alle Gewichte, Dehnen/Faszien keine, Gummiband in Punkten', ['bizeps_curl', 'kb_press', 'goblet_squat', 'plank'].every(id => App.Programs.kgOptions(D.byId[id]).join() === '1,2,3,4,5,6,8,10,12,16') &&
      App.Programs.kgOptions(D.byId[Object.keys(D.byId).find(k => D.byId[k].category === 'stretch')]).length === 0 && App.Programs.unitOf(D.byId.bizeps_curl) === 'kg');
    {   // Festhalten beim Neu mischen: festgehaltene Übungen bleiben an ihrer Stelle, Anzahl und Bereiche bleiben gleich
      const flt = { gear: { KH: true, KB: true, Band: true, Stange: true, Stuhl: true } };
      let ok = true, why = '';
      for (let n = 0; n < 15 && ok; n++) {
        const p0 = App.Programs.buildProgram({ areaIds: ['hiit', 'upper', 'core', 'lower'], filter: flt }), keep = {};
        [0, 2, p0.exerciseIds.length - 1].forEach(i => { keep[p0.exerciseIds[i]] = true; });
        const p1 = App.Programs.buildProgram({ areaIds: ['hiit', 'upper', 'core', 'lower'], filter: flt, keep: keep, prev: p0 });
        if (p1.exerciseIds.length !== p0.exerciseIds.length) { ok = false; why = 'Anzahl'; }
        else if (new Set(p1.exerciseIds).size !== p1.exerciseIds.length) { ok = false; why = 'doppelt'; }
        else p0.exerciseIds.forEach((id, i) => { if (keep[id] && p1.exerciseIds[i] !== id) { ok = false; why = 'Position ' + id; } if (p1.areaOf[i] !== p0.areaOf[i]) { ok = false; why = 'Bereich'; } });
      }
      check('Neu mischen mit Festhalten (Kraft): feste Übungen bleiben, Rest wird ersetzt' + (why ? ' – ' + why : ''), ok);
      let sok = true;
      for (let n = 0; n < 15 && sok; n++) {
        const s0 = App.Programs.stretchForAreas(['upper', 'lower']), k = {}; k[s0.exerciseIds[1]] = true; k[s0.exerciseIds[3]] = true;
        const s1 = App.Programs.buildStretch(s0.programIds, null, k, s0);
        sok = s1.exerciseIds.length === s0.exerciseIds.length && s1.exerciseIds[1] === s0.exerciseIds[1] && s1.exerciseIds[3] === s0.exerciseIds[3] && new Set(s1.exerciseIds).size === s1.exerciseIds.length;
      }
      check('Neu mischen mit Festhalten (Dehnen)', sok);
      let fok = true;
      for (let n = 0; n < 15 && fok; n++) {
        const f0 = App.Programs.buildFoam(['full']), k = {}; k[f0.exerciseIds[0]] = true; k[f0.exerciseIds[f0.exerciseIds.length - 1]] = true;
        const f1 = App.Programs.buildFoam(['full'], null, k, f0);
        fok = f1.exerciseIds.length === f0.exerciseIds.length && f1.exerciseIds[0] === f0.exerciseIds[0] && f1.exerciseIds[f0.exerciseIds.length - 1] === f0.exerciseIds[f0.exerciseIds.length - 1];
      }
      check('Neu mischen mit Festhalten (Faszienrolle)', fok);
      const bands = D.EXERCISES.filter(e => /^band_(glute|hip|squat|wall|leg|donkey|lateral|curtsy|pushup|reverse)/.test(e.id));
      check('Gummiband-Varianten vorhanden (>= 11), Einheit Punkte 1–5, brauchen Band, keine Befestigung', bands.length >= 11 && bands.every(e => App.Programs.unitOf(e) === 'Punkte' && App.Programs.kgOptions(e).join() === '1,2,3,4,5' &&
        !App.Programs.allowed(e, { gear: { KH: true, KB: true, Band: false, Stange: true, Stuhl: true } }) && App.Programs.allowed(e, { gear: { KH: false, KB: false, Band: true, Stange: false, Stuhl: true } }) && !e.needsAnchor));
    }
    {   // Dehnen nach dem Training: Kalenderpunkt ja, eigene Einheit in der Statistik nein
      const now = Date.now(), iso = new Date(now - 3600e3).toISOString(), ss = [{ date: iso, kind: 'strength', areaIds: ['upper'], durationSec: 1800 }, { date: iso, kind: 'stretch', after: true, durationSec: 300 }, { date: iso, kind: 'stretch', durationSec: 300 }];
      const sm = App.Stats.summary(ss, now);
      check('Statistik: Dehnen nach dem Training zählt nicht als eigene Einheit (Zeit schon)', sm.total === 2 && sm.last7 === 2 && sm.perKind.stretch.count === 1 && sm.perKind.stretch.min === 10 && Object.keys(App.Stats.byDay(ss)).length === 1 && App.Stats.byDay(ss)[App.Stats.dayKey(iso)].length === 3);
    }
    const rt = { liegestuetz: 5, schulterdruecken: 1 }; let hi = 0, lo = 0;
    for (let i = 0; i < 400; i++) { const ids = App.Programs.buildProgram({ areaIds: ['upper'], programType: 'random', history: [], ratings: rt }).exerciseIds; if (ids.indexOf('liegestuetz') >= 0) hi++; if (ids.indexOf('schulterdruecken') >= 0) lo++; }
    check('Hohe Bewertung kommt öfter als niedrige', hi > lo * 1.5, hi + ' vs ' + lo);

    // 3. Trainingsstile / Dauer
    const ex = D.byId.plank, sum = (m, o) => App.Programs.totalSeconds(D.modeById(m, o).buildBlocks(ex));
    const ks = n => sum('kieser', { kieserSeconds: n });
    check('Kieser 90: 10 s Vorbereitung + 90 s', ks(90) === 100, ks(90));
    check('Kieser Standard 120 s: 10 s Vorbereitung + 120 s', sum('kieser') === 130 && ks(120) === 130, sum('kieser'));
    check('Klassisch Standard: 10 + 3×30 + 2×10 = 120 s', sum('classic') === 120, sum('classic'));
    check('Klassisch wählbar: 2 Sätze × 20 s = 10 + 40 + 10 = 60 s', sum('classic', { classicSets: 2, classicSeconds: 20 }) === 60, sum('classic', { classicSets: 2, classicSeconds: 20 }));
    // Zirkel: 3 Übungen, 2 Runden, 20 s: 10 + 6×20 + 2×(2×10) + 30 = 200 s; jede Übung genau einmal "erledigt"
    const cm = D.modeById('circuit', { circuitRounds: 2, circuitSeconds: 20 }), cbl = App.Programs.buildBlocks({ exerciseIds: ['plank', 'bird_dog', 'superman'] }, cm);
    check('Zirkel: Gesamtdauer 200 s', App.Programs.totalSeconds(cbl) === 200, App.Programs.totalSeconds(cbl));
    check('Zirkel: 6 Arbeitsblöcke, je Übung ein Abschluss, Reihenfolge stimmt',
      cbl.filter(b => b.type === 'work').length === 6 && cbl.filter(b => b.exerciseEnd).length === 3 &&
      cbl.filter(b => b.type === 'work').map(b => b.exercise.id).join() === 'plank,bird_dog,superman,plank,bird_dog,superman');
    const co = App.Programs.buildBlocks({ exerciseIds: ['plank', 'bird_dog'] }, D.modeById('circuit', { circuitRounds: 1, circuitSeconds: 20 }), { plank: 5, bird_dog: -5 });
    check('Zirkel: Schwierigkeits-Anpassung ±5 s je Übung', co.filter(b => b.type === 'work').map(b => b.duration).join() === '25,15');
    check('Schwierigkeit: Kieser +5 s, Klassisch -5 s je Satz', App.Programs.totalSeconds(App.Programs.buildBlocks({ exerciseIds: ['plank'] }, D.modeById('kieser'), { plank: 5 })) === 135 &&
      App.Programs.totalSeconds(App.Programs.buildBlocks({ exerciseIds: ['plank'] }, D.modeById('classic'), { plank: -5 })) === 10 + 3 * 25 + 20);
    const km = D.modeById('kieser').buildBlocks(ex)[1].motion;
    check('Kieser-Zyklus 4/2/4/2', km(0).p === 0 && km(4).p === 1 && km(5).cue === 'Halten' && km(8).p === 0.5 && km(10).p === 0 && km(11).cue === 'Halten');
    check('Stretch-Programm 5 Übungen', App.Programs.stretchForAreas(['upper']).exerciseIds.length === 5 && App.Programs.stretchForAreas(['upper', 'core']).exerciseIds.length === 10);

    // 3b. HIIT + Kraft: HIIT-Teil im Intervall (2 Runden, 30 s / 15 s, 60 s Rundenpause), danach Klassisch
    //     HIIT: 10 + 4×30 + 15 + 60 + 15 = 220 s; Plank klassisch 120 s + 5 s (Wechsel Stand -> Boden) -> 345 s
    const hb = App.Programs.buildBlocks({ exerciseIds: ['hampelmann', 'high_knees', 'plank'] }, D.modeById('classic'), {}, D.modeById('hiit', { hiitRounds: 2, hiitWork: 30, hiitRest: 15 }));
    const hw = hb.filter(b => b.type === 'work');
    check('HIIT + Kraft: Dauer 345 s', App.Programs.totalSeconds(hb) === 345, App.Programs.totalSeconds(hb));
    // 3c. Seitenwechsel (einseitige Übung: geplante Zeit je Seite, dazwischen 5 s Pause mit langem Ton) und längere Vorbereitung bei Lagewechsel/neuem Material
    const sw = App.Programs.buildBlocks({ exerciseIds: ['bulgarian_split_squat'] }, D.modeById('kieser', { kieserSeconds: 60 }));
    check('Seitenwechsel: 60 s je Seite in einem Block, 5 s Unterbrechung nach Seite 1, Dauer 125 s',
      sw.length === 2 && sw[1].duration === 125 && sw[1].sides === 2 && sw[1].pause && sw[1].pause.at === 60 && sw[1].pause.len === 5 && sw[1].exerciseEnd && App.Programs.totalSeconds(sw) === 10 + 125, sw.map(b => b.duration).join());
    (function () {   // Timer: Übungszeit steht in der Unterbrechung still, danach geht es weiter
      const t = App.Timer(sw, {}); t.advance(10 + 20); let s = t.state(); const a = s.workRemaining;
      t.advance(42); s = t.state(); const pz = s.paused && s.workRemaining === 60 && s.workElapsed === 60 && Math.round(s.pauseRemaining) === 3 && /Seite 2/.test(s.motion.cue);
      t.advance(4); s = t.state(); const after = !s.paused && s.workElapsed === 61 && s.workRemaining === 59;
      check('Timer: 5 s Stillstand nach Seite 1 (Anzeige friert ein), danach weiter', a === 100 && pz && after, JSON.stringify([a, pz, after]));
    })();
    const ov = App.Programs.buildBlocks({ exerciseIds: ['bulgarian_split_squat', 'plank'] }, D.modeById('kieser', { kieserSeconds: 60 }), {}, undefined, { bulgarian_split_squat: false, plank: true }).filter(b => b.type === 'work');
    check('Markierung überschreibt die Voreinstellung (aus/an), Dehnung mit Seitenwechsel ist markiert',
      !ov[0].pause && ov[0].duration === 60 && ov[1].pause && ov[1].duration === 125 && D.byId.st_brust.oneSided && D.byId.st_bizeps.oneSided &&
      App.Programs.buildBlocks({ exerciseIds: ['st_schulter'], items: [{ id: 'st_schulter', secondsEach: 40 }] }, D.modeById('stretch')).some(b => b.pause));
    {   // Seitenwechsel gilt für alle Arten: HIIT-Intervall, Dehnen (40 s je Seite), Zirkel; Seite 2 beginnt den Bewegungsablauf von vorn
      const hs = App.Programs.buildBlocks({ exerciseIds: ['ausfallschritt'] }, D.modeById('hiit', { hiitRounds: 1, hiitWork: 20, hiitRest: 10 })).filter(b => b.type === 'work');
      const ss = App.Programs.buildBlocks({ exerciseIds: ['st_schulter'], items: [{ id: 'st_schulter', secondsEach: 40 }] }, D.modeById('stretch')).filter(b => b.type === 'work');
      const m1 = ss[0].motion(5), m2 = ss[0].motion(40 + 5);
      check('Seitenwechsel bei HIIT (20 s -> 45 s) und Dehnen (40 s -> 85 s), Seite 2 startet neu', hs.every(b => b.duration === 45 && b.pause.at === 20) && ss[0].duration === 85 && ss[0].pause.at === 40 &&
        m1.p === m2.p && /Seite 1/.test(m1.cue) && /Seite 2/.test(m2.cue), hs.map(b => b.duration).join() + '/' + ss[0].duration);
    }
    {   // Warm-up: 4-5 Min., Cardio zuerst, dann Mobilität passend zum Bereich, beachtet Filter, Festhalten, zählt nur als Zeit
      const P = App.Programs, wm = D.modeById('warmup'), isC = id => D.byId[id].category === 'hiit';
      let okLen = true, okOrder = true, okArea = true, okFilter = true, okKeep = true, lens = [];
      for (let r = 0; r < 40; r++) {
        const areas = [['upper'], ['lower'], ['core'], ['hiit'], ['upper', 'lower', 'core']][r % 5];
        const w = P.buildWarmup(areas), secs = P.totalSeconds(P.buildBlocks(w, wm)); lens.push(Math.round(secs));
        if (secs < 220 || secs > 310) okLen = false;
        const firstM = w.exerciseIds.findIndex(id => !isC(id));
        if (firstM < 2 || w.exerciseIds.slice(firstM).some(isC) || w.exerciseIds.slice(firstM).some(id => D.byId[id].category !== 'stretch')) okOrder = false;
        if (areas.length === 1 && areas[0] === 'upper' && !w.exerciseIds.filter(id => !isC(id)).every(id => /shoulder|arm_|tspine|open_book|wall_rot|schulterblatt/.test(id))) okArea = false;
        if (areas.length === 1 && areas[0] === 'lower' && w.exerciseIds.filter(id => !isC(id)).some(id => /shoulder|arm_circ|schulterblatt|tspine/.test(id))) okArea = false;
        const f = P.buildWarmup(areas, null, null, null, { noJump: true, kneeFriendly: true, gear: { Stuhl: false } });
        if (f.exerciseIds.some(id => !P.allowed(D.byId[id], { noJump: true, kneeFriendly: true, gear: { Stuhl: false } }))) okFilter = false;
        const keep = {}; keep[w.exerciseIds[0]] = true; keep[w.exerciseIds[w.exerciseIds.length - 1]] = true;
        const w2 = P.buildWarmup(areas, null, keep, w);
        if (w2.exerciseIds.indexOf(w.exerciseIds[0]) < 0 || w2.exerciseIds.indexOf(w.exerciseIds[w.exerciseIds.length - 1]) < 0 || new Set(w2.exerciseIds).size !== w2.exerciseIds.length) okKeep = false;
      }
      check('Warm-up dauert 4-5 Min. (220-310 s inkl. Wechsel)', okLen, lens.slice(0, 8).join(','));
      check('Warm-up: zuerst Cardio (mind. 2), danach nur Mobilität', okOrder);
      check('Warm-up passt zum gewählten Bereich (Oberkörper: Schulter/Brustwirbelsäule, Unterkörper: keine Schulter)', okArea);
      check('Warm-up beachtet Filter (ohne Sprünge/Knie/Material)', okFilter);
      check('Warm-up: Festhalten bleibt beim Neu würfeln, keine Doppelten', okKeep);
      check('Warm-up-Statistik: eigene Art, aber nur Zeit/Punkt (after), keine Einheit',
        App.Stats.kindOf({ kind: 'warmup', areaIds: ['upper'] }) === 'warmup' && App.Stats.kindOf({ kind: 'strength', areaIds: ['upper'] }) === 'kraft');
    }
    const pre = ids => App.Programs.buildBlocks({ exerciseIds: ids }, D.modeById('kieser', { kieserSeconds: 60 })).filter(b => b.type === 'prepare').map(b => b.duration);
    check('Vorbereitung +5 s bei Boden/Stand-Wechsel oder neuem Material, sonst normal',
      pre(['plank', 'dead_bug']).join() === '10,10' && pre(['plank', 'hampelmann']).join() === '10,15' && pre(['hampelmann', 'plank']).join() === '10,15' &&
      pre(['hampelmann', 'goblet_squat']).join() === '10,15' && pre(['bizeps_curl', 'hammer_curl']).join() === '10,10', pre(['plank', 'hampelmann']).join());
    check('HIIT + Kraft: Reihenfolge, Indizes und Abschlüsse stimmen',
      hw.map(b => b.exercise.id + b.exerciseIndex).join() === 'hampelmann0,high_knees1,hampelmann0,high_knees1,plank2,plank2,plank2' &&
      hb.every(b => b.exerciseCount === 3) && hb.filter(b => b.exerciseEnd).length === 3 && hw[3].nextEx === D.byId.plank);
    const ho = App.Programs.buildBlocks({ exerciseIds: ['burpee'] }, D.modeById('kieser'));
    check('Nur HIIT: Kraftstil wird ignoriert', ho.filter(b => b.type === 'work').length === C2.hiit.rounds.def && ho[1].duration === C2.hiit.work.def);

    // 4. Timer mit simulierter Zeit
    const events = [], blocks = App.Programs.buildBlocks({ exerciseIds: ['plank', 'bird_dog'] }, D.modeById('classic'));
    const t = App.Timer(blocks, { onBlockStart: (b, i) => events.push('s' + i), onBlockEnd: (b, i) => events.push('e' + i), onFinish: () => events.push('F') });
    const total = App.Programs.totalSeconds(blocks);
    t.advance(0); t.advance(10.5);
    check('Timer wechselt von Vorbereitung zu Satz 1', t.state().index === 1 && Math.abs(t.state().elapsed - 0.5) < 1e-9);
    t.advance(total);      // weit über das Ende hinaus
    check('Timer beendet genau einmal', t.isFinished() && events.filter(e => e === 'F').length === 1 && events.filter(e => e.charAt(0) === 'e').length === blocks.length);

    // 4b. Material-Übersicht
    const gear = App.Programs.equipmentSummary(['superman', 'bizeps_curl', 'schulterdruecken', 'kurzhantelrudern', 'trizeps_dip', 'kettlebell_swing']);
    const g = n => gear.filter(x => x.item === n)[0];
    check('Material: Matte erkannt', !!g('Matte') && g('Matte').usedBy[0] === 'Superman');
    check('Material: Hanteln nach Gewicht gruppiert', !!g('Kurzhanteln') && g('Kurzhanteln').weights.mittel.length === 2 && g('Kurzhanteln').weights.schwer[0] === 'Kurzhantelrudern');
    check('Material: Hocker/Bank + Kettlebell', !!g('Hocker / Bank / Stuhl') && !!g('Kettlebell'));
    check('Material: Programm ohne Equipment liefert leere Liste', App.Programs.equipmentSummary(['wall_sit']).length === 1);   // nur freie Wand

    // 4c. Töne: Doppelping bei Start/Ende jedes Satzes, letzter Block jeder Übung markiert
    const cb = App.Programs.buildBlocks({ exerciseIds: ['plank'] }, D.modeById('classic'));
    check('Klassisch: 3 Sätze mit Doppelping Start/Ende', cb.filter(b => b.type === 'work' && b.sound === 'double' && b.endSound === 'double').length === 3 && cb.filter(b => b.exerciseEnd).length === 1);

    // 4d. Animation: Standfuß bleibt bei der Kniebeuge an derselben Stelle (kein "Hüpfen")
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), pl = App.Animation.createPlayer(svg);
    pl.setExercise(D.byId.kniebeuge);
    const ankle = p => { pl.render(p); const pts = svg.querySelectorAll('polyline')[2].getAttribute('points').trim().split(' '); return pts[pts.length - 1].split(',').map(Number); };
    const a0 = ankle(0), a5 = ankle(0.5), a1 = ankle(1);
    check('Kniebeuge: Fuß bleibt am Boden und an derselben Stelle', [a5, a1].every(a => Math.abs(a[0] - a0[0]) < 0.2 && Math.abs(a[1] - a0[1]) < 0.2), a0 + ' / ' + a5 + ' / ' + a1);

    // Yoga-Stil: alle Übungen rendern ohne ungültige Werte
    let yOk = true, yBad = '';
    all.concat(D.FOAM).forEach(function (e) {
      const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), yp = App.AnimationYoga.createPlayer(sv);
      try { yp.setExercise(e); [0, 0.5, 1].forEach(k => yp.render(k)); } catch (x) { yOk = false; yBad += e.id + ':' + x.message + ' '; }
      if (/NaN|undefined/.test(sv.innerHTML)) { yOk = false; yBad += e.id + ' NaN '; }
    });
    check('Yoga-Stil: alle Übungen werden gerendert', yOk, yBad.slice(0, 200));

    // Faszienrolle: Körperstelle bleibt auf der Rolle, Stütze (Hände/Füße/Knie) nahe am Boden
    let rollOk = true, rollInfo = '';
    D.FOAM.forEach(function (e) {
      pl.setExercise(e);
      [0, 0.5, 1].forEach(function (p) {
        pl.render(p);
        const lows = Array.prototype.map.call(svg.querySelectorAll('polyline.fig-limb'), l => Math.max.apply(null, l.getAttribute('points').split(' ').map(q => +q.split(',')[1])));
        const low = Math.max.apply(null, lows);
        if (low < App.Config.stage.floorY - 6 || low > App.Config.stage.floorY + 6) { rollOk = false; rollInfo += e.id + '@' + p + ':' + low.toFixed(0) + ' '; }
      });
    });
    check('Faszienrolle: Figur liegt auf der Rolle und stützt am Boden', rollOk, rollInfo);
    pl.setExercise(D.byId.thruster);
    const t0 = ankle(0), t1 = ankle(1);
    check('Thruster: Füße bleiben in Hocke und Streckung am Boden', Math.abs(t0[1] - t1[1]) < 0.2 && Math.abs(t0[1] - (App.Config.stage.floorY)) < 0.5, t0 + ' / ' + t1);
    pl.setExercise(D.byId.wadenheben);
    const w0 = ankle(0), w1 = ankle(1);
    check('Wadenheben: Figur hebt sich in den Zehenstand', w1[1] < w0[1] - 5, w0 + ' / ' + w1);

    check('Einseitige Übungen markiert (Bulgarian Split Squat, Seitstütz, Dehnung mit Seitenwechsel), Plank nicht',
      D.byId.bulgarian_split_squat.oneSided && D.byId.side_plank.oneSided && D.byId.st_schulter.oneSided && !D.byId.plank.oneSided);

    check('Profile: Standard = alte Schlüssel/Datei, Name -> eigener Schlüssel und Datei',
      App.Profile.slugOf('Änna Müller!') === 'anna-muller' && App.Profile.slugOf('') === '' &&
      (App.Profile.slug() !== '' || (App.Profile.storageKey() === App.Config.storageKey && App.Profile.remotePath() === 'progress/training-lois.json')));

    const pb = D.modeById('classic').buildBlocks(D.byId.plank)[0];
    check('Vorbereitung: Animation läuft durch, Text bleibt', pb.type === 'prepare' && pb.motion(1.25).p > 0 && pb.motion(1.25).cue === 'Gleich geht es los');
    check('Sync-Dateien: Lois = training-lois.json, Test = training.json', (function () {
      const old = localStorage.getItem(App.Config.profileKey), r = {};
      ['Lois', 'Test', 'Elke'].forEach(n => { App.Profile.set(n); r[n] = App.Profile.remotePath(); });
      old ? localStorage.setItem(App.Config.profileKey, old) : localStorage.removeItem(App.Config.profileKey);
      return r.Lois === 'progress/training-lois.json' && r.Test === 'progress/training.json' && r.Elke === 'progress/training-elke.json';
    })());
    (function () {   // Statistik: Art, durchgeführte Übungen (neu/alt), Zähler, Serie, Wochenminuten
      const ST = App.Stats, now = new Date(2026, 10, 26, 12).getTime(), d = n => new Date(now - n * 864e5).toISOString();
      const H = [
        { date: d(0), kind: 'strength', areaIds: ['upper'], exerciseIds: ['plank', 'dead_bug'], done: ['plank'], completed: false, durationSec: 600 },
        { date: d(1), kind: 'strength', areaIds: ['hiit'], exerciseIds: ['hampelmann'], completed: true, durationSec: 300 },
        { date: d(8), kind: 'stretch', exerciseIds: ['st_child'], completed: true, durationSec: 420 },
        { date: d(9), kind: 'strength', programType: 'reference', exerciseIds: ['plank', 'dead_bug'], ref: { secs: { plank: 90 } }, completed: true, durationSec: 900 },
        { date: d(40), kind: 'foam', exerciseIds: ['plank'], completed: false, durationSec: 60 }];
      const c = ST.counts(H), sm = ST.summary(H, now), wk = ST.weekly(H, 12, now);
      check('Statistik: Arten, Zähler je Übung, Kennzahlen, Wochen',
        H.map(ST.kindOf).join() === 'kraft,hiit,stretch,ref,foam' && c.plank === 2 && c.hampelmann === 1 && !c.dead_bug && c.st_child === 1 &&
        sm.total === 5 && sm.last7 === 2 && sm.last30 === 4 && sm.streak === 2 && sm.perKind.ref.count === 1 && sm.min30 === 37 &&
        wk.length === 12 && Math.round(wk[11].total) === 15 && ST.dayKey(new Date(2026, 0, 5)) === '2026-01-05' && ST.weekStart(new Date(2026, 10, 26)).getDay() === 1,
        JSON.stringify({ c: c, sm: sm, w: wk[11].total }));
    })();
    (function () {   // Yoga-Einheiten fließen in die Statistik ein
      const ST = App.Stats, now = new Date(2026, 10, 26, 12).getTime(), d = n => new Date(now - n * 864e5).toISOString();
      check('Statistik: Yoga-Einheit (Dauer in secs) wird als eigene Art mitgezählt',
        ST.kindOf({ kind: 'yoga', date: d(0), secs: 600 }) === 'yoga' && ST.summary([{ kind: 'yoga', date: d(1), secs: 600, completed: true }], now).min30 === 10 &&
        ST.KINDS.some(k => k.id === 'yoga') && ST.combined([{ date: d(1) }]).length >= 1);
    })();
    check('Profil Lois = Standarddaten, Elke eigene', App.Profile.slugOf('Elke') === 'elke' && App.Profile.slugOf('Lois') === 'lois');

    // 5a. Schwierigkeitsstufen: je Übung gewinnt der jüngere Eintrag
    const ml = App.Store.merge({ updatedAt: 1, levels: { a: { offset: 5, last: 'leicht', t: 10 }, b: { offset: -5, last: 'schwer', t: 50 } }, sessions: [] },
      { updatedAt: 2, levels: { a: { offset: 10, last: 'leicht', t: 20 }, b: { offset: 0, last: 'richtig', t: 40 } }, sessions: [] });
    check('Merge: Schwierigkeitsstufen je Übung nach Zeitstempel', ml.levels.a.offset === 10 && ml.levels.b.offset === -5);

    const mw = App.Store.merge({ updatedAt: 9, sessions: [], weights: { kb_press: { kg: 8, t: 10 }, goblet_squat: { kg: 12, t: 50 } } },
      { updatedAt: 1, sessions: [], weights: { kb_press: { kg: 12, t: 20 }, bizeps_curl: { kg: 3, t: 5 } } });
    const mt = App.Store.merge({ updatedAt: 9, sessions: [], weights: { x: { kg: 5, type: 'KH', t: 10 } } }, { updatedAt: 1, sessions: [], weights: { x: { kg: 6, type: 'KB', t: 20 } } });
    check('Merge: Gewichtsart (KH/KB) bleibt beim neueren Eintrag', mt.weights.x.kg === 6 && mt.weights.x.type === 'KB');
    check('Merge: Gewichte je Übung nach Zeitstempel', mw.weights.kb_press.kg === 12 && mw.weights.goblet_squat.kg === 12 && mw.weights.bizeps_curl.kg === 3);

    const ms = App.Store.merge({ updatedAt: 5, sessions: [{ id: 'r', date: '2026-01-01', t: 20, ref: { felt: { plank: 'leicht' } } }] },
      { updatedAt: 9, sessions: [{ id: 'r', date: '2026-01-01', t: 10, ref: { felt: {} } }] });
    check('Merge: später bearbeitete Session gewinnt (Empfinden im Referenztraining)', ms.sessions.length === 1 && ms.sessions[0].ref.felt.plank === 'leicht');

    // 5. Merge der Fortschrittsdaten
    const m = App.Store.merge({ updatedAt: 1, settings: { x: 1 }, sessions: [{ id: 'a', date: '2026-01-01' }] }, { updatedAt: 2, settings: { x: 2 }, sessions: [{ id: 'a', date: '2026-01-01' }, { id: 'b', date: '2026-01-02' }] });
    check('Merge vereinigt Sessions, neuere Einstellungen gewinnen', m.sessions.length === 2 && m.settings.x === 2);

    document.getElementById('selftest').textContent = out.join('\n'); document.getElementById('selftest').hidden = false;
    document.title = 'SELFTEST ' + (fails.length ? 'FAIL (' + fails.join('; ') + ')' : 'PASS');
  }
  return { run: run };
})();
