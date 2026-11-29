/* ==========================================================================
   y30-animation.js  –  Yoga: 3D-Gliederpuppe als SVG (ohne Bibliotheken)
   createPlayer(svg, poseIds) -> { show(fromId, toId, k), still(id), placed(id) }
   k = Fortschritt des Übergangs 0..1 (weich eingeblendet).

   Darstellung:
   - Körper aus konischen Kapseln (Rumpf, Becken, Schultergürtel, Arme, Hände, Beine, Füße, Kopf mit Gesicht/Haar),
     echte Tiefe (z) -> leichte Schrägansicht von vorn-oben; nahe Körperseite kräftig, ferne Seite heller.
   - Wirbelsäule als Wirbelkette (zeigt rund / lang / gebeugt).
   - Matte, Boden, Kontaktschatten; Wand bei Bedarf.
   - Zweite Ansicht (Pose-Feld view2: 'front' | 'top') als Einblendung links oben.
   - Gedehnte Körperregion (Pose-Feld stretch) wird warm hervorgehoben und pulsiert mit dem Atem (CSS-Variable --bs).
   ========================================================================== */
App.YAnim = (function () {
  const NS = 'http://www.w3.org/2000/svg', C = App.Config.yoga, S = C.stage, Y = App.YPose, RAD = Y.RAD, D2R = Math.PI / 180;
  const el = (parent, tag, attrs) => { const e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k])); parent.appendChild(e); return e; };
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const angLerp = (a, b, k) => a + ((((b - a) % 360) + 540) % 360 - 180) * k;
  const angOf = (p, q) => Math.atan2(q[0] - p[0], -(q[1] - p[1])) / D2R;
  const at = (p, a, d) => { const w = Y.v(a, d); return [p[0] + w[0], p[1] + w[1]]; };
  const mid2 = (p, q, k) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
  let uid = 0;

  /* Körperregionen (Pose-Feld stretch) -> Körperteile, Beschriftung */
  const REG = {
    hamstrings: ['nThigh', 'fThigh'], calves: ['nShin', 'fShin'], legs: ['nThigh', 'fThigh', 'nShin', 'fShin'],
    back: ['torsoLow', 'torsoUp', 'spine'], lowback: ['torsoLow', 'spine'], spine: ['spine'],
    chest: ['torsoUp', 'chest', 'girdle'], belly: ['torsoLow', 'chest'], flanks: ['torsoLow', 'chest'],
    shoulders: ['girdle', 'nUA', 'fUA'], arms: ['nUA', 'fUA', 'nFA', 'fFA'],
    hipflexor: ['fThigh', 'pelvis'], hipflexors: ['nThigh', 'fThigh', 'pelvis'], quads: ['nThigh', 'fThigh'], hips: ['pelvis'], neck: ['neck'],
    upperarms: ['nUA', 'fUA'], forearms: ['nFA', 'fFA'], upperback: ['torsoUp', 'girdle']
  };
  const LABEL = { hamstrings: 'Beinrückseiten', calves: 'Waden', legs: 'Beine', back: 'Rücken', lowback: 'unterer Rücken', spine: 'Wirbelsäule',
    chest: 'Brust', belly: 'Bauch', flanks: 'Flanken', shoulders: 'Schultern', arms: 'Arme', hipflexor: 'Hüftbeuger (hinteres Bein)',
    hipflexors: 'Hüftbeuger', quads: 'Oberschenkel vorn', hips: 'Gesäß', neck: 'Nacken' };
  const VIEWNAME = { front: 'von vorn', top: 'von oben' };

  /* Kameras: Welt x = vorn, y = unten (SVG), z = zum Betrachter. Ergebnis [x, y, Tiefe]. */
  function projector(kind) {
    if (kind === 'front') return p => [-p[2], p[1], p[0]];
    if (kind === 'top') return p => [p[0], p[2], -p[1]];
    const cy = Math.cos(20 * D2R), sy = Math.sin(20 * D2R), cp = Math.cos(13 * D2R), sp = Math.sin(13 * D2R);
    return p => { const x = p[0] * cy - p[2] * sy, z = p[0] * sy + p[2] * cy, y = p[1] - S.floorY; return [x, y * cp + z * sp + S.floorY, z * cp - y * sp]; };
  }

  /* ---------- Pfade ---------- */
  const f1 = n => n.toFixed(1);
  function circPath(c, r) {
    const pts = [];
    for (let i = 0; i < 18; i++) { const t = i / 18 * 2 * Math.PI; pts.push(f1(c[0] + Math.cos(t) * r) + ' ' + f1(c[1] + Math.sin(t) * r)); }
    return 'M' + pts.join('L') + 'Z';
  }
  /** Konische Kapsel (zwei Kreise + äußere Tangenten) als Polygon. */
  function capPath(a, b, r1, r2) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    if (L < Math.abs(r1 - r2) + 0.05) return circPath(r1 >= r2 ? a : b, Math.max(r1, r2));
    const th = Math.atan2(dy, dx), sa = (r1 - r2) / L, be = Math.atan2(Math.sqrt(1 - sa * sa), sa), pts = [];
    const arc = (c, r, a0, a1) => { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.36)); for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n; pts.push(f1(c[0] + Math.cos(t) * r) + ' ' + f1(c[1] + Math.sin(t) * r)); } };
    arc(b, r2, th + be, th - be); arc(a, r1, th - be, th + be - 2 * Math.PI);
    return 'M' + pts.join('L') + 'Z';
  }

  /* ---------- 3D-Modell einer (gemischten) Pose ---------- */
  /** Liefert Kapseln (Welt-Koordinaten), Kopf-Daten, Kontaktpunkte, Wirbelsäule. off = Verschiebung auf die Matte. */
  function model(q, j, off) {
    const W = (p, z) => [p[0] + off[0], p[1] + off[1], z || 0];
    const floorB = S.floorY - off[1];
    const parts = [], contacts = [];
    const cap = (key, a, b, r1, r2, side, torso) => parts.push({ key: key, a: a, b: b, r1: r1, r2: r2, side: side, torso: !!torso });
    const ct = (p, r) => contacts.push({ p: p, r: r });
    /* Rumpf */
    /* Becken, Brustkorb und Schultergürtel folgen den Drehungen (py, ty): Gelenkpunkte kommen aus y10 */
    const chest = mid2(j.mid, j.neck, 0.55), upAng = q.t + (q.c || 0);
    const cN = Y.lateral(chest, upAng, q.ty || 0, 4.8, 1), cF = Y.lateral(chest, upAng, q.ty || 0, 4.8, -1);
    cap('pelvis', W(j.near.leg[0], j.near.legZ[0]), W(j.far.leg[0], j.far.legZ[0]), 7.4, 7.4, 'c', true);
    cap('torsoLow', W(j.hip), W(j.mid), RAD.hip, RAD.mid, 'c', true);
    cap('chest', W(cN.p, cN.z), W(cF.p, cF.z), 6.8, 6.8, 'c', true);
    cap('torsoUp', W(j.mid), W(j.neck), RAD.mid, RAD.neck, 'c', true);
    cap('girdle', W(j.near.arm[0], j.near.armZ[0]), W(j.far.arm[0], j.far.armZ[0]), 5, 5, 'c', true);
    cap('neck', W(j.neck), W(j.head), 3.9, 3.6, 'c');
    ct(W(j.hip), RAD.hip); ct(W(j.mid), RAD.mid); ct(W(j.neck), RAD.neck); ct(W(j.head), RAD.head);
    /* Seiten: n = nah (+z), f = fern (-z) */
    [['n', 1, j.near, 'near'], ['f', -1, j.far, 'far']].forEach(o => {
      const s = o[0], sg = o[1], A = o[2].arm, L = o[2].leg;
      // Arm + Hand
      const fore = angOf(A[1], A[2]), hgt = floorB - (A[2][1] + RAD.wrist);
      const auto = angLerp(fore, 90, clamp(1 - hgt / 5, 0, 1));
      let hn = q.hn != null ? q.hn : auto;
      if (q.hnMix) hn = angLerp(q.hnMix[0] != null ? q.hnMix[0] : auto, q.hnMix[1] != null ? q.hnMix[1] : auto, q.hnMix[2]);
      const AZ = o[2].armZ, LZ = o[2].legZ, zE = AZ[1], zH = AZ[2];
      const sh = W(A[0], AZ[0]), el2 = W(A[1], zE), wr = W(A[2], zH);
      cap(s + 'UA', sh, el2, 4.1, 3.3, s); cap(s + 'FA', el2, wr, 3.3, RAD.wrist, s);
      /* Hand: breite Handfläche, vier Finger (in der Tiefe aufgefächert), Daumen zur Körpermitte;
         beim Greifen (grab) zur Faust gekrümmt. Handflächenseite = hn + 90, flach am Boden: Finger liegen auf. */
      const md = -sg, flat = clamp(1 - hgt / 5, 0, 1), fist = !q.hnMix && q.grab && q.grab[sg > 0 ? 0 : 1];
      const pk = at(A[2], hn, 4.7), n0 = parts.length;
      cap(s + 'Palm', wr, W(pk, zH), 2.8, 2.6, s);
      cap(s + 'PalmW', W(at(A[2], hn, 3.2), zH + md * 1.5), W(at(A[2], hn, 3.8), zH - md * 1.6), 2.4, 2.3, s);
      let mid = null;
      [[1.65, 3.8], [0.55, 4.4], [-0.55, 4.1], [-1.6, 3.3]].forEach((fz, i) => {
        const base = at(A[2], hn, 4.9 - Math.abs(fz[0]) * 0.3), z = zH + md * fz[0];
        const tip = fist ? at(base, hn + 125, 2.7) : at(base, hn + 8 + 10 * flat, fz[1]);
        const t3 = W(tip, z + (fist ? 0 : md * fz[0] * 0.35));
        cap(s + 'Fing' + i, W(base, z), t3, 1.0, 0.78, s);
        if (i === 1) mid = t3;
      });
      const tb = at(A[2], hn, 1.4), tt = fist ? at(pk, hn + 95, 1.2) : at(A[2], hn + 24 + 8 * flat, 5.3);
      cap(s + 'Thumb', W(tb, zH + md * 1.9), W(tt, zH + md * (fist ? 1.4 : 3)), 1.35, 0.95, s);
      parts.slice(n0).forEach(p => { p.fine = true; });   // Handteile mit feiner Kontur
      ct(el2, RAD.elbow); ct(wr, RAD.wrist); ct(mid, 1);
      // Bein + Fuß
      const f = Y.footOf(q, o[3]), zK = LZ[1], zA = LZ[2], zT = LZ[3];
      const sole = at(L[2], f + 90, 1.1), heel = at(sole, f, -2.2), ball = at(sole, f, 7.4);
      const hp = W(L[0], LZ[0]), knee = W(L[1], zK), ank = W(L[2], zA), bl = W(ball, lerp(zA, zT, 0.7)), toe = W(L[3], zT);
      cap(s + 'Thigh', hp, knee, 6.4, RAD.knee, s); cap(s + 'Shin', knee, ank, RAD.knee, RAD.ankle, s);
      cap(s + 'Heel', W(heel, zA), bl, 2.2, 2.2, s); cap(s + 'Instep', ank, bl, 3, 2.2, s); cap(s + 'Toes', bl, toe, RAD.toe, 1.8, s);
      ct(knee, RAD.knee); ct(ank, RAD.ankle); ct(toe, RAD.toe); ct(W(heel, zA), 2.2);
    });
    /* Kopf: Mitte, Blickrichtung (hd + 90) und Scheitelrichtung (hd) */
    const hd = q.hd == null ? q.t + q.c : q.hd;
    /* face(vor, seitlich, hoch): Punkt am Kopf; Kopfdrehung hy dreht Blickrichtung und Ohren um die Scheitelachse */
    const hyR = (q.hy || 0) * D2R, Fw = Y.v(hd + 90, 1), Up = Y.v(hd, 1);
    const face = (fw, side, up) => {
      const cf = Math.cos(hyR), sf = Math.sin(hyR);
      const x = Fw[0] * (fw * cf + side * sf) + Up[0] * (up || 0), y = Fw[1] * (fw * cf + side * sf) + Up[1] * (up || 0), z = -fw * sf + side * cf;
      return W([j.head[0] + x, j.head[1] + y], z);
    };
    const head = { c: W(j.head), hd: hd, at: (dirA, d, z) => W(at(j.head, dirA, d), z), face: face };
    /* Wirbelsäule: Bogen Becken -> Nacken (durch Rückenmitte), etwas zur Rückseite versetzt */
    const ctrl = [2 * j.mid[0] - (j.hip[0] + j.neck[0]) / 2, 2 * j.mid[1] - (j.hip[1] + j.neck[1]) / 2], spine = [];
    const bez = u => [(1 - u) * (1 - u) * j.hip[0] + 2 * (1 - u) * u * ctrl[0] + u * u * j.neck[0], (1 - u) * (1 - u) * j.hip[1] + 2 * (1 - u) * u * ctrl[1] + u * u * j.neck[1]];
    for (let i = 0; i <= 11; i++) {
      const u = 0.04 + i / 11 * 0.96, p = bez(u), p2 = bez(Math.min(1, u + 0.02)), p0 = bez(Math.max(0, u - 0.02)), tg = angOf(p0, p2);
      spine.push({ p: W(at(p, tg - 90, lerp(RAD.hip, RAD.neck, u) * 0.4)), r: lerp(1.8, 1.35, u) });
    }
    spine.push({ p: W(at(mid2(j.neck, j.head, 0.25), hd - 90, 1.5)), r: 1.35 }, { p: W(at(mid2(j.neck, j.head, 0.45), hd - 90, 1.3)), r: 1.25 });
    return { parts: parts, head: head, contacts: contacts, spine: spine };
  }

  /* ---------- eine Ansicht (Hauptansicht oder Einblendung) ---------- */
  function makeView(parent, kind, gid) {
    const proj = projector(kind), main = kind === 'main';
    const gShadow = main ? el(parent, 'g', { 'class': 'y-shadows' }) : null;
    const g = el(parent, 'g', { 'class': 'y-body' }), pool = {}, shadows = [];
    let order = '';
    const fillOf = side => 'url(#' + gid + '-' + side + ')';
    const node = (key, tag, cls) => pool[key] || (pool[key] = el(g, tag || 'path', { 'class': cls || 'y-p' }));

    function draw(M, hot) {
      const items = [];
      const add = (key, d, depth, fill, cls) => items.push({ key: key, d: d, depth: depth, fill: fill, cls: cls });
      /* Rumpf als eine Fläche (Umriss nur außen), dazu Glieder */
      let tD = '', tz = 0, tn = 0;
      M.parts.forEach(pt => {
        const a = proj(pt.a), b = proj(pt.b), d = capPath(a, b, pt.r1, pt.r2), z = (a[2] + b[2]) / 2;
        pt.d = d; pt.z = z;
        if (pt.torso) { tD += d; if (pt.key !== 'girdle' && pt.key !== 'pelvis' && pt.key !== 'chest') { tz += z; tn++; } }
        else add(pt.key, d, z, pt.cls ? null : fillOf(pt.side), pt.cls || (pt.fine ? 'y-p y-fine' : null));
      });
      const torsoZ = tz / tn;
      add('torso', tD, torsoZ, fillOf('c'));
      /* Hervorhebung (gedehnte Region) */
      M.parts.forEach(pt => { if (hot[pt.key]) add('hot-' + pt.key, pt.d, (pt.torso ? torsoZ : pt.z) + 0.02, fillOf('h'), 'y-hot'); });
      /* Kopf */
      const H = M.head, hc = proj(H.c), hz = hc[2], R0 = RAD.head;
      add('head', circPath(hc, R0), hz, fillOf('c'));
      const nose = proj(H.face(R0 - 0.6, 0, 0));
      if (nose[2] > hz - 4) add('nose', circPath(nose, 2), Math.max(nose[2], hz + 0.01), fillOf('c'));
      [1, -1].forEach(sg => {
        const eye = proj(H.face(6.6, sg * 3.6, 0)), ey2 = [eye[0], eye[1]], up = proj(H.at(H.hd, 2.4, 0));
        const e2 = [ey2[0] + (up[0] - hc[0]), ey2[1] + (up[1] - hc[1])];
        if (eye[2] > hz + 1) add('eye' + sg, circPath(e2, 1.15), eye[2] + 0.02, null, 'y-eye');
        const ear = proj(H.face(0, sg * (R0 - 0.5), -0.5));
        if (ear[2] > hz + 1) add('ear' + sg, circPath(ear, 2.3), ear[2], fillOf('c'));
      });
      { // Haar: Kappe zur Scheitel-/Hinterkopfseite
        const up = proj(H.at(H.hd, R0, 0)), fw = proj(H.face(R0, 0, 0));
        const cx = (up[0] - hc[0]) - 0.75 * (fw[0] - hc[0]), cy = (up[1] - hc[1]) - 0.75 * (fw[1] - hc[1]);
        const th = Math.atan2(cy, cx), pts = [];
        for (let i = 0; i <= 12; i++) { const t = th - 1.5 + 3 * i / 12; pts.push(f1(hc[0] + Math.cos(t) * (R0 + 0.4)) + ' ' + f1(hc[1] + Math.sin(t) * (R0 + 0.4))); }
        add('hair', 'M' + pts.join('L') + 'Z', hz + 0.015, null, 'y-hair');
      }
      /* Wirbelsäule (Röntgenblick, nur Hauptansicht) */
      if (main) add('spine', M.spine.map(v => circPath(proj(v.p), v.r)).join(''), torsoZ + 0.03, null, hot.spine ? 'y-vert hot' : 'y-vert');

      /* Zeichnen in Tiefenreihenfolge */
      items.forEach((it, i) => { it.i = i; });
      items.sort((x, y) => x.depth - y.depth || x.i - y.i);
      const used = {};
      items.forEach(it => {
        const n = node(it.key); used[it.key] = 1;
        n.setAttribute('d', it.d);
        const cls = it.cls || 'y-p'; if (n.getAttribute('class') !== cls) n.setAttribute('class', cls);
        if (it.fill) { if (n.getAttribute('fill') !== it.fill) n.setAttribute('fill', it.fill); } else if (n.hasAttribute('fill')) n.removeAttribute('fill');
      });
      Object.keys(pool).forEach(k => { if (!used[k]) pool[k].setAttribute('d', ''); });
      const ord = items.map(it => it.key).join(',');
      if (ord !== order) { order = ord; items.forEach(it => g.appendChild(pool[it.key])); }

      /* Kontaktschatten auf dem Boden */
      if (gShadow) {
        let n = 0;
        M.contacts.forEach(c => {
          const h = S.floorY - (c.p[1] + c.r);
          if (h > 14) return;
          const p = proj([c.p[0], S.floorY, c.p[2]]), rx = c.r * 1.3 + 1;
          const e = shadows[n] || (shadows[n] = el(gShadow, 'ellipse', { 'class': 'y-shadow' })); n++;
          e.setAttribute('cx', f1(p[0])); e.setAttribute('cy', f1(p[1])); e.setAttribute('rx', f1(rx)); e.setAttribute('ry', f1(rx * 0.3));
          e.setAttribute('opacity', (0.3 * (1 - Math.max(0, h) / 14)).toFixed(2));
        });
        for (let i = n; i < shadows.length; i++) shadows[i].setAttribute('rx', 0);
      }
    }
    return { draw: draw, proj: proj, g: g };
  }

  /* ---------- Platzierung der Haltungen ---------- */
  function placed(id) {
    const d = App.YData.byId[id], q = d.resolved, pl = Y.place(q, S.floorY), j = Y.joints(q);
    let minX = 1e9, maxX = -1e9;
    Y.bodyPoints(j).forEach(o => { minX = Math.min(minX, o.p[0] + pl.off[0] - o.r); maxX = Math.max(maxX, o.p[0] + pl.off[0] + o.r); });
    return { q: q, off: pl.off, cx: (minX + maxX) / 2, minX: minX, maxX: maxX, wall: d.wall, stretch: d.stretch || [], view2: d.view2 || null };
  }

  function createPlayer(svg, poseIds, opts) {
    svg.textContent = '';
    const gid = 'yg' + (++uid), cache = {}, get = id => cache[id] || (cache[id] = placed(id));
    let lo = 1e9, hi = -1e9;
    (poseIds || Object.keys(App.YData.byId)).forEach(id => { const p = get(id); lo = Math.min(lo, p.minX); hi = Math.max(hi, p.maxX); });
    if (opts && opts.span) { lo = opts.span[0]; hi = opts.span[1]; }
    { const m = (lo + hi) / 2, half = Math.max(70, (hi - lo) / 2 + 22); lo = m - half; hi = m + half; }   // Matte ≈ 1,8 m lang
    /* Farbverläufe (Licht von oben) */
    const defs = el(svg, 'defs');
    [['n', 'n'], ['f', 'f'], ['c', 'c'], ['h', 'h']].forEach(o => {
      const lg = el(defs, 'linearGradient', { id: gid + '-' + o[0], x1: 0, y1: 0, x2: 0.3, y2: 1 });
      el(lg, 'stop', { offset: 0, 'class': 'ys-' + o[1] + '1' }); el(lg, 'stop', { offset: 1, 'class': 'ys-' + o[1] + '2' });
    });
    const clip = el(el(defs, 'clipPath', { id: gid + '-clip' }), 'rect', { x: 6, y: 6, width: 100, height: 78, rx: 10 });
    const proj = projector('main'), F = S.floorY, MW = 22, ZOOM = (opts && opts.zoom) || 1.18, VW = S.w / ZOOM, VH = S.h / ZOOM;
    const poly = (e, pts) => e.setAttribute('points', pts.map(p => { const s = proj(p); return f1(s[0]) + ',' + f1(s[1]); }).join(' '));
    /* Boden, Wand, Matte */
    const fg = el(defs, 'linearGradient', { id: gid + '-fl', x1: 0, y1: 0, x2: 0, y2: 1 });
    el(fg, 'stop', { offset: 0, 'class': 'ys-fl', 'stop-opacity': 0 }); el(fg, 'stop', { offset: 0.35, 'class': 'ys-fl', 'stop-opacity': 0.9 }); el(fg, 'stop', { offset: 1, 'class': 'ys-fl', 'stop-opacity': 1 });
    const gFloor = el(svg, 'rect', { 'class': 'y-floor', fill: 'url(#' + gid + '-fl)', height: 200 });   // Boden mit waagrechtem Horizont
    const gWall = el(svg, 'polygon', { 'class': 'y-wall' });
    const gMatSide = el(svg, 'polygon', { 'class': 'y-matside' });
    poly(gMatSide, [[lo, F, MW], [hi, F, MW], [hi, F + 2.5, MW], [lo, F + 2.5, MW]]);
    const gMatEnd = el(svg, 'polygon', { 'class': 'y-matside' });
    poly(gMatEnd, [[hi, F, -MW], [hi, F, MW], [hi, F + 2.5, MW], [hi, F + 2.5, -MW]]);
    const gMat = el(svg, 'polygon', { 'class': 'y-mat' });
    poly(gMat, [[lo, F, -MW], [hi, F, -MW], [hi, F, MW], [lo, F, MW]]);
    const gLines = el(svg, 'g', { 'class': 'y-matlines' });
    for (let x = Math.ceil((lo + 8) / 30) * 30; x <= hi - 8; x += 30) {
      const a = proj([x, F, -MW + 3]), b = proj([x, F, MW - 3]);
      el(gLines, 'line', { x1: f1(a[0]), y1: f1(a[1]), x2: f1(b[0]), y2: f1(b[1]) });
    }
    const gProps = el(svg, 'g', { 'class': 'y-props' });   // Zusatzobjekte hinter der Figur (Wand, Stufe, Rolle ...)
    const mainView = makeView(svg, 'main', gid);
    const gFront = el(svg, 'g', { 'class': 'y-front' });   // Zusatzobjekte vor der Figur (Gewichte)
    /* Einblendungen in Bildschirm-Koordinaten (wandern mit der Kamera) */
    const gUI = el(svg, 'g', { 'class': 'y-ui' });
    const gInset = el(gUI, 'g', { 'class': 'y-inset' });
    el(gInset, 'rect', { 'class': 'y-inbox', x: 6, y: 6, width: 100, height: 78, rx: 10 });
    const gInClip = el(gInset, 'g', { 'clip-path': 'url(#' + gid + '-clip)' });
    const gInWorld = el(gInClip, 'g');
    const gInFloor = el(gInWorld, 'rect', { 'class': 'y-mat' });
    const views = { front: makeView(gInWorld, 'front', gid), top: makeView(gInWorld, 'top', gid) };
    const inLabel = el(gInset, 'text', { 'class': 'y-inlabel', x: 12, y: 79 });
    const gLegend = el(gUI, 'g', { 'class': 'y-legend' });
    el(gLegend, 'circle', { cx: 12, cy: 0, r: 5, fill: 'url(#' + gid + '-h)' });
    const legTxt = el(gLegend, 'text', { x: 20, y: 4.5 });

    /** Zeichnet den Übergang von Haltung fromId nach toId (k = 0..1). */
    function show(fromId, toId, k, ext) {
      const A = get(fromId), B = get(toId || fromId), e = ext && ext.linear ? clamp(k, 0, 1) : ease(k == null ? 1 : k);
      /* Zwischenbilder mit Bodenverankerung: aufgestützte Hände/Füße bleiben stehen, Glieder folgen per IK */
      const bl = e > 0 && e < 1 && !(ext && ext.frame) ? Y.blend(A, B, e, S.floorY) : null;
      let q = bl ? bl.q : e <= 0 ? A.q : e >= 1 ? B.q : Y.mix(A.q, B.q, e);
      if (ext && ext.frame) q = ext.frame(e);
      const j = Y.joints(q);
      let off = bl ? bl.off : [lerp(A.off[0], B.off[0], e), S.floorY - Y.lowest(j)], cx = lerp(A.cx, B.cx, e);
      if (ext && ext.adjust) { const r = ext.adjust(q, j, off, e); off = r.off; if (r.cx != null) cx = r.cx; }
      const M = model(q, j, off), T = e < 0.5 ? A : B;
      if (ext && ext.parts) ext.parts(M, q, j, off, e);
      /* Kamera folgt der Figur */
      const c = proj([cx, F, 0]), vx = c[0] - VW / 2, vy = c[1] - VH * 0.9;
      svg.setAttribute('viewBox', f1(vx) + ' ' + f1(vy) + ' ' + f1(VW) + ' ' + f1(VH));
      gUI.setAttribute('transform', 'translate(' + f1(vx) + ' ' + f1(vy) + ') scale(' + (1 / ZOOM) + ')');
      gFloor.setAttribute('x', f1(vx)); gFloor.setAttribute('width', f1(VW)); gFloor.setAttribute('y', f1(c[1] - 34));
      /* Wand (nur hintere Hälfte, damit sie die Beine nicht verdeckt) */
      const wd = A.wall != null ? A.wall : B.wall;
      if (wd == null) gWall.setAttribute('points', '');
      else { const wx = off[0] + j.hip[0] + wd; poly(gWall, [[wx, F + 2.5, -70], [wx, F - 115, -70], [wx, F - 115, -2], [wx, F + 2.5, -2]]); }
      /* gedehnte Region */
      const hot = {}, names = [];
      (ext && ext.hot ? ext.hot : T.stretch).forEach(r => { (REG[r] || []).forEach(p => { hot[p] = 1; }); if (ext && ext.names) return; if (LABEL[r]) names.push(LABEL[r]); });
      if (ext && ext.names) ext.names.forEach(n => names.push(n));
      mainView.draw(M, hot);
      if (ext && ext.decorate) { gProps.textContent = ''; gFront.textContent = ''; ext.decorate({ proj: proj, F: F, off: off, j: j, q: q, gProps: gProps, gFront: gFront, el: el, f1: f1, capPath: capPath, circPath: circPath, MW: MW }); }
      gLegend.style.display = names.length ? '' : 'none';
      /* Legende: große Schrift (kleine Handys), bei Bedarf umbrechen */
      const lines = [], full = names.length ? ((ext && ext.legend) || 'Dehnung:') + ' ' + names.join(' · ') : '';
      if (full.length <= 30) lines.push(full);
      else { let cur = (ext && ext.legend) || 'Dehnung:'; names.forEach((n, i) => { const add = (i ? ' · ' : ' ') + n; if ((cur + add).length > 30 && i) { lines.push(cur); cur = n; } else cur += add; }); lines.push(cur); }
      if (legTxt._t !== lines.join('|')) {
        legTxt._t = lines.join('|'); legTxt.textContent = '';
        lines.forEach((t, i) => { const s = el(legTxt, 'tspan', { x: 20, dy: i ? 14 : 0 }); s.textContent = t; });
      }
      /* zweite Ansicht */
      const v2 = B.view2 && (e >= 0.5 || !A.view2) ? B.view2 : A.view2 || B.view2;
      gInset.style.display = v2 ? '' : 'none';
      gLegend.setAttribute('transform', 'translate(0 ' + (v2 ? 98 : 14) + ')');
      Object.keys(views).forEach(n => { views[n].g.style.display = n === v2 ? '' : 'none'; });
      if (v2) {
        const V = views[v2]; V.draw(M, hot);
        inLabel.textContent = VIEWNAME[v2];
        let s, tx, ty;
        if (v2 === 'front') {
          s = 0.42; tx = 56 - s * (-0); ty = 72 - s * (F + 2.5);
          const hx = V.proj(M.contacts[0].p)[0]; tx = 56 - s * hx;
          gInFloor.setAttribute('x', f1(hx - MW - 4)); gInFloor.setAttribute('y', F); gInFloor.setAttribute('width', 2 * MW + 8); gInFloor.setAttribute('height', 2.5);
        } else {
          let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
          M.contacts.forEach(c2 => { const p = V.proj(c2.p); x0 = Math.min(x0, p[0] - c2.r); x1 = Math.max(x1, p[0] + c2.r); y0 = Math.min(y0, p[1] - c2.r); y1 = Math.max(y1, p[1] + c2.r); });
          s = Math.min(0.5, 88 / (x1 - x0 + 8), 60 / (y1 - y0 + 8)); tx = 56 - s * (x0 + x1) / 2; ty = 43 - s * (y0 + y1) / 2;
          gInFloor.setAttribute('x', f1(lo)); gInFloor.setAttribute('y', -MW); gInFloor.setAttribute('width', f1(hi - lo)); gInFloor.setAttribute('height', 2 * MW);
        }
        gInWorld.setAttribute('transform', 'translate(' + f1(tx) + ' ' + f1(ty) + ') scale(' + s + ')');
      }
    }
    return { show: show, still: id => show(id, id, 1), placed: get };
  }

  return { createPlayer: createPlayer, ease: ease, REG: REG, LABEL: LABEL };
})();
