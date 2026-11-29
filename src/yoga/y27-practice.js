/* ==========================================================================
   y27-practice.js  –  Yoga: Probeübung einer einzelnen Haltung als kleiner Ablauf
   build(id, {breaths}) -> Routine-Objekt für YFlow/Start:
     Ausgangshaltung -> geführter Weg hinein -> Halten (feste Atemzüge) -> geführter Weg zurück in die Grundhaltung,
     bei einseitigen Haltungen für rechts und links.
   ========================================================================== */
App.YPractice = (function () {
  const D = App.YData;
  /** geschätzte Sprechdauer (s) eines Textes – gleiche Formel wie in y50. */
  const est = t => App.YFlow.speechSecs(t);

  function build(id, o) {
    o = o || {};
    const P = D.byId[id], n = Math.max(2, o.breaths || 6);
    const pr = P.practice || { start: P.prev || id, in: [[id, P.say]], out: [[P.prev || id, 'Löse die Haltung langsam mit dem Ausatmen und komm zurück.']] };
    const sides = pr.sided ? [['rechts', 'recht', 'link'], ['links', 'link', 'recht']] : [[null]];
    const fill = (t, sd) => sd[0] ? t.replace(/\{vorn\}/g, sd[1]).replace(/\{hinten\}/g, sd[2]) : t;
    const startP = D.byId[pr.start], steps = [];
    if (pr.start !== pr.in[0][0]) steps.push({ p: pr.start, b: 2, fixed: true, say: 'Beginne in der Ausgangshaltung, ' + startP.de + '. ' + startP.say });
    sides.forEach((sd, k) => {
      pr.in.forEach((e, i) => {
        const last = i === pr.in.length - 1, text = (k > 0 && i === 0 ? 'Jetzt die andere Seite. ' : '') + fill(e[1], sd);
        steps.push({ p: e[0], b: last ? n : 0, fixed: true, ms: est(text) + 1, say: text, side: sd[0] || undefined });
      });
      pr.out.forEach(e => { const text = fill(e[1], sd); steps.push({ p: e[0], b: 2, fixed: true, ms: est(text) + 1, say: text, side: sd[0] || undefined }); });
    });
    return {
      id: 'probe-' + id, name: 'Probeübung: ' + P.de, icon: '🧘', kind: 'probe', practice: true, pose: id,
      intro: 'Probeübung ' + P.de + '. Ich führe dich hinein, du hältst die Haltung ' + n + ' Atemzüge' + (pr.sided ? ' auf jeder Seite' : '') + ', und danach kommen wir gemeinsam zurück in die Grundhaltung.',
      outro: 'Gut gemacht. Spüre noch kurz nach, wie sich die Haltung angefühlt hat.',
      steps: steps
    };
  }
  return { build: build };
})();
