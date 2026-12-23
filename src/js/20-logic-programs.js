/* ==========================================================================
   20-logic-programs.js  –  TRAININGSLOGIK (keine UI, kein DOM)
   - Referenztraining (feste Liste) und "intelligenter" Zufallsmodus (Regeln aus App.Data.AREAS)
   - Rahmenbedingungen (ohne Springen, knieschonend, Handgelenke schonen, vorhandenes Material)
   - Ganzkörper: Auswahl nach Bewegungsmustern; gleiche Muster werden innerhalb eines Bereichs seltener gewählt
   - HIIT-Übungen laufen immer zuerst im HIIT-Intervall, danach die Kraftübungen im gewählten Stil
   - Dehnprogramm-Auswahl
   - Umwandlung eines Programms in zeitliche Blöcke für den Timer
   ========================================================================== */
App.Programs = (function () {
  const D = App.Data;
  const areaById = id => D.AREAS.filter(a => a.id === id)[0];

  /** Kürzlich trainierte Übungen werden seltener gewählt (Abwechslung). */
  function recentIds(history, n) {
    const ids = {};
    (history || []).slice(-n).forEach(s => (s.exerciseIds || []).forEach(id => { ids[id] = true; }));
    return ids;
  }

  /** Gewicht einer Bewertung (0 = unbewertet = neutral wie 3 Sterne). Hohe Bewertung -> häufiger. */
  const RATING_WEIGHT = { 1: 0.25, 2: 0.6, 3: 1, 4: 1.8, 5: 3 };
  const ratingWeight = r => RATING_WEIGHT[r] || 1;

  /** Gewichtete Zufallsauswahl von `n` verschiedenen Elementen. */
  function pickWeighted(pool, n, weightOf, rnd) {
    const items = pool.slice(), out = [];
    while (out.length < n && items.length) {
      const w = items.map(x => weightOf(x, out)), sum = w.reduce((x, y) => x + y, 0);
      let r = rnd() * sum, i = 0;
      while (i < items.length - 1 && r >= w[i]) { r -= w[i]; i++; }
      out.push(items.splice(i, 1)[0]);
    }
    return out;
  }

  /** Material -> Ausstattung (eine der Alternativen genügt). Wand, Matte, Handtuch und optionales Material sind immer verfügbar. */
  const GEAR = [['KH', /hantel/i], ['KB', /kettlebell/i], ['Band', /band/i], ['Stange', /stange/i], ['Stuhl', /bank|stuhl|stufe|hocker/i]];
  const gearNeeds = ex => ex.equipment.filter(q => !/optional/i.test(q)).map(q => GEAR.filter(g => g[1].test(q)).map(g => g[0])).filter(a => a.length);

  /**
   * Erfüllt eine Übung die Rahmenbedingungen?
   * f = { noJump, kneeFriendly, wristFriendly, gear: { KH, KB, Band, Stange, Stuhl } } (null = alles erlaubt außer Befestigung)
   */
  function allowed(ex, f) {
    if (App.Config.excludeAnchored && ex.needsAnchor) return false;
    if (!f) return true;
    const fl = ex.flags || {};
    if ((f.noJump && fl.jump) || (f.kneeFriendly && fl.knee) || (f.wristFriendly && fl.wrist)) return false;
    return !f.gear || gearNeeds(ex).every(alts => alts.some(k => f.gear[k]));
  }

  /** Mögliche Gewichte (kg) für die Auswahl am Trainingsende; leer = Übung ohne Hantel/Kettlebell. */
  function kgOptions(ex) {
    if (!ex || ex.category === 'stretch' || ex.category === 'foam') return [];
    const s = (ex.equipment || []).join(' '), K = App.Config.kg;
    if (/gummiband/i.test(s)) return K ? App.Config.bandPts.slice() : [];
    return K.KH.concat(K.KB).filter((v, i, a) => a.indexOf(v) === i).sort((x, y) => x - y);   // alle Kräftigungsübungen: alle Gewichte
  }
  /** Einheit der Auswahl: Gummiband in Punkten, sonst kg. */
  function unitOf(ex) { return /gummiband/i.test((ex.equipment || []).join(' ')) ? 'Punkte' : 'kg'; }

  /**
   * Zufallsprogramm für einen Bereich nach den Slot-Regeln: { sub, n } = Unterkategorie, { pat: [...], n } = Bewegungsmuster (Ganzkörper).
   * Gewichtung: Bewertung · kürzlich trainiert ×0.25 · gleiches Bewegungsmuster schon gewählt ×0.3 · vorhandene Gewichte ×1.5.
   * Lassen die Rahmenbedingungen zu wenig übrig, wird aus dem ganzen Bereich aufgefüllt.
   */
  function randomForArea(area, ctx, kept) {
    const recent = recentIds(ctx.history, 3), f = ctx.filter, rt = ctx.ratings || {}, used = ctx.used, chosen = {};
    const inArea = e => area.slots[0].pat ? e.category !== 'hiit' : e.category === area.id;
    const fits = (e, s) => inArea(e) && (s.pat ? s.pat.indexOf(e.pattern) >= 0 : e.subCategory === s.sub);
    const loaded = e => f && f.gear && /^(KH|KB|KH\/KB)$/.test(e.load) ? 1.5 : 1;
    const weight = (e, out) => (recent[e.id] ? 0.25 : 1) * ratingWeight(rt[e.id]) * loaded(e) *
      (chosen[e.pattern] || out.some(o => o.pattern === e.pattern) ? 0.3 : 1);
    const ids = [];
    // Festgehaltene Übungen belegen ihren Platz: Slot-Größen entsprechend verringern, Muster zählen als gewählt
    const slots = area.slots.map(s => Object.assign({}, s));
    (kept || []).forEach(function (id) {
      const e = D.byId[id], sl = slots.filter(s => s.n > 0 && fits(e, s))[0] || slots.filter(s => s.n > 0)[0];
      if (sl) sl.n--;
      chosen[e.pattern] = true;
    });
    slots.forEach(function (slot) {
      if (slot.n <= 0) return;
      let got = pickWeighted(D.EXERCISES.filter(e => fits(e, slot) && !used[e.id] && allowed(e, f)), slot.n, weight, ctx.rnd);
      if (got.length < slot.n) got = got.concat(pickWeighted(D.EXERCISES.filter(e => inArea(e) && !used[e.id] && got.indexOf(e) < 0 && allowed(e, f)), slot.n - got.length, weight, ctx.rnd));
      got.forEach(e => { used[e.id] = true; chosen[e.pattern] = true; ids.push(e.id); });
    });
    return ids;
  }
  const slotCount = area => area.slots.reduce((s, x) => s + x.n, 0);

  /**
   * Neu mischen mit Festhalten: festgehaltene Einträge bleiben an ihrer Position, alle anderen Positionen bekommen der Reihe nach
   * die neuen Einträge derselben Gruppe (fresh[g]); Überhang wird hinten angehängt, bei Mangel bleibt der alte Eintrag.
   */
  function mergeKeep(old, keep, groupOf, fresh) {
    const q = {}; Object.keys(fresh).forEach(g => { q[g] = fresh[g].slice(); });
    const out = old.map(it => keep[it.id] ? it : ((q[groupOf(it)] || []).shift() || it));
    Object.keys(q).forEach(g => q[g].forEach(n => out.push(n)));
    return out;
  }

  /**
   * Erstellt ein Kraftprogramm.
   * opts: { areaIds: ['hiit','upper',..], programType: 'random'|'reference', history: [...], ratings: {id: 0-5}, filter: {...}, rnd: fn }
   * Rückgabe (Program): { id, type, areaIds, exerciseIds, areaOf } – areaOf[i] = Bereich, aus dem Übung i gewählt wurde (Ganzkörper mischt Kategorien).
   * Keine Übung kommt doppelt vor, auch wenn mehrere Bereiche gewählt sind.
   * Referenztraining ignoriert die Bereichsauswahl (immer alle 3 Kraftbereiche, immer dieselben Übungen).
   */
  function buildProgram(opts) {
    if (opts.programType === 'reference') return { id: 'ref-' + Date.now(), type: 'reference', areaIds: ['upper', 'core', 'lower'], exerciseIds: D.REFERENCE.slice() };
    const ctx = { history: opts.history, ratings: opts.ratings, filter: opts.filter || null, rnd: opts.rnd || Math.random, used: {} };
    const order = D.AREAS.map(a => a.id).filter(id => opts.areaIds.indexOf(id) >= 0);   // feste Reihenfolge
    let ids = [], areaOf = [];
    const prev = opts.prev, keep = {};
    if (prev && opts.keep) prev.exerciseIds.forEach(id => { if (opts.keep[id]) { keep[id] = true; ctx.used[id] = true; } });
    if (prev && Object.keys(keep).length) {            // Neu mischen: nur nicht festgehaltene Übungen ersetzen
      const old = prev.exerciseIds.map((id, i) => ({ id: id, g: prev.areaOf[i] })), fresh = {};
      order.forEach(a => { fresh[a] = randomForArea(areaById(a), ctx, old.filter(o => keep[o.id] && o.g === a).map(o => o.id)).map(id => ({ id: id, g: a })); });
      const merged = mergeKeep(old, keep, o => o.g, fresh);
      return { id: 'prog-' + Date.now(), type: 'random', areaIds: order, exerciseIds: merged.map(o => o.id), areaOf: merged.map(o => o.g) };
    }
    order.forEach(function (id) {
      const got = randomForArea(areaById(id), ctx);
      ids = ids.concat(got); areaOf = areaOf.concat(got.map(() => id));
    });
    return { id: 'prog-' + Date.now(), type: 'random', areaIds: order, exerciseIds: ids, areaOf: areaOf };
  }

  /** Passendes Dehnprogramm zu trainierten Bereichen (mehrere Bereiche -> aneinandergehängt). */
  function stretchForAreas(areaIds) {
    const progs = D.STRETCH_PROGRAMS.filter(p => p.forAreas.some(a => areaIds.indexOf(a) >= 0));
    return buildStretch(progs.map(p => p.id));
  }

  const shuffled = (a, rnd) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

  /** StretchProgram aus einer oder mehreren Programm-IDs. */
  function buildStretch(programIds, rnd, keep, prev) {
    const progs = programIds.map(id => D.STRETCH_PROGRAMS.filter(p => p.id === id)[0]).filter(Boolean);
    let items = [];
    const kept = prev && keep ? prev.items.filter(i => keep[i.id]) : [];
    const claimed = {}; kept.forEach(i => { claimed[i.id] = true; });
    // Je Programm zufällige Reihenfolge; Programme mit `pick` (Mobilität) ziehen nur so viele Übungen aus ihrem größeren Pool
    const counted = {};
    progs.forEach(function (p) {
      const mine = kept.filter(i => p.exerciseIds.indexOf(i.id) >= 0 && !counted[i.id]).map(i => { counted[i.id] = true; return i; }).length;
      shuffled(p.exerciseIds.filter(id => !claimed[id]), rnd || Math.random).slice(0, Math.max(0, Math.min(p.pick || 99, p.exerciseIds.length) - mine))
        .forEach(id => { if (!items.some(i => i.id === id)) items.push({ id: id, secondsEach: p.secondsEach }); });   // gemeinsame Übungen nur einmal
    });
    if (kept.length) items = mergeKeep(prev.items, keep, () => 0, { 0: items });
    return { id: 'stretch-' + Date.now(), type: 'stretch', label: progs.map(p => p.label).join(' + '),
      areaIds: [], programIds: programIds, exerciseIds: items.map(i => i.id), items: items };
  }

  /**
   * Faszienrollen-Programm aus Bereichen (App.Data.FOAM_AREAS): zufällige Auswahl je Bereich, keine Doppelten.
   * Reihenfolge: Unterkörper -> Rumpf -> Oberkörper (von unten nach oben).
   */
  function buildFoam(areaIds, rnd, keep, prev) {
    rnd = rnd || Math.random;
    const want = {}, areas = D.FOAM_AREAS.filter(a => areaIds.indexOf(a.id) >= 0);
    areas.forEach(a => Object.keys(a.from).forEach(k => { want[k] = Math.max(want[k] || 0, a.from[k]); }));
    let items = [];
    const kept = prev && keep ? prev.items.filter(i => keep[i.id]) : [], fresh = {};
    ['lower', 'core', 'upper'].forEach(k => {
      const mine = kept.filter(i => D.byId[i.id].area === k).length;
      fresh[k] = want[k] ? shuffled(D.FOAM.filter(e => e.area === k && !kept.some(i => i.id === e.id)), rnd).slice(0, Math.max(0, want[k] - mine)).map(e => ({ id: e.id, secondsEach: e.secondsEach })) : [];
      if (!kept.length) items = items.concat(fresh[k]);
    });
    if (kept.length) items = mergeKeep(prev.items, keep, i => D.byId[i.id].area, fresh);
    return { id: 'foam-' + Date.now(), type: 'foam', label: '🧽 Faszienrolle · ' + areas.map(a => a.label).join(' + '),
      areaIds: [], foamAreas: areas.map(a => a.id), exerciseIds: items.map(i => i.id), items: items };
  }

  /**
   * Warm-up (4-5 Min.): zuerst lockeres Cardio (2, bei reinem HIIT 3 Übungen; ohne Sprünge zuerst), danach dynamische Mobilität passend zu den
   * gewählten Bereichen (reihum aus den Bereichs-Pools). Beachtet Filter (Sprünge/Knie/Handgelenk/Material); keep/prev wie beim Dehnen (Festhalten).
   */
  const WARM_CARDIO = ['a_march', 'schattenboxen', 'lateral_shuffle', 'carioca', 'hampelmann', 'anfersen', 'high_knees', 'a_skip'];
  const WARM_MOB = {
    upper: ['m_shoulder_cars', 'm_arm_circles', 'm_tspine_rot', 'm_open_book', 'm_wall_rotation', 'st_schulterblatt'],
    lower: ['m_9090_switch', 'm_cossack', 'm_adductor_rock', 'm_wgs', 'm_knee_to_wall', 'm_ankle_circles', 'm_calf_dynamic'],
    core: ['st_catcow', 'm_open_book', 'm_tspine_rot', 'm_wgs', 'm_chair_ext'],
    hiit: ['m_wgs', 'm_cossack', 'm_ankle_circles', 'm_shoulder_cars', 'm_calf_dynamic', 'm_arm_circles']
  };
  const WARM_TARGET = 240, WARM_MAX = 290, WARM_CARDIO_SECS = 40, WARM_MOB_SECS = 30;
  function buildWarmup(areaIds, rnd, keep, prev, filter) {
    rnd = rnd || Math.random;
    const ok = id => D.byId[id] && allowed(D.byId[id], filter);
    const isC = id => D.byId[id].category === 'hiit';
    const kept = prev && keep ? prev.items.filter(i => keep[i.id]) : [];
    const claimed = {}; kept.forEach(i => { claimed[i.id] = true; });
    const estOf = it => 8 + 5 + (D.byId[it.id].oneSided ? 2 * it.secondsEach + 5 : it.secondsEach);
    const areas = (areaIds || []).filter(a => WARM_MOB[a] || a === 'full');
    const hiitOnly = areas.length > 0 && areas.every(a => a === 'hiit'), want = hiitOnly ? 3 : 2;
    const keptC = kept.filter(i => isC(i.id)).length;
    const freshC = shuffled(WARM_CARDIO.filter(id => ok(id) && !claimed[id]), rnd).slice(0, Math.max(0, want - keptC))
      .sort((a, b) => !!D.byId[a].flags.jump - !!D.byId[b].flags.jump).map(id => ({ id: id, secondsEach: WARM_CARDIO_SECS }));
    const pools = (areas.length ? areas : ['upper', 'lower', 'core']).reduce((l, a) => l.concat(a === 'full' ? [WARM_MOB.upper, WARM_MOB.lower, WARM_MOB.core] : [WARM_MOB[a]]), []);
    const sh = pools.map(p => shuffled(p.filter(id => ok(id) && !claimed[id]), rnd)), cand = [];
    for (let k = 0; k < 8; k++) sh.forEach(p => { if (p[k] && cand.indexOf(p[k]) < 0) cand.push(p[k]); });
    let total = kept.concat(freshC).reduce((s, i) => s + estOf(i), 0);
    const freshM = [];
    cand.forEach(id => {
      const it = { id: id, secondsEach: WARM_MOB_SECS };
      if (total < WARM_TARGET && total + estOf(it) <= WARM_MAX) { freshM.push(it); total += estOf(it); }
    });
    let items = kept.length ? mergeKeep(prev.items, keep, i => isC(i.id) ? 'c' : 'm', { c: freshC, m: freshM }) : freshC.concat(freshM);
    const rank = i => isC(i.id) ? 0 : onFloor(D.byId[i.id]) ? 2 : 1;            // Cardio, dann stehend, dann Boden (weniger Umbauen)
    items = items.map((i, n) => ({ i: i, n: n })).sort((a, b) => rank(a.i) - rank(b.i) || a.n - b.n).map(x => x.i);
    return { id: 'warm-' + Date.now(), type: 'warmup', label: 'Warm-up', areaIds: areaIds || [], exerciseIds: items.map(i => i.id), items: items };
  }

  /**
   * Programm + Modus -> flache Blockliste (TrainingSession-Ablauf).
   * Jeder Block erhält exerciseIndex/exerciseCount für die Anzeige.
   */
  function buildBlocks(program, mode, offsets, hiitMode, sides) { return adjustBlocks(buildRaw(program, mode, offsets, hiitMode), sides); }
  function buildRaw(program, mode, offsets, hiitMode) {
    const items = program.items || program.exerciseIds.map(id => ({ id: id }));
    const isH = it => D.byId[it.id].category === 'hiit';
    const h = mode.kind === 'strength' && mode.id !== 'hiit' ? items.filter(isH) : [];
    if (!h.length) return blocksFor(items, mode, offsets);
    // HIIT-Teil (steht im Programm immer vorne) im Intervall, danach Kraft im gewählten Stil; Indizes über das ganze Programm
    const rest = items.filter(it => !isH(it)), n = items.length;
    const hb = blocksFor(h, hiitMode || D.modeById('hiit'), offsets), sb = rest.length ? blocksFor(rest, mode, offsets) : [];
    hb.forEach(b => { b.exerciseCount = n; if (b.nextEx === null && rest.length) b.nextEx = D.byId[rest[0].id]; });
    sb.forEach(b => { b.exerciseIndex += h.length; b.exerciseCount = n; });
    return hb.concat(sb);
  }

  /* Seitenwechsel: Die geplante Zeit gilt JE SEITE (Übung dauert doppelt so lang). Die Übung bleibt EIN Block;
     nach Seite 1 hält die Übungszeit 5 s an (block.pause), siehe App.Timer. Gilt für Kraft, HIIT, Dehnen und Faszienrolle. */
  const SIDE_PAUSE = 5, EXTRA_PREPARE = 5;
  const FLOOR_POS = ['Rückenlage', 'Bauchlage', 'Vierfüßler', 'Stütz', 'kniend', 'sitzend'];
  const FLOOR_IDS = ['st_gesaess', 'st_catcow', 'st_child', 'st_cobra', 'st_rotation', 'st_thread', 'm_9090_switch', 'm_9090_stretch', 'm_adductor_rock', 'm_frog', 'm_open_book', 'm_tspine_rot'];
  const onFloor = ex => ex.category === 'foam' || FLOOR_POS.indexOf(ex.position) >= 0 || FLOOR_IDS.indexOf(ex.id) >= 0;
  const needsOf = ex => (ex.equipment || []).filter(q => !/optional/i.test(q)).map(canon).filter(n => n !== 'Matte');
  /** Lagewechsel (Boden ↔ Stand) oder neues Material -> mehr Zeit zum Umbauen. */
  const changeover = (a, b) => onFloor(a) !== onFloor(b) || needsOf(b).some(n => needsOf(a).indexOf(n) < 0);

  /** Übung mit Seitenwechsel? Markierung des Benutzers (sides[id] = true/false) hat Vorrang vor der Voreinstellung (oneSided). */
  const isSided = (ex, sides) => sides && sides[ex.id] !== undefined ? !!sides[ex.id] : !!ex.oneSided;
  function adjustBlocks(blocks, sides) {
    const out = []; let prev = null;
    blocks.forEach(function (b) {
      if (prev && b.exercise !== prev && b.type !== 'work' && changeover(prev, b.exercise)) b.duration += EXTRA_PREPARE;
      prev = b.exercise;
      if (b.type === 'work' && isSided(b.exercise, sides) && b.duration > 0) {
        const h = b.duration, m = b.motion;            // h = geplante Zeit je Seite
        out.push(Object.assign({}, b, { duration: 2 * h + SIDE_PAUSE, sides: 2, pause: { at: h, len: SIDE_PAUSE },
          motion: t => { const x = m(t < h ? t : t - h); return { p: x.p, cue: 'Seite ' + (t < h ? 1 : 2) + ' · ' + x.cue }; } }));
      } else out.push(b);
    });
    return out;
  }

  function blocksFor(items, mode, offsets) {
    const blocks = [], off = id => (offsets && offsets[id]) || 0;
    if (mode.buildAll) return mode.buildAll(items.map(it => ({ ex: D.byId[it.id], offset: off(it.id) })));   // z. B. Zirkel
    items.forEach(function (it, i) {
      const bl = mode.buildBlocks(D.byId[it.id], { secondsEach: it.secondsEach, offset: off(it.id) });
      bl.forEach(function (b) { b.exerciseIndex = i; b.exerciseCount = items.length; b.exerciseEnd = false; blocks.push(b); });
      bl[bl.length - 1].exerciseEnd = true;           // letzter Block einer Übung (für Zählung/Abschluss)
    });
    return blocks;
  }

  const totalSeconds = blocks => blocks.reduce((s, b) => s + b.duration, 0);

  /** Kanonische Materialnamen (Schreibvarianten in den Daten werden zusammengeführt). */
  const CANON = [[/^kurzhantel/i, 'Kurzhanteln'], [/^(bank|stufe|stuhl)/i, 'Hocker / Bank / Stuhl'], [/^band/i, 'Band / Kabel (befestigt)'], [/^gummiband/i, 'Gummiband'],
    [/^matte/i, 'Matte'], [/^klimmzug/i, 'Klimmzugstange'], [/^kettlebell/i, 'Kettlebell'], [/^wand/i, 'freie Wand'], [/^faszienrolle/i, 'Faszienrolle']];
  const canon = n => { const c = CANON.filter(x => x[0].test(n))[0]; return c ? c[1] : n.replace(/\s*\(optional\)/, ''); };

  /**
   * Materialübersicht für eine Liste von Übungs-IDs.
   * Rückgabe: [{ item, optional, weights: {leicht:[namen],..}|null, usedBy:[namen] }]
   * "optional" = nur optional benötigt; Hanteln werden nach Gewichtsklasse gruppiert.
   */
  function equipmentSummary(exerciseIds) {
    const map = {}, order = [];
    exerciseIds.forEach(function (id) {
      const ex = D.byId[id];
      (ex.equipment || []).forEach(function (raw) {
        const item = canon(raw), opt = /optional/i.test(raw);
        if (!map[item]) { map[item] = { item: item, optional: true, weights: null, usedBy: [] }; order.push(item); }
        const m = map[item]; if (!opt) m.optional = false;
        if (m.usedBy.indexOf(ex.name) < 0) m.usedBy.push(ex.name);
        if (ex.weight && /hantel|kettlebell/i.test(item)) { m.weights = m.weights || {}; (m.weights[ex.weight] = m.weights[ex.weight] || []).push(ex.name); }
      });
    });
    const rank = { 'Matte': 0, 'Kurzhanteln': 1, 'Kettlebell': 2 };
    return order.map(k => map[k]).sort((a, b) => (rank[a.item] == null ? 9 : rank[a.item]) - (rank[b.item] == null ? 9 : rank[b.item]));
  }

  return { allowed: allowed, kgOptions: kgOptions, unitOf: unitOf, slotCount: slotCount, buildProgram: buildProgram, buildStretch: buildStretch, buildFoam: buildFoam, buildWarmup: buildWarmup, stretchForAreas: stretchForAreas,
    buildBlocks: buildBlocks, isSided: isSided, totalSeconds: totalSeconds, equipmentSummary: equipmentSummary, ratingWeight: ratingWeight, areaById: areaById };
})();
