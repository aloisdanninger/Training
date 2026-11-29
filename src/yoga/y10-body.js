/* ==========================================================================
   y10-body.js  –  Yoga: Körpermodell der Strichfigur (reine Geometrie, ohne DOM)
   Ansicht von der Seite, Figur blickt nach rechts. Winkel in Grad, ABSOLUT gemessen:
   0 = nach oben, 90 = nach rechts (vorn), 180 = nach unten, 270 = nach links (hinten).

   Pose-Felder (Y.P(t, {...})):
     t   unterer Rücken (Becken -> Rückenmitte)     c   Krümmung: oberer Rücken = t + c (c>0 = rund/Katzenbuckel bei Bauchlage)
     hd  Kopfrichtung (Standard = oberer Rücken)
     a   [Oberarm, Unterarm] der vorderen (nahen) Seite     b  hintere Seite (Standard = a)
     h   [dx, Höhe, Beuge] Hand erreicht einen Punkt dx neben der Schulter, Höhe über dem Boden (Arm-IK);
         Beuge +1 = Ellbogen nach hinten/außen (Uhrzeigersinn), -1 = Ellbogen nach vorn/oben
     l   [Oberschenkel, Unterschenkel] vorn    r  hinten (Standard = l)
     f/g Fußrichtung vorn/hinten (Standard = Unterschenkel - 90°, Zehen nach vorn)
     pin 'foot' | 'hand' | 'knee' | 'hip' – welcher Körperpunkt an der Matte fest bleibt (Standard: automatisch)
     px  Matten-Position (x) dieses Punktes (Standard 0)
     touch  Liste der Bodenkontakte zur Selbstprüfung: hands feet heels knees hip back head forearms
   Der Boden wird immer so gesetzt, dass der tiefste Punkt der Figur aufliegt.
   ========================================================================== */
