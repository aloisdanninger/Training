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
      check('Ablauf ' + r.id + ': Dauer 8–15 Min. (Standard)', nrm >= 8 && nrm <= 15, nrm.toFixed(1) + ' Min.');
      ['voll', 'kurz', 'still'].forEach(g => {
        const f = App.YFlow.build(r, { guide: g }), bad = f.blocks.filter(b => !(b.duration > 0) || b.cues.some(c => c.t < 0 || c.t > b.duration || !c.text));
        check('Ablauf ' + r.id + ' (' + g + '): Blöcke und Sprachhinweise gültig', !bad.length);
      });
    });
    const f = App.YFlow.build(D.ROUTINES[0], { guide: 'voll', knee: true, wrist: true });
    check('Flow: Sprachhinweise vorhanden (voll)', f.blocks.reduce((a, b) => a + b.cues.length, 0) > 40);
    check('Flow: still = keine Sprache', App.YFlow.build(D.ROUTINES[0], { guide: 'still' }).blocks.every(b => !b.cues.length));
    const tm = App.Timer(f.blocks.slice(0, 3), {}); tm.advance(0); tm.advance(13);
    check('Timer läuft über Yoga-Blöcke', tm.state().index >= 1);
    const pl = App.YAnim.createPlayer(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
    let ok = true; try { D.POSES.forEach(p => pl.show(p.prev || p.id, p.id, 0.5)); } catch (e) { ok = false; out.push('  ' + e.message); }
    check('Animation: Übergänge zeichnen ohne Fehler', ok);

    document.getElementById('selftest').textContent = out.join('\n'); document.getElementById('selftest').hidden = false;
    document.title = 'SELFTEST ' + (fails.length ? 'FAIL (' + fails.join('; ') + ')' : 'PASS');
  }
  /** #geom: alle Haltungen groß nebeneinander (zur optischen Kontrolle per Screenshot). */
  function gallery() {
    ['home', 'train', 'done'].forEach(k => { document.getElementById(k).hidden = true; });
    const root = document.createElement('main'); root.className = 'screen wide'; root.id = 'geom'; document.body.appendChild(root);
    const g = document.createElement('div'); g.className = 'gallery'; root.appendChild(g);
    App.YData.POSES.forEach(p => {
      const c = document.createElement('div'); c.className = 'gcell'; c.innerHTML = '<svg viewBox="0 0 300 190"></svg><b>' + p.id + '</b>'; g.appendChild(c);
      App.YAnim.createPlayer(c.querySelector('svg'), [p.id]).still(p.id);
    });
  }
  return { run: run, gallery: gallery };
})();
