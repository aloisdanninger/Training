/* ==========================================================================
   45-animation-yoga.js  –  ANIMATION im Yoga-Stil (3D-Gliederpuppe, Matte, Schatten)
   Gleiche Schnittstelle wie die Strichfigur (40-animation.js): createPlayer(svg) -> { setExercise(ex), render(p) }.
   Die Strichfigur-Posen (05-pose.js) werden auf das Körpermodell der Yoga-App (y10-body.js) abgebildet und mit dem
   Zeichner der Yoga-App (y30-animation.js) gerendert. Winkelkonvention ist identisch (0 = oben, 90 = vorn).

   Feste Bühne je Übung: Kamera, Matte und Zubehör bewegen sich nicht; ein Körperpunkt bleibt fest (pin).
   Feinschliff je Übung über svgAnimation.y3d (nur für diesen Stil, die Strichfigur bleibt unverändert):
     a / b / both  zusätzliche Pose-Felder der Yoga-Puppe (y10), z. B. { t, l, r, h:[dx,Höhe], f, az, lz, ty, hd }
     view          'front' | 'side' (Standard = svgAnimation.view)
     view2         'front' | 'top'  zweite Ansicht als Einblendung
     pin           'ankle' | 'toe' | 'fankle' | 'ftoe' | 'hand' | 'knee' | 'hip'   (Standard: automatisch)
     hold          'hands' – Hände bleiben während der Bewegung an ihrer Stelle aus Pose a (Boden, Bank, Stange)
     bend          Ellbogenrichtung für hold (+1 = nach hinten, -1 = nach vorn)
     grip          Griff: 'sup' (Handflächen vorn/oben) | 'neu' (zueinander) | 'pro' (hinten/unten) | 'fist' | 'flat'
                   oder [Start, Ende] für Drehbewegungen (Arnold Press: ['sup', 'pro'])
     props         Zubehör-Liste (ersetzt svgAnimation.props), Einträge:
                   'dumbbell' | 'kb' | 'kb2' | { box: { at, x:[von,bis], top:'at'|Höhe, z, bench } } | { bar: { at } }
                   | { wall: { at, dx } } | { rope: { x, h } } | { band: { x, h } }
                   at = 'hand' | 'handB' | 'foot' | 'ffoot' | 'hip' | 'knee' | 'back' (Körperpunkt in Pose a bzw. b)
     legend        false = keine Muskel-Hervorhebung
   ========================================================================== */
