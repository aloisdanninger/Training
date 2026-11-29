/* ==========================================================================
   y30-animation.js  –  Yoga: SVG-Player für die Strichfigur (reines SVG)
   createPlayer(svg, poseIds) -> { show(fromId, toId, k), still(id) }
   k = Fortschritt des Übergangs 0..1 (weich eingeblendet). Die Figur bleibt mit Händen/Füßen an
   der Matte; die „Kamera“ gleitet zwischen den Haltungen mit (Matte mit Markierungen zeigt die Bewegung).
   Gesicht: Auge + Nase zeigen die Blickrichtung (Kopfrichtung + 90°), Rückenlage = Blick nach oben.
   ========================================================================== */
App.YAnim = (function () {
  const NS = 'http://www.w3.org/2000/svg', C = App.Config.yoga, S = C.stage, Y = App.YPose, R = Math.PI / 180;
  const el = (parent, tag, attrs) => { const e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k])); parent.appendChild(e); return e; };
  const line = (e, p, q) => { e.setAttribute('x1', p[0]); e.setAttribute('y1', p[1]); e.setAttribute('x2', q[0]); e.setAttribute('y2', q[1]); };
  const poly = (e, pts) => e.setAttribute('points', pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
  const dir = (ang, len) => [Math.sin(ang * R) * len, -Math.cos(ang * R) * len];
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);

  /** Platzierte Pose (Welt-Koordinaten der Matte): aufgelöste Pose, Verschiebung, Mittelpunkt, Rahmen. */
  function placed(id) {
    const d = App.YData.byId[id], q = d.resolved, pl = Y.place(q, S.floorY), j = Y.joints(q);
    let minX = 1e9, maxX = -1e9;
    Y.bodyPoints(j).forEach(o => { minX = Math.min(minX, o.p[0] + pl.off[0] - o.r); maxX = Math.max(maxX, o.p[0] + pl.off[0] + o.r); });
    return { q: q, off: pl.off, cx: (minX + maxX) / 2, minX: minX, maxX: maxX, wall: d.wall };
  }

  function createPlayer(svg, poseIds) {
    svg.textContent = '';
    const cache = {}, get = id => cache[id] || (cache[id] = placed(id));
    let lo = 1e9, hi = -1e9;
    (poseIds || Object.keys(App.YData.byId)).forEach(id => { const p = get(id); lo = Math.min(lo, p.minX); hi = Math.max(hi, p.maxX); });
    const g = {};
    g.matBase = el(svg, 'line', { 'class': 'y-floor' });
    g.mat = el(svg, 'rect', { 'class': 'y-mat', x: lo - 30, y: S.floorY + 3, width: hi - lo + 60, height: 7, rx: 3 });
    g.ticks = el(svg, 'g', { 'class': 'y-ticks' });
    for (let x = Math.ceil((lo - 24) / 20) * 20; x <= hi + 24; x += 20) el(g.ticks, 'line', { x1: x, x2: x, y1: S.floorY + 5, y2: S.floorY + 8 });
    g.wall = el(svg, 'line', { 'class': 'y-wall', y1: S.floorY - 110, y2: S.floorY + 3 });
    g.farArm = el(svg, 'polyline', { 'class': 'y-limb far' });
    g.farLeg = el(svg, 'polyline', { 'class': 'y-limb far' });
    g.torso = el(svg, 'polyline', { 'class': 'y-limb torso' });
    g.nearLeg = el(svg, 'polyline', { 'class': 'y-limb' });
    g.nearArm = el(svg, 'polyline', { 'class': 'y-limb' });
    g.neck = el(svg, 'line', { 'class': 'y-limb' });
    g.head = el(svg, 'circle', { 'class': 'y-head', r: C.body.head });
    g.nose = el(svg, 'line', { 'class': 'y-nose' });
    g.eye = el(svg, 'circle', { 'class': 'y-eye', r: 2 });

    /** Zeichnet den Übergang von Haltung fromId nach toId (k = 0..1). */
    function show(fromId, toId, k) {
      const A = get(fromId), B = get(toId || fromId), e = ease(k == null ? 1 : k);
      const q = e <= 0 ? A.q : e >= 1 ? B.q : Y.mix(A.q, B.q, e), j = Y.joints(q);
      const ox = lerp(A.off[0], B.off[0], e), oy = S.floorY - Y.lowest(j), cx = lerp(A.cx, B.cx, e);
      svg.setAttribute('viewBox', (cx - S.w / 2).toFixed(1) + ' 0 ' + S.w + ' ' + S.h);
      line(g.matBase, [cx - S.w, S.floorY + 3], [cx + S.w, S.floorY + 3]);
      const sh = p => [p[0] + ox, p[1] + oy];
      poly(g.farArm, j.far.arm.map(sh)); poly(g.farLeg, j.far.leg.map(sh));
      poly(g.nearLeg, j.near.leg.map(sh)); poly(g.nearArm, j.near.arm.map(sh));
      poly(g.torso, [j.hip, j.mid, j.neck].map(sh));
      const neck = sh(j.neck), head = sh(j.head);
      line(g.neck, neck, head);
      g.head.setAttribute('cx', head[0]); g.head.setAttribute('cy', head[1]);
      const hd = q.hd == null ? q.t + q.c : q.hd, f = hd + 90, e1 = dir(f, 4.8), n0 = dir(f, C.body.head), n1 = dir(f, C.body.head + 4);
      g.eye.setAttribute('cx', head[0] + e1[0]); g.eye.setAttribute('cy', head[1] + e1[1]);
      line(g.nose, [head[0] + n0[0], head[1] + n0[1]], [head[0] + n1[0], head[1] + n1[1]]);
      const wd = (A.wall != null ? A.wall : B.wall);
      g.wall.style.display = wd == null ? 'none' : '';
      if (wd != null) { const wx = sh(j.hip)[0] + wd; line(g.wall, [wx, S.floorY - 110], [wx, S.floorY + 3]); }
    }
    return { show: show, still: id => show(id, id, 1), placed: get };
  }

  return { createPlayer: createPlayer, ease: ease };
})();
