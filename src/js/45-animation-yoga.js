/* ==========================================================================
   45-animation-yoga.js  –  ANIMATION im Yoga-Stil (3D-Gliederpuppe, Matte, Schatten)
   Gleiche Schnittstelle wie die Strichfigur (40-animation.js): createPlayer(svg) -> { setExercise(ex), render(p) }.
   Die Strichfigur-Posen (05-pose.js) werden auf das Körpermodell der Yoga-App (y10-body.js) abgebildet und mit dem
   Zeichner der Yoga-App (y30-animation.js) gerendert. Winkelkonvention ist identisch (0 = oben, 90 = vorn).
   - Frontalansicht (view 'front'): Oberkörper, Becken und Kopf werden zum Betrachter gedreht (ty/py/hy = -90).
   - Pose-Feld y (Zehenstand): hebt die Figur an.
   - Zubehör (Wand, Stufe, Stange, Gewichte, Seil, Faszienrolle) wird als Zusatzobjekt in die 3D-Szene gezeichnet.
   - Faszienrolle: Körperstelle liegt fest auf der Rolle (wie in der Strichfigur), die Figur gleitet darüber.
   ========================================================================== */
App.AnimationYoga = (function () {
  const Y = App.YPose, YA = App.YAnim, S = App.Config.yoga.stage, lerp = (a, b, k) => a + (b - a) * k;
  App.YData = App.YData || { byId: {} };
  const ROLL_R = 8, ROLL_Y = 21, ROLL_Z = 14;   // Rollenradius, Höhe der Körperlinie über dem Boden, halbe Rollenbreite
  const SEG = { shin: j => [j.near.leg[1], j.near.leg[2]], thigh: j => [j.near.leg[0], j.near.leg[1]], torso: j => [j.hip, j.neck],
    upperArm: j => [j.near.arm[0], j.near.arm[1]], foreArm: j => [j.near.arm[1], j.near.arm[2]] };

  /** Strichfigur-Pose (aufgelöst) -> Yoga-Pose (aufgelöst). */
  function toPose(p, front) {
    const o = { a: p.a, b: p.b, l: p.l, r: p.r, hd: p.hd };
    if (front) { o.ty = -90; o.py = -90; o.hy = -90; }
    return Y.resolve(Y.P(p.t, o));
  }

  function createPlayer(svg) {
    let pl = null, A = null, B = null, ids = null, roll = null, props = [], pa = null, pb = null, jA = null, jB = null;

    function setExercise(e) {
      const sa = e.svgAnimation, front = sa.view === 'front';
      A = App.Pose.resolve(sa.a); B = App.Pose.resolve(sa.b);
      ids = ['t_' + e.id + '_a', 't_' + e.id + '_b'];
      App.YData.byId[ids[0]] = { resolved: toPose(A, front) }; App.YData.byId[ids[1]] = { resolved: toPose(B, front) };
      roll = sa.anchor === 'roller' && sa.roll ? sa.roll : null; props = sa.props || [];
      pl = YA.createPlayer(svg, ids, roll ? { span: [-95, 95] } : null);
      pa = pl.placed(ids[0]); pb = pl.placed(ids[1]); jA = Y.joints(pa.q); jB = Y.joints(pb.q);
      render(0);
    }

    /** Platzierung je Bild: Zehenstand (y) und Faszienrolle. */
    function adjust(k) {
      return function (q, j, off) {
        if (roll) {
          const s = SEG[roll.seg](j), f = roll.f[0] + (roll.f[1] - roll.f[0]) * k, c = [lerp(s[0][0], s[1][0], f), lerp(s[0][1], s[1][1], f)];
          return { off: [-c[0], S.floorY - ROLL_Y - c[1]], cx: 0 };
        }
        return { off: [off[0], off[1] + lerp(A.y || 0, B.y || 0, k)] };
      };
    }

    /** Zusatzobjekte in die 3D-Szene zeichnen. */
    function decorate() {
      return function (c) {
        const P = c.proj, F = c.F, el = c.el, f1 = c.f1, off = c.off, j = c.j;
        const sp = p => { const s = P(p); return f1(s[0]) + ',' + f1(s[1]); };
        const poly = (g, cls, pts) => el(g, 'polygon', { 'class': cls, points: pts.map(sp).join(' ') });
        const wp = (p, z) => [p[0] + off[0], p[1] + off[1], z || 0];
        const hand = [wp(j.near.arm[2], j.near.armZ[2]), wp(j.far.arm[2], j.far.armZ[2])];
        if (roll) {
          const g = c.gProps, cy = F - ROLL_R, a = P([0, cy, -ROLL_Z]), b = P([0, cy, ROLL_Z]);
          el(g, 'path', { 'class': 'y-roller', d: c.capPath(a, b, ROLL_R, ROLL_R) });
          const ang = ((off[0] - pa.off[0]) / ROLL_R) * 0.9, m = [Math.sin(ang) * (ROLL_R - 2), Math.cos(ang) * (ROLL_R - 2)], ctr = P([0, cy, ROLL_Z]);
          el(g, 'line', { 'class': 'y-rollmark', x1: f1(ctr[0] - m[0]), y1: f1(ctr[1] - m[1]), x2: f1(ctr[0] + m[0]), y2: f1(ctr[1] + m[1]) });
        }
        props.forEach(function (pr) {
          if (pr === 'wall') { const x = pa.minX - 3; poly(c.gProps, 'y-wall', [[x, F + 2.5, -70], [x, F - 115, -70], [x, F - 115, -2], [x, F + 2.5, -2]]); }
          else if (pr === 'wallB') { const x = pb.off[0] + jB.near.arm[2][0] + 3; poly(c.gProps, 'y-wall', [[x, F + 2.5, -70], [x, F - 115, -70], [x, F - 115, -2], [x, F + 2.5, -2]]); }
          else if (pr === 'step') {
            const an = [jA.near.leg[2][0] + pa.off[0], jA.near.leg[2][1] + pa.off[1]], top = Math.min(F - 4, an[1] + 4.5), x0 = an[0] - 22, x1 = an[0] + 22, z = 14;
            poly(c.gProps, 'y-box2', [[x1, top, -z], [x1, top, z], [x1, F, z], [x1, F, -z]]);
            poly(c.gProps, 'y-box', [[x0, top, z], [x1, top, z], [x1, F, z], [x0, F, z]]);
            poly(c.gProps, 'y-box', [[x0, top, -z], [x1, top, -z], [x1, top, z], [x0, top, z]]);
          } else if (pr === 'bar') {
            const h = [jA.near.arm[2][0] + pa.off[0], jA.near.arm[2][1] + pa.off[1] - 2], a = P([h[0], h[1], -22]), b = P([h[0], h[1], 22]);
            el(c.gProps, 'line', { 'class': 'y-bar', x1: f1(a[0]), y1: f1(a[1]), x2: f1(b[0]), y2: f1(b[1]) });
          } else if (pr === 'kb') { const s = P([hand[0][0], hand[0][1] + 4, hand[0][2]]); el(c.gFront, 'circle', { 'class': 'y-weight', r: 6.5, cx: f1(s[0]), cy: f1(s[1]) }); }
          else if (pr === 'dumbbell') hand.forEach(h => { const s = P([h[0], h[1] + 1, h[2]]); el(c.gFront, 'circle', { 'class': 'y-weight', r: 4.6, cx: f1(s[0]), cy: f1(s[1]) }); });
          else if (pr.rope) {
            const hp = [jA.hip[0] + pa.off[0], jA.hip[1] + pa.off[1]], an = P([hp[0] + (pr.rope[0] - 150), F - (160 - pr.rope[1]), 0]), s = P(hand[0]);
            el(c.gProps, 'line', { 'class': 'y-rope', x1: f1(s[0]), y1: f1(s[1]), x2: f1(an[0]), y2: f1(an[1]) });
            el(c.gProps, 'circle', { 'class': 'y-weight', r: 3, cx: f1(an[0]), cy: f1(an[1]) });
          }
        });
      };
    }

    function render(p) {
      if (!pl) return;
      const k = Math.max(0, Math.min(1, p)), e = YA.ease(k);
      pl.show(ids[0], ids[1], k, { adjust: adjust(e), decorate: decorate() });
    }
    return { setExercise: setExercise, render: render };
  }

  return { createPlayer: createPlayer };
})();