App.AnimationYoga = (function () {
  const Y = App.YPose, YA = App.YAnim, S = App.Config.yoga.stage, F = S.floorY, RAD = Y.RAD;
  const lerp = (a, b, k) => a + (b - a) * k;
  const add3 = (p, q, s) => [p[0] + q[0] * (s == null ? 1 : s), p[1] + q[1] * (s == null ? 1 : s), p[2] + q[2] * (s == null ? 1 : s)];
  const sub3 = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
  const nrm = p => { const l = Math.hypot(p[0], p[1], p[2]) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  App.YData = App.YData || { byId: {} };
  const ROLL_R = 8, ROLL_Y = 21, ROLL_Z = 14;   // Faszienrolle: Radius, Höhe der Körperlinie, halbe Breite
  const SEG = { shin: j => [j.near.leg[1], j.near.leg[2]], thigh: j => [j.near.leg[0], j.near.leg[1]], torso: j => [j.hip, j.neck],
    upperArm: j => [j.near.arm[0], j.near.arm[1]], foreArm: j => [j.near.arm[1], j.near.arm[2]] };
  const GRIP = { sup: 0, neu: 90, pro: 180 };

  /* Zielmuskeln (Text) -> Körperregionen des Zeichners */
  const MUS = [
    [/brust/i, 'chest'], [/trizeps|bizeps|^arme/i, 'upperarms'], [/unterarm|griffkraft/i, 'forearms'],
    [/schulter|rotatoren/i, 'shoulders'], [/trapez|raute|latissimus|oberer rücken|serratus/i, 'upperback'],
    [/rückenstrecker|unterer rücken/i, 'lowback'], [/^rücken$|wirbelsäule/i, 'back'],
    [/schräge|seitliche bauch/i, 'flanks'], [/bauch|^rumpf/i, 'belly'],
    [/gesäß|seitliche hüfte|abduktor/i, 'hips'], [/hüftbeuger/i, 'hipflexors'],
    [/hintere oberschenkel|beinbeuger/i, 'hamstrings'], [/oberschenkel|adduktor|innenseite/i, 'quads'],
    [/wade|achilles|unterschenkel|schienbein|fuß/i, 'calves'], [/nacken|hals/i, 'neck']
  ];
  function hotOf(ex) {
    const hot = [], names = [];
    (ex.targetMuscles || []).forEach(m => {
      const hit = MUS.filter(x => x[0].test(m))[0];
      if (hit) { if (hot.indexOf(hit[1]) < 0) hot.push(hit[1]); if (names.length < 3) names.push(m); }
    });
    return { hot: hot, names: names };
  }

  /** Strichfigur-Pose (aufgelöst) + Yoga-Felder -> Yoga-Pose (aufgelöst). */
  function toPose(p, front, over) {
    const o = over && over.full ? { t: 0 } : { a: p.a, b: p.b, l: p.l, r: p.r, hd: p.hd };
    if (front) { o.ty = -90; o.py = -90; o.hy = -90; }
    Object.assign(o, over || {});
    return Y.resolve(Y.P(o.t != null ? o.t : p.t, o));
  }
  const gripAng = g => typeof g === 'number' ? g : GRIP[g];

  function createPlayer(svg) {
    let pl = null, ids = null, ext = null;

    function setExercise(e) {
      const sa = e.svgAnimation, y3 = Object.assign({}, sa.y3d, (App.Anim3D || {})[e.id]), front = (y3.view || sa.view) === 'front';
      const A0 = App.Pose.resolve(sa.a), B0 = App.Pose.resolve(sa.b);
      const qa = toPose(A0, front, Object.assign({}, y3.both, y3.a)), qb = toPose(B0, front, Object.assign({}, y3.both, y3.b));
      const qm = y3.mid ? toPose(A0, front, Object.assign({}, y3.both, y3.mid)) : null, MK = (y3.mid && y3.mid.k) || 0.5;
      ids = ['t_' + e.id + '_a', 't_' + e.id + '_b'];
      App.YData.byId[ids[0]] = { resolved: qa, view2: y3.view2 }; App.YData.byId[ids[1]] = { resolved: qb, view2: y3.view2 };
      const roll = sa.anchor === 'roller' && sa.roll ? sa.roll : null;
      const props = y3.props || (sa.props || []).map(p => p === 'wall' ? { wall: { at: 'back' } } : p === 'wallB' ? { wall: { at: 'handB', dx: 3 } }
        : p === 'step' ? { box: { at: 'foot', x: [-20, 20], top: 'at' } } : p === 'bar' ? { bar: { at: 'hand' } }
        : p.rope && Array.isArray(p.rope) ? { band: { x: (p.rope[0] - 120) * 0.6, h: (172 - p.rope[1]) * 1.1 } } : p);
      const hasP = n => props.indexOf(n) >= 0;
      let g0 = y3.grip, g1 = y3.grip;
      if (Array.isArray(y3.grip)) { g0 = y3.grip[0]; g1 = y3.grip[1]; }
      if (g0 == null && (hasP('dumbbell') || hasP('kb') || hasP('kb2'))) g0 = g1 = 'neu';
      if (g0 === 'fist') g0 = g1 = 'neu';

      /* --- Fixpunkt bestimmen (Pose a und b jeweils auf dem Boden) --- */
      const ground = q => { const j = Y.joints(q); return { j: j, off: [0, F - Y.lowest(j)] }; };
      const GA = ground(qa), GB = ground(qb);
      const PT = { ankle: j => [j.near.leg[2], RAD.ankle], toe: j => [j.near.leg[3], RAD.toe], fankle: j => [j.far.leg[2], RAD.ankle],
        ftoe: j => [j.far.leg[3], RAD.toe], hand: j => [j.near.arm[2], RAD.wrist], knee: j => [j.near.leg[1], RAD.knee], fknee: j => [j.far.leg[1], RAD.knee], neck: j => [j.neck, RAD.neck] };
      const touches = (G, k) => { const o = PT[k](G.j); return o[0][1] + G.off[1] + o[1] >= F - 2.2; };
      let mode = roll ? 'roller' : y3.pin;
      if (!mode) {
        const cand = ['ankle', 'toe', 'fankle', 'ftoe', 'knee', 'fknee'];
        mode = cand.filter(k => touches(GA, k) && touches(GB, k))[0] || cand.filter(k => touches(GA, k))[0] || 'hip';
        if ((mode === 'ankle' || mode === 'fankle') && !touches(GB, mode)) mode = mode === 'ankle' ? 'toe' : 'ftoe';
      }
      const pinW = mode === 'roller' || mode === 'hip' ? null : (o => [o[0][0] + GA.off[0], o[0][1] + GA.off[1]])(PT[mode](GA.j));
      const handW = [[GA.j.near.arm[2][0] + GA.off[0], GA.j.near.arm[2][1] + GA.off[1]], [GA.j.far.arm[2][0] + GA.off[0], GA.j.far.arm[2][1] + GA.off[1]]];
      const lift = k => lerp(A0.y || 0, B0.y || 0, k);

      function offsetFor(q, j, k) {
        if (mode === 'roller') {
          const s = SEG[roll.seg](j), f = roll.f[0] + (roll.f[1] - roll.f[0]) * k;
          return [-lerp(s[0][0], s[1][0], f), F - ROLL_Y - lerp(s[0][1], s[1][1], f)];
        }
        if (mode === 'hip') return [GA.j.hip[0] + GA.off[0] - j.hip[0], F - Y.lowest(j) + lift(k)];
        const p = PT[mode](j)[0];
        return [pinW[0] - p[0], pinW[1] - p[1]];
      }
      let cur = null, PA = null, PB = null, PM = null;
      function frame(k) {
        let q, bl = null;
        if (qm && k > 0 && k < 1) {   // zwei Abschnitte: a -> mid -> b
          const k2 = k < MK ? k / MK : (k - MK) / (1 - MK);
          q = k < MK ? Y.mix(qa, qm, k2) : Y.mix(qm, qb, k2);
          if (PA && mode !== 'roller' && !y3.free) bl = k < MK ? Y.blend(PA, PM, k2, F) : Y.blend(PM, PB, k2, F);
        } else {
          q = k <= 0 ? qa : k >= 1 ? qb : Y.mix(qa, qb, k);
          if (k > 0 && k < 1 && PA && mode !== 'roller' && !y3.free) bl = Y.blend(PA, PB, k, F);
        }   // Füße/Hände am Boden bleiben liegen
        q = Object.assign({}, bl ? bl.q : q);
        let j = Y.joints(q), off = offsetFor(q, j, k);
        if (bl && mode === 'hip') off = bl.off;
        if (y3.hold === 'hands') {
          const bend = y3.bend == null ? 1 : y3.bend;
          [[1, 'a', 0], [-1, 'b', 1]].forEach(o => {
            const Sh = Y.shoulder(j, q, o[0]), t = [handW[o[2]][0] - off[0] - Sh.p[0], handW[o[2]][1] - off[1] - Sh.p[1]];
            q[o[1]] = Y.ik(t, bend, Sh.L1, Sh.L2);
          });
          j = Y.joints(q);
          if (mode === 'hip') off = offsetFor(q, j, k);
        }
        if (!y3.pin && mode !== 'roller') off[1] = Math.min(off[1], F - Y.lowest(j));   // nie durch den Boden (bei Auto-Anker)
        if (y3.lift) off[1] -= y3.lift;   // hängend (z. B. Dead Hang): Füße frei über dem Boden
        cur = { q: q, j: j, off: off, k: k };
        return q;
      }

      frame(0); PA = { q: qa, off: cur.off }; frame(1); PB = { q: qb, off: cur.off };
      if (qm) { const jm = Y.joints(qm); PM = { q: qm, off: offsetFor(qm, jm, MK) }; }
      /* --- Bühne: Ausdehnung über die ganze Bewegung -> feste Kamera, Matte, Zoom --- */
      let x0 = 1e9, x1 = -1e9, top = 1e9;
      const fr = [];
      for (let i = 0; i <= 10; i++) {
        frame(i / 10); fr.push(cur);
        Y.bodyPoints(cur.j).forEach(o => { const x = o.p[0] + cur.off[0], y = o.p[1] + cur.off[1]; x0 = Math.min(x0, x - o.r); x1 = Math.max(x1, x + o.r); top = Math.min(top, y - o.r); });
      }
      const FA = fr[0], FB = fr[10];
      const W2 = (Fr, p) => [p[0] + Fr.off[0], p[1] + Fr.off[1]];
      const anchor = {
        hand: () => { const p = W2(FA, FA.j.near.arm[2]); return [p[0], p[1] + RAD.wrist]; },
        handB: () => { const p = W2(FB, FB.j.near.arm[2]); return [p[0], p[1] + RAD.wrist]; },
        foot: () => { const a = W2(FA, FA.j.near.leg[2]), t = W2(FA, FA.j.near.leg[3]); return [a[0], Math.max(a[1] + RAD.ankle, t[1] + RAD.toe)]; },
        ffoot: () => { const a = W2(FA, FA.j.far.leg[2]), t = W2(FA, FA.j.far.leg[3]); return [a[0], Math.max(a[1] + RAD.ankle, t[1] + RAD.toe)]; },
        hip: () => { const p = W2(FA, FA.j.hip); return [p[0], p[1] + RAD.hip]; },
        knee: () => { const p = W2(FA, FA.j.near.leg[1]); return [p[0], p[1] + RAD.knee]; },
        neck: () => { const p = W2(FA, FA.j.neck); return [p[0], p[1] + RAD.neck]; },
        back: () => [x0 - 1, F]
      };
      props.forEach(p => {   // Zubehör in die Ausdehnung einrechnen
        const b = p.box, w = p.wall, r = p.rope || p.band, br = p.bar;
        if (b) { const a = anchor[b.at || 'hand'](); x0 = Math.min(x0, a[0] + b.x[0]); x1 = Math.max(x1, a[0] + b.x[1]); }
        if (w) { const a = anchor[w.at || 'back'](); x0 = Math.min(x0, a[0] + (w.dx || 0) - 4); x1 = Math.max(x1, a[0] + (w.dx || 0) + 4); }
        if (r) { const a = anchor.hand(); x0 = Math.min(x0, a[0] + r.x - 4); x1 = Math.max(x1, a[0] + r.x + 4); top = Math.min(top, F - r.h - 6); }
        if (br) { top = Math.min(top, anchor[br.at || 'hand']()[1] - 30); }
      });
      if (roll) { x0 = Math.min(x0, -20); x1 = Math.max(x1, 20); }
      const cx = (x0 + x1) / 2, wid = x1 - x0;
      const zoom = Math.min(1.18, 300 / (wid + 30), 0.9 * S.h / (F - top + 14));
      const half = Math.max(70, wid / 2 + 14);
      pl = YA.createPlayer(svg, ids, { span: [cx - half, cx + half], zoom: zoom });

      /* --- Hände (Griff) und Handgeräte als Körperteile (Tiefensortierung im Zeichner) --- */
      function parts(M, q, j, off, k) {
        if (g0 == null || g0 === 'flat') return;
        const rot = lerp(gripAng(g0), gripAng(g1), k);
        [['n', 1], ['f', -1]].forEach(o => {
          const s = o[0], sg = o[1], fa = M.parts.filter(p => p.key === s + 'FA')[0];
          if (!fa) return;
          /* Körperachsen: vorn (fw) und außen (lat) der nahen Seite; Seitenansicht fw = +x, Frontansicht fw = +z */
          const fw = front ? [0, 0, 1] : [1, 0, 0], lat = front ? [-1, 0, 0] : [0, 0, 1];
          const wr = fa.b, d = nrm(sub3(fa.b, fa.a)), dfw = d[0] * fw[0] + d[2] * fw[2], R = rot * Math.PI / 180;
          let u = [fw[0] * d[1], -dfw, fw[2] * d[1]];
          u = Math.hypot(u[0], u[1], u[2]) < 0.25 ? fw : nrm(u);   // Supination: Handfläche vorn (Arm hängt) bzw. hinten (Arm oben)
          /* Neutral: Handflächen zueinander (Arm hängt) bzw. nach unten (Arm seitlich gehoben) – dreht in der Frontalebene mit */
          const dl = (d[0] * lat[0] + d[2] * lat[2]) * sg;
          let zm = [-d[1] * lat[0] * sg + dl * 0, dl, -d[1] * lat[2] * sg];
          zm = Math.hypot(zm[0], zm[1], zm[2]) < 0.25 ? [-lat[0] * sg, 0, -lat[2] * sg] : nrm(zm);
          const n = nrm(add3(u.map(x => x * Math.cos(R)), zm, Math.sin(R)));
          const t = sg > 0 ? cross(n, d) : cross(d, n);
          M.parts = M.parts.filter(p => p.key.indexOf(s + 'Palm') && p.key.indexOf(s + 'Fing') && p.key.indexOf(s + 'Thumb'));
          const K = add3(wr, d, 4.4), tip = add3(add3(K, n, 2.6), d, -1.4);
          M.parts.push({ key: s + 'Palm', a: wr, b: K, r1: 2.8, r2: 2.6, side: s }, { key: s + 'Fing', a: K, b: tip, r1: 2.3, r2: 1.9, side: s });
          M.parts.push({ key: s + 'Thumb', a: add3(add3(wr, d, 1.4), t, 1.7), b: add3(add3(add3(wr, d, 3.6), t, 2.7), n, 1.4), r1: 1.6, r2: 1.3, side: s });
          const c = add3(add3(K, d, -1.5), n, 1.5), ax = nrm(cross(d, n));
          if (hasP('dumbbell')) {
            M.parts.push({ key: s + 'DbH', a: add3(c, ax, -4.4), b: add3(c, ax, 4.4), r1: 1.3, r2: 1.3, side: s, cls: 'y-db' });
            [1, -1].forEach(z => M.parts.push({ key: s + 'DbP' + z, a: add3(c, ax, 4.4 * z), b: add3(c, ax, 7.6 * z), r1: 4.4, r2: 4.4, side: s, cls: 'y-plate' }));
          }
          if (hasP('db1') && sg > 0) {   // eine Hantel, mit beiden Händen gehalten (senkrecht)
            const c1 = add3(c, d, 3);
            M.parts.push({ key: s + 'DbH', a: add3(c1, d, -5), b: add3(c1, d, 5), r1: 1.4, r2: 1.4, side: s, cls: 'y-db' });
            [1, -1].forEach(z => M.parts.push({ key: s + 'DbP' + z, a: add3(c1, d, 5 * z), b: add3(c1, d, 8 * z), r1: 4.6, r2: 4.6, side: s, cls: 'y-plate' }));
          }
          if ((hasP('kb') && sg > 0) || hasP('kb2')) {
            const dn = y3.kbDown ? [0, 1, 0] : d, bell = add3(c, dn, 8.5);
            M.parts.push({ key: s + 'KbH', a: add3(c, ax, -3.4), b: add3(c, ax, 3.4), r1: 1.4, r2: 1.4, side: s, cls: 'y-db' });
            M.parts.push({ key: s + 'KbB', a: bell, b: add3(bell, dn, 0.2), r1: 6.6, r2: 6.6, side: s, cls: 'y-plate' });
          }
        });
      }

      /* --- feststehendes Zubehör (hinter der Figur) --- */
      function decorate(c) {
        const P = c.proj, el = c.el, f1 = c.f1;
        const sp = p => { const s = P(p); return f1(s[0]) + ',' + f1(s[1]); };
        const poly = (cls, pts) => el(c.gProps, 'polygon', { 'class': cls, points: pts.map(sp).join(' ') });
        const line = (cls, a, b) => { const p = P(a), q = P(b); el(c.gProps, 'line', { 'class': cls, x1: f1(p[0]), y1: f1(p[1]), x2: f1(q[0]), y2: f1(q[1]) }); };
        const cube = (xa, xb, ya, yb, za, zb, cls) => {   // sichtbare Flächen: Stirnseite (+x), Vorderseite (+z), Oberseite
          poly(cls[1], [[xb, ya, za], [xb, ya, zb], [xb, yb, zb], [xb, yb, za]]);
          poly(cls[1], [[xa, ya, zb], [xb, ya, zb], [xb, yb, zb], [xa, yb, zb]]);
          poly(cls[0], [[xa, ya, za], [xb, ya, za], [xb, ya, zb], [xa, ya, zb]]);
        };
        if (roll) {
          const cy = F - ROLL_R, a = P([0, cy, -ROLL_Z]), b = P([0, cy, ROLL_Z]);
          el(c.gProps, 'path', { 'class': 'y-roller', d: c.capPath(a, b, ROLL_R, ROLL_R) });
          const ang = ((c.off[0] - FA.off[0]) / ROLL_R) * 0.9, m = [Math.sin(ang) * (ROLL_R - 2), Math.cos(ang) * (ROLL_R - 2)], ctr = P([0, cy, ROLL_Z]);
          el(c.gProps, 'line', { 'class': 'y-rollmark', x1: f1(ctr[0] - m[0]), y1: f1(ctr[1] - m[1]), x2: f1(ctr[0] + m[0]), y2: f1(ctr[1] + m[1]) });
        }
        props.forEach(function (pr) {
          if (pr.wall) { const x = anchor[pr.wall.at || 'back']()[0] + (pr.wall.dx || 0); poly('y-wall', [[x, F + 2.5, -70], [x, F - 125, -70], [x, F - 125, -2], [x, F + 2.5, -2]]); }
          else if (pr.box) {
            const b = pr.box, a = anchor[b.at || 'hand'](), xa = a[0] + b.x[0], xb = a[0] + b.x[1], ty = b.top === 'at' || b.top == null ? a[1] : F - b.top, z = b.z || 16;
            if (b.bench) {
              [-1, 1].forEach(sz => [xa + 2, xb - 5].forEach(lx => cube(lx, lx + 3, ty + 4, F, sz * (z - 2) - 1.5, sz * (z - 2) + 1.5, ['y-box', 'y-box2'])));
              cube(xa, xb, ty, ty + 4, -z, z, ['y-box', 'y-box2']);
            } else cube(xa, xb, ty, F, -z, z, ['y-box', 'y-box2']);
          } else if (pr.bar) {
            const a = anchor[pr.bar.at || 'hand'](), y = a[1] - RAD.wrist - 1;
            line('y-post', [a[0], y, -28], [a[0], y - 28, -28]); line('y-post', [a[0], y, 28], [a[0], y - 28, 28]);
            line('y-bar', [a[0], y, -28], [a[0], y, 28]);
          } else if (pr.rope || pr.band) {
            const r = pr.rope || pr.band, a = anchor.hand(), ax = a[0] + r.x, ay = F - r.h, hd = c.j.near.arm[2];
            const hw = [hd[0] + c.off[0], hd[1] + c.off[1], r.z ? 0 : 10], az = r.z || 0;
            line('y-post', [ax + 3, F, az], [ax + 3, Math.min(ay, F - 120), az]);
            line(pr.rope ? 'y-rope' : 'y-band', hw, [ax, ay, az]);
            const s = P([ax, ay, az]); el(c.gProps, 'circle', { 'class': 'y-weight', r: 2.6, cx: f1(s[0]), cy: f1(s[1]) });
          }
        });
      }

      const hm = y3.legend === false ? { hot: [], names: [] } : hotOf(e);
      ext = { linear: true, frame: frame, adjust: () => ({ off: cur.off, cx: cx }), parts: parts, decorate: decorate,
        cur: () => cur, hot: hm.hot, names: hm.names, legend: e.category === 'stretch' ? 'Dehnung:' : e.category === 'foam' ? 'Rolle:' : 'Muskeln:' };
      render(0);
    }

    function render(p) { if (pl) pl.show(ids[0], ids[1], Math.max(0, Math.min(1, p)), ext); }
    /** Prüfhilfe (Selbsttest): Bodenabstand je Körperpunkt im Bild k (0..1). */
    function gaps(k) { if (!ext) return null; ext.frame(k); const c = ext.adjust(), o = {}; Y.bodyPoints(ext.cur().j).forEach(b => { const g = F - (b.p[1] + c.off[1] + b.r); (o[b.name] = o[b.name] || []).push(Math.round(g * 10) / 10); }); return o; }
    return { setExercise: setExercise, render: render, gaps: gaps };
  }

  return { createPlayer: createPlayer, hotOf: hotOf };
})();
