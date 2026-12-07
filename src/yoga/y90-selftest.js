/* ==========================================================================
   y90-selftest.js  –  Yoga: Selbsttest. Aufruf: yoga.html#selftest
   Prüft Posen-Geometrie (Bodenkontakte), Abläufe, Sprachtexte und Flow-Aufbau.
   Ergebnis in <pre id="selftest"> und Seitentitel "SELFTEST PASS/FAIL" (tests/run-yoga-selftest.py).
   ========================================================================== */
App.YSelfTest = (function () {
  function run() {
    const out = [], fails = [];
    const check = (name, ok, info) => { out.push((ok ? 'PASS ' : 'FAIL ') + name + (info ? ' – ' + info : '')); if (!ok) fails.push(name); };
    const D = App.YData, Y = App.YPose;

    check('Haltungen: Pflichtfelder', D.POSES.every(p => p.id && p.de && p.sa && p.say && p.how && p.how.length && p.mistakes && p.effect && p.easy), D.POSES.length + ' Haltungen');
    check('Haltungen: IDs eindeutig', new Set(D.POSES.map(p => p.id)).size === D.POSES.length);
    const geo = [];
    D.POSES.forEach(p => { const pr = Y.check(p.resolved); if (pr.length) geo.push(p.id + ': ' + pr.join(', ')); });
    check('Geometrie: geforderte Bodenkontakte liegen auf', !geo.length, geo.join(' | '));
    check('Geometrie: alle Werte endlich', D.POSES.every(p => Y.bodyPoints(Y.joints(p.resolved)).every(o => isFinite(o.p[0]) && isFinite(o.p[1]))));

    D.ROUTINES.forEach(r => {
      const missing = r.steps.filter(s => !D.byId[s.p]).map(s => s.p);
      check('Ablauf ' + r.id + ': alle Haltungen vorhanden', !missing.length, missing.join());
      ['short', 'normal', 'long'].forEach((lid, i) => {
        const f = App.Config.yoga.lengths[i].factor, sec = App.YFlow.seconds(r, { factor: f, breath: 6 });
        out.push('INFO ' + r.id + ' ' + lid + ': ' + (sec / 60).toFixed(1) + ' Min.');
      });
      const nrm = App.YFlow.seconds(r, { factor: 1, breath: 6 }) / 60;
      const rg = r.range || [8, 15];
      check('Ablauf ' + r.id + ': Dauer ' + rg[0] + '–' + rg[1] + ' Min. (Standard)', nrm >= rg[0] && nrm <= rg[1], nrm.toFixed(1) + ' Min.');
      if (r.parts) {
        const n = r.parts.reduce((a, p) => a + p.steps.length, 0), c = App.YUI && App.YUI.compose ? App.YUI.compose(r, [r.parts[0].id]) : null;
        check('Ablauf ' + r.id + ': Teile ergeben alle Schritte; Abwählen kürzt', n === r.steps.length && (!c || c.steps.length === n - r.parts[0].steps.length));
      }
      ['voll', 'kurz', 'still'].forEach(g => {
        const f = App.YFlow.build(r, { guide: g }), bad = f.blocks.filter(b => !(b.duration > 0) || b.cues.some(c => c.t < 0 || c.t > b.duration || !c.text));
        check('Ablauf ' + r.id + ' (' + g + '): Blöcke und Sprachhinweise gültig', !bad.length);
      });
    });
    /* Atemtakt durchgehend: jeder Block beginnt auf einem vollen Atemzug (halbe Flow-Bewegungen auf einem halben) */
    const offBeat = [];
    [4, 5, 7].forEach(br => D.ROUTINES.concat(['hund', 'krieger1', 'kraehe'].map(id => App.YPractice.build(id, { breaths: 6 }))).forEach(r => {
      const fl = App.YFlow.build(r, { breath: br, guide: 'voll', watch: true }); let t = 0;
      fl.blocks.forEach(b => { const s = fl.steps[b.step], hm = b.kind === 'move' && s && s.b === 0 && ((s.m || 0.5) * 2) % 2 === 1, u = hm ? br / 2 : br;
        if (Math.abs(t / u - Math.round(t / u)) > 0.01) offBeat.push(r.id + '@' + br + 's#' + b.step); t += b.duration; });
    }));
    check('Atemtakt: alle Abschnitte beginnen im Takt (Anzeige läuft durch)', !offBeat.length, offBeat.slice(0, 5).join());
    /* Katze/Kuh ist eine gemeinsame Übung: je Folge nur eine Ansage (kein Ansagen bei jedem Wechsel) */
    const ccBad = [];
    D.ROUTINES.forEach(r => { if (!r.steps.some(s => s.p === 'kuh')) return;
      ['voll', 'kurz'].forEach(g => { const fl = App.YFlow.build(r, { guide: g }), n = fl.blocks.filter(b => fl.steps[b.step] && /^(kuh|katze)$/.test(fl.steps[b.step].p) && b.cues.length).length; if (n !== 1) ccBad.push(r.id + '/' + g + ':' + n); }); });
    check('Katze/Kuh wird nur einmal angesagt', !ccBad.length, ccBad.join());
    /* Hintergrundmusik: Modi, Ambient startet/stoppt ohne Fehler, Sitzungstyp passt zum Modus */
    let musicOk = true, musicMsg = ''; const M = App.YMusic, m0 = M.mode(), s0 = App.Config.audioSession;
    try {
      ['extern', 'ambient', 'tracks', 'off'].forEach(m => { M.setMode(m); if (App.Config.audioSession !== (m === 'extern' ? 'ambient' : 'playback')) { musicOk = false; musicMsg = 'Sitzung ' + m; } });
      M.setMode('ambient'); M.start(); M.duck(1); M.stop();
    } catch (e) { musicOk = false; musicMsg = e.message; }
    M.setMode(m0); App.Config.audioSession = s0;
    check('Musik: Modi und Ambient-Klang ohne Fehler', musicOk, musicMsg);
    const f = App.YFlow.build(D.ROUTINES[0], { guide: 'voll', knee: true, wrist: true });
    check('Flow: Sprachhinweise vorhanden (voll)', f.blocks.reduce((a, b) => a + b.cues.length, 0) > 40);
    check('Flow: still = keine Sprache', App.YFlow.build(D.ROUTINES[0], { guide: 'still' }).blocks.every(b => !b.cues.length));
    const tm = App.Timer(f.blocks.slice(0, 3), {}); tm.advance(0); tm.advance(f.blocks[0].duration + 0.5);
    check('Timer läuft über Yoga-Blöcke', tm.state().index >= 1);
    /* Probeübung je Haltung: Daten vollständig, Weg hinein endet in der Haltung, Ansagen überschneiden sich nicht */
    const prBad = D.POSES.filter(p => { const q = p.practice; return !q || !D.byId[q.start] || !q.in.length || q.in[q.in.length - 1][0] !== p.id || !q.out.length || [q.start, 'berg', 'kind', 'savasana'].indexOf(q.out[q.out.length - 1][0]) < 0 || !(q.watch && q.watch.length) || q.in.concat(q.out).some(e => !D.byId[e[0]] || !e[1]); }).map(p => p.id);
    check('Probeübung: alle Haltungen mit Einstieg, Rückweg und Fehlerhinweisen', !prBad.length, prBad.join());
    const ov = [];
    D.POSES.forEach(p => {
      const r = App.YPractice.build(p.id, { breaths: 6 }), fl = App.YFlow.build(r, { guide: 'voll', watch: true });
      fl.blocks.forEach(b => {
        const imp = b.cues.filter(c => !c.low);
        imp.forEach((c, k) => { const nx = imp[k + 1]; if (nx && c.t + App.YFlow.speechSecs(c.text) > nx.t + 0.01) ov.push(p.id + '/' + b.kind + b.step); });
        if (b.kind === 'move' && imp[0] && App.YFlow.speechSecs(imp[0].text) > b.duration + 0.01) ov.push(p.id + '/zu kurz ' + b.step);
      });
      if (!fl.blocks.some(b => b.cues.some(c => /^Achte darauf/.test(c.text)))) ov.push(p.id + '/ohne Fehlerhinweis');
    });
    check('Probeübung: Ansagen ausgesprochen, ohne Überschneidung, mit Fehlerhinweisen', !ov.length, ov.slice(0, 6).join(' '));
    const aus = App.YFlow.build(App.YPractice.build('ausfall', { breaths: 6 }), { guide: 'voll' });
    check('Probeübung: einseitig = rechts und links, Text passt zur Seite', aus.steps.some(s => s.side === 'links' && /rechten Bein/.test(s.say)) && aus.steps.some(s => s.side === 'rechts' && /linken Bein/.test(s.say)));
    const pl = App.YAnim.createPlayer(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
    let ok = true; try { D.POSES.forEach(p => pl.show(p.prev || p.id, p.id, 0.5)); } catch (e) { ok = false; out.push('  ' + e.message); }
    check('Animation: Übergänge zeichnen ohne Fehler', ok);
    /* Übergänge anatomisch: aufgestützte Hände/Füße rutschen nicht, Figur sinkt nicht in den Boden */
    const FY = 100, pc = {}, plc = id => pc[id] || (pc[id] = { q: D.byId[id].resolved, off: Y.place(D.byId[id].resolved, FY).off });
    const wp = (j, off, side, w) => { const p = w === 'arm' ? j[side].arm[2] : w === 'toe' ? j[side].leg[3] : j[side].leg[2]; return [p[0] + off[0], p[1] + off[1]]; };
    const pairs = {}; D.ROUTINES.concat(D.POSES.map(p => App.YPractice.build(p.id, { breaths: 6 }))).forEach(r => r.steps.forEach((s, i) => { const n = r.steps[i + 1]; if (n && n.p !== s.p) pairs[s.p + '>' + n.p] = [s.p, n.p]; }));
    const slip = [], sink = [];
    Object.keys(pairs).forEach(key => {
      const A = plc(pairs[key][0]), Bp = plc(pairs[key][1]), ja = Y.joints(A.q), jb = Y.joints(Bp.q);
      for (let k = 0.1; k < 0.95; k += 0.1) {
        const r = Y.blend(A, Bp, k, FY), j = Y.joints(r.q);
        if (Y.lowest(j) + r.off[1] > FY + 0.5) sink.push(key);
        ['near', 'far'].forEach(sd => ['arm', 'leg', 'toe'].forEach(w => {
          const a = wp(ja, A.off, sd, w), b = wp(jb, Bp.off, sd, w), rad = w === 'arm' ? 2.6 : w === 'toe' ? 2.1 : 3.2;
          if (FY - (a[1] + rad) > 0.5 || FY - (b[1] + rad) > 0.5 || Math.hypot(b[0] - a[0], b[1] - a[1]) > 1) return;   // nur Kontakte, die stehen bleiben
          const c = wp(j, r.off, sd, w);
          if (Math.hypot(c[0] - a[0], c[1] - a[1]) > 2.5) slip.push(key + ' ' + w + '/' + sd + ' ' + k.toFixed(1));   // ≤ 2,5 ≈ Abrollen des Fußes
        }));
      }
    });
    /* Gelenkgrenzen: Haltungen und alle Zwischenbilder bleiben im anatomischen Bereich, kein Gelenk springt/dreht durch */
    const JN = { knee: ['l', 1], hip: ['l', 0], foot: ['l', 2], head: null }, lim = [], jump = [];
    const outside = (q, tag) => { const ja = Y.jointAngles(q); Object.keys(JN).forEach(n => {
      const vals = JN[n] ? [ja.l[JN[n][1]], ja.r[JN[n][1]]] : [ja.head];
      vals.forEach(x => { if (x < Y.JR[n][0] - 0.5 || x > Y.JR[n][1] + 0.5) lim.push(tag + ' ' + n + ' ' + x.toFixed(0)); }); }); };
    D.POSES.forEach(p => outside(p.resolved, p.id));
    check('Haltungen: Gelenkwinkel im anatomischen Bereich', !lim.length, lim.slice(0, 8).join(', '));
    lim.length = 0;
    /* Gelenkwinkel liegen in Fenstern ohne die unmögliche Richtung: Dreht ein Gelenk durch, springt der Wert um ~360° */
    const JNAMES = ['Rumpf', 'Hüfte', 'Knie', 'Fuß', 'Hüfte fern', 'Knie fern', 'Fuß fern', 'Schulter', 'Ellbogen', 'Schulter fern', 'Ellbogen fern', 'Kopf'];
    const absA = q => { const j = Y.jointAngles(q); return [((q.t % 360) + 360) % 360].concat(j.l, j.r, j.a, j.b, [j.head]); };
    Object.keys(pairs).forEach(key => {
      const A = plc(pairs[key][0]), Bp = plc(pairs[key][1]); let prev = absA(A.q);
      for (let k = 0.1; k < 1.05; k += 0.1) {
        const q = k > 0.99 ? Bp.q : Y.blend(A, Bp, k, FY).q, cur = absA(q);
        if (k < 0.99) outside(q, key + '@' + k.toFixed(1));
        /* Rumpf und Schultern (Kugelgelenk, kann über Kopf/hinten herum) kreisförmig, die übrigen Gelenke im Fenster */
        const dd = cur.map((x, i) => [1, 2, 3, 4, 5, 6, 8, 10, 11].indexOf(i) >= 0 ? Math.abs(x - prev[i]) : Math.abs(((x - prev[i]) % 360 + 540) % 360 - 180)), mx = Math.max.apply(null, dd);
        if (mx > 70) jump.push(key + '@' + k.toFixed(1) + ' ' + JNAMES[dd.indexOf(mx)] + ' ' + prev[dd.indexOf(mx)].toFixed(0) + '→' + cur[dd.indexOf(mx)].toFixed(0));
        prev = cur;
      }
    });
    check('Übergänge: Gelenke bleiben im anatomischen Bereich (Knie, Hüfte, Fuß, Kopf)', !lim.length, [...new Set(lim)].slice(0, 8).join(', '));
    check('Übergänge: kein Glied springt oder dreht durch (≤ 60° je Zehntel)', !jump.length, jump.slice(0, 8).join(', '));
    const must = ['hund>brett', 'brett>chaturanga', 'chaturanga>kobra'].filter(k => pairs[k]);
    check('Übergänge: aufgestützte Hände/Füße bleiben stehen (u. a. Brett → Tiefes Brett → Kobra)', must.length && !slip.length, [...new Set(slip)].slice(0, 6).join(', ') || must.join(' '));
    check('Übergänge: Figur sinkt nicht in den Boden', !sink.length, [...new Set(sink)].slice(0, 6).join(', '));

    document.getElementById('selftest').textContent = out.join('\n'); document.getElementById('selftest').hidden = false;
    document.title = 'SELFTEST ' + (fails.length ? 'FAIL (' + fails.join('; ') + ')' : 'PASS');
  }
  /** #geom, #geom2, #geom3: je 16 Haltungen groß nebeneinander (zur optischen Kontrolle per Screenshot). */
  function gallery(page) {
    ['home', 'train', 'done'].forEach(k => { document.getElementById(k).hidden = true; });
    const root = document.createElement('main'); root.className = 'screen wide'; root.id = 'geom'; document.body.appendChild(root);
    const g = document.createElement('div'); g.className = 'gallery'; root.appendChild(g);
    App.YData.POSES.slice((page || 0) * 16, (page || 0) * 16 + 16).forEach(p => {
      const c = document.createElement('div'); c.className = 'gcell'; c.innerHTML = '<svg viewBox="0 0 300 190"></svg><b>' + p.id + '</b>'; g.appendChild(c);
      App.YAnim.createPlayer(c.querySelector('svg'), [p.id]).still(p.id);
    });
  }
  /** #trans: Bildstreifen kritischer Übergänge (je 5 Zwischenbilder) zur optischen Kontrolle. */
  function transitions() {
    ['home', 'train', 'done'].forEach(k => { document.getElementById(k).hidden = true; });
    const root = document.createElement('main'); root.className = 'screen wide'; document.body.appendChild(root);
    const list = [['hund', 'brett'], ['brett', 'chaturanga'], ['chaturanga', 'kobra'], ['kobra', 'hund'], ['berg', 'baum'], ['drehsitz', 'bruecke'],
      ['tisch', 'bauchlage'], ['bauchlage', 'heuschrecke'], ['savasana', 'kind'], ['knie-brust', 'bruecke'], ['heuschrecke', 'kind'], ['tisch', 'delfin'], ['pflug', 'savasana'], ['vorbeuge', 'ausfall-haende']];
    list.forEach(pr => {
      const row = document.createElement('div'); row.style.cssText = 'display:grid;grid-template-columns:repeat(5,1fr);gap:4px'; root.appendChild(row);
      [0, 0.25, 0.5, 0.75, 1].forEach(k => {
        const c = document.createElement('div'); c.className = 'gcell'; c.innerHTML = '<svg viewBox="0 0 300 190"></svg><b>' + pr.join('→') + ' ' + k + '</b>'; row.appendChild(c);
        App.YAnim.createPlayer(c.querySelector('svg'), pr).show(pr[0], pr[1], k, { linear: true });
      });
    });
  }
  return { run: run, gallery: gallery, transitions: transitions };
})();