App.YPose = (function () {
  const B = App.Config.yoga.body, R = Math.PI / 180, PT = 3;   // PT = halbe Strichstärke (Auflage)
  const v = (ang, len) => [Math.sin(ang * R) * len, -Math.cos(ang * R) * len];
  const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
  const lerp = (x, y, k) => x + (y - x) * k;
  const lerp2 = (x, y, k) => [lerp(x[0], y[0], k), lerp(x[1], y[1], k)];

  /** Kurzschreibweise zum Anlegen einer Pose. */
  function P(t, o) { return Object.assign({ t: t }, o || {}); }

  /** Körper ohne Arme: Becken im Ursprung. */
  function trunkAndLegs(p) {
    const hip = [0, 0], mid = add(hip, v(p.t, B.torsoLow)), neck = add(mid, v(p.t + (p.c || 0), B.torsoUp));
    const hd = p.hd == null ? p.t + (p.c || 0) : p.hd, head = add(neck, v(hd, B.neck));
    const leg = (q, f) => { const k = add(hip, v(q[0], B.thigh)), a = add(k, v(q[1], B.shin)); return [hip, k, a, add(a, v(f == null ? q[1] - 90 : f, B.foot))]; };
    const l = p.l || [180, 180], r = p.r || l;
    return { hip: hip, mid: mid, neck: neck, head: head, near: { leg: leg(l, p.f) }, far: { leg: leg(r, p.g) } };
  }
  const arm = (o, q) => { const e = add(o, v(q[0], B.upperArm)); return [o, e, add(e, v(q[1], B.foreArm))]; };

  /** Zwei-Gelenk-IK: Winkel [Oberarm, Unterarm] so, dass die Hand den Punkt d (relativ zur Schulter) erreicht. */
  function ik(d, bend) {
    const L1 = B.upperArm, L2 = B.foreArm, dist0 = Math.hypot(d[0], d[1]);
    const dist = Math.max(Math.abs(L1 - L2) + 0.01, Math.min(L1 + L2 - 0.001, dist0));
    const base = Math.atan2(d[0], -d[1]) / R;
    const A = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)))) / R;
    const up = base + (bend >= 0 ? A : -A), e = add([0, 0], v(up, L1)), w = [d[0] - e[0], d[1] - e[1]];
    return [up, Math.atan2(w[0], -w[1]) / R];
  }

  /** Ergänzt Defaults und löst die Hand-IK auf (braucht den Boden: tiefster Punkt von Rumpf und Beinen). */
  function resolve(p) {
    const q = Object.assign({ a: [180, 180], l: [180, 180] }, p);
    if (q.g == null && !q.r && q.f != null) q.g = q.f;   // gleiche Fußstellung beidseitig, wenn nur f angegeben
    q.r = q.r || q.l; q.c = q.c || 0;
    if (q.h) {
      const j = trunkAndLegs(q), pts = [j.hip, j.mid, j.neck].concat(j.near.leg, j.far.leg), floor = Math.max.apply(null, pts.map(z => z[1])) + PT;
      const tgt = [q.h[0], floor - PT - (q.h[1] || 0) - j.neck[1]];
      q.a = ik(tgt, q.h[2] == null ? 1 : q.h[2]);
    }
    q.b = q.b || q.a;
    return q;
  }

  /** Vorwärtskinematik: alle Gelenkpunkte (Becken im Ursprung) einer aufgelösten Pose. */
  function joints(q) {
    const j = trunkAndLegs(q);
    j.near.arm = arm(j.neck, q.a); j.far.arm = arm(j.neck, q.b);
    return j;
  }

  /** Interpolation zweier aufgelöster Posen (k = 0..1). Winkel werden linear gemischt. */
  function mix(A, B2, k) {
    const m = (x, y) => lerp2(x, y, k);
    return { t: lerp(A.t, B2.t, k), c: lerp(A.c, B2.c, k), hd: lerp(A.hd == null ? A.t + A.c : A.hd, B2.hd == null ? B2.t + B2.c : B2.hd, k),
      a: m(A.a, B2.a), b: m(A.b, B2.b), l: m(A.l, B2.l), r: m(A.r, B2.r),
      f: lerp(footOf(A, 'near'), footOf(B2, 'near'), k), g: lerp(footOf(A, 'far'), footOf(B2, 'far'), k) };
  }
  function footOf(q, side) { const f = side === 'near' ? q.f : q.g, s = side === 'near' ? q.l[1] : q.r[1]; return f == null ? s - 90 : f; }

  /** Alle Punkte mit Auflageradius (für Bodenberührung). */
  function bodyPoints(j) {
    const out = [];
    const put = (name, pt, r) => out.push({ name: name, p: pt, r: r == null ? PT : r });
    put('hip', j.hip); put('back', j.mid); put('back', j.neck); put('head', j.head, B.head + 1);
    ['near', 'far'].forEach(s => {
      const L = j[s].leg, A = j[s].arm;
      put('knees', L[1]); put('heels', L[2]); put('feet', L[3]);
      put('forearms', A[1]); put('hands', A[2]);
    });
    return out;
  }
  const lowest = j => Math.max.apply(null, bodyPoints(j).map(o => o.p[1] + o.r));

  /** Automatischer Fixpunkt: Hand, wenn sie aufliegt, sonst Fuß (Ferse/Zehen), sonst Becken. */
  function autoPin(j) {
    const low = lowest(j), on = pt => pt[1] + PT >= low - 2;
    if (on(j.near.arm[2])) return 'hand';
    if (on(j.near.leg[2]) || on(j.near.leg[3])) return 'foot';
    if (on(j.near.leg[1])) return 'knee';
    return 'hip';
  }
  function pinPoint(j, pin) {
    return pin === 'hand' ? j.near.arm[2] : pin === 'foot' ? j.near.leg[2] : pin === 'knee' ? j.near.leg[1] : j.hip;
  }

  /** Platzierung einer aufgelösten Pose: Verschiebung [ox, oy] in Matten-Koordinaten (Boden y = floorY). */
  function place(q, floorY) {
    const j = joints(q), pin = q.pin || autoPin(j), pp = pinPoint(j, pin);
    return { off: [(q.px || 0) - pp[0], floorY - lowest(j)], pin: pin };
  }

  /** Selbstprüfung: liefert Abweichungen der geforderten Bodenkontakte (touch) und Punkte unter dem Boden. */
  function check(q) {
    const j = joints(q), low = lowest(j), probs = [];
    const byName = {}; bodyPoints(j).forEach(o => { (byName[o.name] = byName[o.name] || []).push(o); });
    (q.touch || []).forEach(n => {
      const best = Math.max.apply(null, (byName[n] || []).map(o => o.p[1] + o.r));
      if (!(low - best <= 2.5)) probs.push(n + ' schwebt ' + (low - best).toFixed(1));
    });
    return probs;
  }

  return { P: P, resolve: resolve, joints: joints, mix: mix, place: place, check: check, bodyPoints: bodyPoints, lowest: lowest, footOf: footOf };
})();
