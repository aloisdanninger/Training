/* ==========================================================================
   y10-body.js  –  Yoga: Körpermodell der Gliederpuppe (reine Geometrie, ohne DOM)
   Bewegung in der Bildebene, Figur blickt nach rechts. Winkel in Grad, ABSOLUT gemessen:
   0 = nach oben, 90 = nach rechts (vorn), 180 = nach unten, 270 = nach links (hinten).
   Die Tiefe (z, zum Betrachter = +) kommt über Seitenabstände und Drehungen dazu -> 3D-Darstellung in y30.

   Pose-Felder (Y.P(t, {...})):
     t   unterer Rücken (Becken -> Rückenmitte)     c   Krümmung: oberer Rücken = t + c
     hd  Kopfrichtung (Standard = oberer Rücken)
     a   [Oberarm, Unterarm] der nahen Seite     b  ferne Seite (Standard = a)
     h   [dx, Höhe, Beuge] nahe Hand erreicht einen Punkt dx neben der Schulter, Höhe über dem Boden (Arm-IK);
         Beuge +1 = Ellbogen nach hinten/außen (Uhrzeigersinn), -1 = Ellbogen nach vorn/oben
     hb  dasselbe für die ferne Hand
     grab [nah, fern]  Hand greift einen Beinpunkt derselben Seite: 'ankle' | 'knee' | 'toe' | 'shin' (null = frei)
     gb  [Beuge nah, Beuge fern] für grab (Standard 1)
     l   [Oberschenkel, Unterschenkel] nah    r  fern (Standard = l)
     f/g Fußrichtung nah/fern (Standard = Unterschenkel - 90°, Zehen nach vorn)
     hn  Handrichtung (Standard: flach nach vorn, wenn die Hand aufliegt, sonst Verlängerung des Unterarms)
     az  [Ellbogen, Hand] seitlicher Abstand zur Mitte (Standard [12, 13]; Gebetshände z. B. [12, 1.6])   bz  ferne Seite
     lz  [Knie, Knöchel] seitlicher Abstand (Standard [6, 6] = hüftbreit)   rz  ferne Seite   fo  Fußspitzen nach außen
     ty  Drehung des Oberkörpers um die Wirbelsäule (Grad; -90 = Brust zum Betrachter, z. B. Krieger II, Dreieck)
     py  Drehung des Beckens (Standard 0; offene Hüfte = -90)    hy  Kopfdrehung (-90 = Gesicht zum Betrachter)
         Bei Drehung liegen die Schultern/Hüftgelenke in der Bildebene: nah (+) = Rückseite, fern (-) = Vorderseite.
     pin 'foot' | 'hand' | 'knee' | 'hip' – welcher Körperpunkt an der Matte fest bleibt (Standard: automatisch)
     px  Matten-Position (x) dieses Punktes (Standard 0)
     touch  Liste der Bodenkontakte zur Selbstprüfung: hands feet heels knees hip back head forearms
   Seitliche Abstände verkürzen die Glieder in der Bildebene (3D-Länge bleibt gleich).
   Der Boden wird immer so gesetzt, dass der tiefste Punkt der Figur (inkl. Körperdicke) aufliegt.
   ========================================================================== */
App.YPose = (function () {
  const B = App.Config.yoga.body, R = Math.PI / 180;
  /* Körperdicke (Radius) an den Punkten – gleiche Werte nutzt der Zeichner (y30) */
  const RAD = { hip: 8, mid: 7, neck: 7.5, head: 9.5, knee: 4.6, ankle: 3.2, toe: 2.1, elbow: 3.3, wrist: 2.6 };
  const SH = 8.5, HP = 5.5;   // halbe Schulter- und Hüftbreite
  const v = (ang, len) => [Math.sin(ang * R) * len, -Math.cos(ang * R) * len];
  const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
  const lerp = (x, y, k) => x + (y - x) * k;
  const lerp2 = (x, y, k) => [lerp(x[0], y[0], k), lerp(x[1], y[1], k)];
  /** Länge eines Glieds in der Bildebene, wenn es dz in die Tiefe geht. */
  const segLen = (L, dz) => Math.sqrt(Math.max(L * L * 0.09, L * L - dz * dz));

  /** Kurzschreibweise zum Anlegen einer Pose. */
  function P(t, o) { return Object.assign({ t: t }, o || {}); }

  /** Fuß: Knöchel -> Zehenspitze; Sohle liegt 1 Einheit tiefer als die Knöchelachse (Richtung f+90). */
  const footTip = (ankle, f) => add(add(ankle, v(f, B.foot)), v(f + 90, 1.1));

  /** Gelenk seitlich der Wirbelsäule (Schulter, Hüfte): Lage in der Bildebene + Tiefe, abhängig von der Drehung. */
  function lateral(center, spineAng, yaw, half, sg) {
    const s = Math.sin(yaw * R), c = Math.cos(yaw * R), n = v(spineAng + 90, 1);
    return { p: [center[0] + sg * half * s * n[0], center[1] + sg * half * s * n[1]], z: sg * half * c };
  }

  /** Körper ohne Arme: Becken im Ursprung. */
  function trunkAndLegs(p) {
    const hip = [0, 0], mid = add(hip, v(p.t, B.torsoLow)), neck = add(mid, v(p.t + (p.c || 0), B.torsoUp));
    const hd = p.hd == null ? p.t + (p.c || 0) : p.hd, head = add(neck, v(hd, B.neck));
    const py = p.py || 0, fo = p.fo || 0;
    const leg = (q, f, lzv, sg) => {
      const H = lateral(hip, p.t, py, HP, sg), zK = H.z + sg * (lzv[0] - HP), zA = H.z + sg * (lzv[1] - HP);
      const k = add(H.p, v(q[0], segLen(B.thigh, zK - H.z))), a = add(k, v(q[1], segLen(B.shin, zA - zK)));
      return { pts: [H.p, k, a, footTip(a, f == null ? q[1] - 90 : f)], z: [H.z, zK, zA, zA + sg * fo] };
    };
    const l = p.l || [180, 180], r = p.r || l, lz = p.lz || [6, 6], rz = p.rz || lz;
    const N = leg(l, p.f, lz, 1), F = leg(r, p.g, rz, -1);
    return { hip: hip, mid: mid, neck: neck, head: head,
      near: { leg: N.pts, legZ: N.z }, far: { leg: F.pts, legZ: F.z } };
  }

  /** Schulter und Arm-Tiefen einer Seite. */
  function shoulder(j, q, sg) {
    const S = lateral(j.neck, q.t + (q.c || 0), q.ty || 0, SH, sg), zv = sg > 0 ? q.az : (q.bz || q.az);
    const zE = S.z + sg * (zv[0] - SH), zH = S.z + sg * (zv[1] - SH);
    return { p: S.p, z: S.z, zE: zE, zH: zH, L1: segLen(B.upperArm, zE - S.z), L2: segLen(B.foreArm, zH - zE) };
  }
  const arm = (S, q) => { const e = add(S.p, v(q[0], S.L1)); return [S.p, e, add(e, v(q[1], S.L2))]; };

  /** Zwei-Gelenk-IK: Winkel [Oberarm, Unterarm] so, dass die Hand den Punkt d (relativ zur Schulter) erreicht. */
  function ik(d, bend, L1, L2) {
    const dist0 = Math.hypot(d[0], d[1]);
    const dist = Math.max(Math.abs(L1 - L2) + 0.01, Math.min(L1 + L2 - 0.001, dist0));
    const base = Math.atan2(d[0], -d[1]) / R;
    const A = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)))) / R;
    const up = base + (bend >= 0 ? A : -A), e = v(up, L1), w = [d[0] - e[0], d[1] - e[1]];
    return [up, Math.atan2(w[0], -w[1]) / R];
  }
  const LEGPT = { knee: L => L[1], ankle: L => L[2], toe: L => L[3], shin: L => lerp2(L[1], L[2], 0.55) };

  /** Ergänzt Defaults und löst die Hand-IK auf (braucht den Boden: tiefster Punkt von Rumpf und Beinen). */
  function resolve(p) {
    const q = Object.assign({ a: [180, 180], l: [180, 180], az: [12, 13], lz: [6, 6], fo: 0, ty: 0, py: 0, hy: 0 }, p);
    if (q.g == null && !q.r && q.f != null) q.g = q.f;   // gleiche Fußstellung beidseitig, wenn nur f angegeben
    q.r = q.r || q.l; q.c = q.c || 0; q.bz = q.bz || q.az; q.rz = q.rz || q.lz;
    const j = trunkAndLegs(q), floor = lowest(j), gb = q.gb || [1, 1];
    const solve = (sg, target, bend) => { const S = shoulder(j, q, sg); return ik([target[0] - S.p[0], target[1] - S.p[1]], bend, S.L1, S.L2); };
    const handAt = (sg, h) => { const S = shoulder(j, q, sg); return solve(sg, [S.p[0] + h[0], floor - RAD.wrist - (h[1] || 0)], h[2] == null ? 1 : h[2]); };
    /* IK-Winkel um ganze Umdrehungen an die Vorgabe angleichen -> Übergänge nehmen den kurzen Weg */
    const near = (w, ref) => w.map((x, i) => { const r = ref && ref[i] != null ? ref[i] : 180; return x + 360 * Math.round((r - x) / 360); });
    const a0 = q.a, b0 = p.b || q.a;
    if (q.h) q.a = near(handAt(1, q.h), a0);
    if (q.grab && q.grab[0]) q.a = near(solve(1, LEGPT[q.grab[0]](j.near.leg), gb[0]), a0);
    if (q.hb) q.b = near(handAt(-1, q.hb), b0);
    else if (q.grab && q.grab[1]) q.b = near(solve(-1, LEGPT[q.grab[1]](j.far.leg), gb[1]), b0);
    q.b = q.b || q.a;
    return q;
  }

  /** Vorwärtskinematik: alle Gelenkpunkte (Becken im Ursprung) einer aufgelösten Pose. */
  function joints(q) {
    const j = trunkAndLegs(q);
    [['near', 1, q.a], ['far', -1, q.b]].forEach(o => {
      const S = shoulder(j, q, o[1]);
      j[o[0]].arm = arm(S, o[2]); j[o[0]].armZ = [S.z, S.zE, S.zH];
    });
    return j;
  }

  /** Interpolation zweier aufgelöster Posen (k = 0..1). Winkel werden linear gemischt. */
  function mix(A, B2, k) {
    const m = (x, y) => lerp2(x, y, k), hdOf = q => q.hd == null ? q.t + q.c : q.hd;
    const o = { t: lerp(A.t, B2.t, k), c: lerp(A.c, B2.c, k), hd: lerp(hdOf(A), hdOf(B2), k),
      a: m(A.a, B2.a), b: m(A.b, B2.b), l: m(A.l, B2.l), r: m(A.r, B2.r),
      az: m(A.az, B2.az), bz: m(A.bz, B2.bz), lz: m(A.lz, B2.lz), rz: m(A.rz, B2.rz), fo: lerp(A.fo || 0, B2.fo || 0, k),
      ty: lerp(A.ty || 0, B2.ty || 0, k), py: lerp(A.py || 0, B2.py || 0, k), hy: lerp(A.hy || 0, B2.hy || 0, k),
      f: lerp(footOf(A, 'near'), footOf(B2, 'near'), k), g: lerp(footOf(A, 'far'), footOf(B2, 'far'), k) };
    if (A.hn != null || B2.hn != null) o.hnMix = [A.hn, B2.hn, k];
    return o;
  }
  /** Übergang mit Bodenverankerung: Hände und Füße, die in BEIDEN Haltungen am Boden sind, bleiben stehen
      (oder werden mit kleinem Bogen umgesetzt, wenn sie sich verschieben); Arme und Beine folgen per IK.
      Das Becken wandert linear zwischen beiden Platzierungen. A/B: {q, off} (aus place), Rückgabe {q, off}. */
  function blend(A, B2, k, floorY) {
    const q = mix(A.q, B2.q, k), off = lerp2(A.off, B2.off, k);
    const ja = joints(A.q), jb = joints(B2.q), PI = Math.PI;
    const down = (p, r, o) => floorY - (p[1] + o[1] + r) < 2.5;
    const target = (pa, pb) => {   // Weltpunkt -> relativ zum gemischten Becken; Umsetzen mit kleinem Bogen
      const wa = add(pa, A.off), wb = add(pb, B2.off), d = Math.hypot(wb[0] - wa[0], wb[1] - wa[1]), t = lerp2(wa, wb, k);
      if (d > 4) t[1] -= Math.min(14, d * 0.35) * Math.sin(PI * k);
      return [t[0] - off[0], t[1] - off[1]];
    };
    const near = (x, y) => Math.abs(((x - y) % 360 + 540) % 360 - 180);
    const pick = (d, L1, L2, want) => { const s1 = ik(d, 1, L1, L2), s2 = ik(d, -1, L1, L2); return near(s1[0], want[0]) + near(s1[1], want[1]) <= near(s2[0], want[0]) + near(s2[1], want[1]) ? s1 : s2; };
    const jt = trunkAndLegs(q), legs = [];
    const st = [['near', 'l'], ['far', 'r']].map(o => {
      const La = ja[o[0]].leg, Lb = jb[o[0]].leg;
      const s = { o: o, La: La, Lb: Lb, onA: down(La[2], RAD.ankle, A.off) || down(La[3], RAD.toe, A.off), onB: down(Lb[2], RAD.ankle, B2.off) || down(Lb[3], RAD.toe, B2.off), ix: 2 };
      /* Ankerpunkt des Fußes: Knöchel oder Zehen – der Punkt, der in beiden Haltungen am Boden ist und am wenigsten wandert
         (Abrollen über die Zehen: Brett -> Tiefes Brett, Hund -> Brett) */
      const dist = i => Math.hypot(La[i][0] + A.off[0] - Lb[i][0] - B2.off[0], La[i][1] + A.off[1] - Lb[i][1] - B2.off[1]);
      const ok = i => down(La[i], i === 2 ? RAD.ankle : RAD.toe, A.off) && down(Lb[i], i === 2 ? RAD.ankle : RAD.toe, B2.off);
      if (ok(3) && (!ok(2) || dist(3) < dist(2))) s.ix = 3;
      return s;
    });
    /* Becken schwenkt auf einem Bogen um die stehenden Füße (Abstand und Winkel gemischt, nicht die Gerade):
       so bleiben die Beine beim Kippen (Hund -> Brett, Kobra -> Hund) gestreckt */
    const fix = st.filter(s => s.onA && s.onB);
    if (fix.length) {
      const avg = (k2, o2) => fix.reduce((m, s) => [m[0] + (s[k2][s.ix][0] + o2[0]) / fix.length, m[1] + (s[k2][s.ix][1] + o2[1]) / fix.length], [0, 0]);
      const pa = avg('La', A.off), pb = avg('Lb', B2.off);
      const aa = Math.atan2(A.off[1] - pa[1], A.off[0] - pa[0]), ab = Math.atan2(B2.off[1] - pb[1], B2.off[0] - pb[0]);
      let da = ab - aa; da = Math.atan2(Math.sin(da), Math.cos(da));
      const ang = aa + da * k, rad = lerp(Math.hypot(A.off[0] - pa[0], A.off[1] - pa[1]), Math.hypot(B2.off[0] - pb[0], B2.off[1] - pb[1]), k), c = lerp2(pa, pb, k);
      off[0] = c[0] + Math.cos(ang) * rad; off[1] = c[1] + Math.sin(ang) * rad;
    }
    const armDown = s => down(ja[s].arm[2], RAD.wrist, A.off) && down(jb[s].arm[2], RAD.wrist, B2.off);
    let anchored = st.some(s => s.onA && s.onB) || armDown('near') || armDown('far');
    /* Geschlossene Kette (Hände UND Füße stehen): Rumpfwinkel so wählen, dass der Abstand Schulter–Hand dem gemischten
       Abstand beider Haltungen entspricht – sonst knicken die Ellbogen ein, wenn das Becken um die Füße schwenkt */
    if (fix.length && armDown('near')) {
      const sd = (jj, qq) => { const S = shoulder(jj, qq, 1).p, H = jj.near.arm[2]; return Math.hypot(H[0] - S[0], H[1] - S[1]); };
      const want = lerp(sd(ja, A.q), sd(jb, B2.q), k);
      const hw = lerp2(add(ja.near.arm[2], A.off), add(jb.near.arm[2], B2.off), k);
      const t0 = q.t, hd0 = q.hd;
      let best = t0, bestE = 1e9;
      for (let dt = -70; dt <= 70; dt += 1) {
        q.t = t0 + dt;
        const S = shoulder(trunkAndLegs(q), q, 1).p, e = Math.abs(Math.hypot(hw[0] - off[0] - S[0], hw[1] - off[1] - S[1]) - want) + Math.abs(dt) * 0.02;
        if (e < bestE) { bestE = e; best = q.t; }
      }
      q.t = best; q.hd = hd0 + (best - t0);
    }
    /* Standbein (beidseitig am Boden) bleibt stehen; Spielbein (nur einseitig am Boden) hebt bzw. setzt mit Bogen auf,
       statt beim Winkel-Mischen durch den Boden zu schwingen */
    st.forEach(s => {
      if (!(s.onA && s.onB) && !(anchored && (s.onA || s.onB))) return;
      const o = s.o, L = jt[o[0]].leg, H = L[0], Z = jt[o[0]].legZ, T = target(s.La[s.ix], s.Lb[s.ix]);
      const t = [T[0] - (L[s.ix][0] - L[2][0]), T[1] - (L[s.ix][1] - L[2][1])];   // Knöchelziel aus Anker und gemischter Fußstellung
      q[o[1]] = pick([t[0] - H[0], t[1] - H[1]], segLen(B.thigh, Z[1] - Z[0]), segLen(B.shin, Z[2] - Z[1]), q[o[1]]);
      if (s.onA && s.onB) legs.push([o[0], t]);
    });
    if (legs.length) {   // Bein reicht nicht ganz (z. B. gestrecktes Standbein): Becken folgt dem Fuß statt umgekehrt
      const jn = trunkAndLegs(q), err = [0, 0];
      legs.forEach(g => { const p = jn[g[0]].leg[2]; err[0] += (g[1][0] - p[0]) / legs.length; err[1] += (g[1][1] - p[1]) / legs.length; });
      off[0] += err[0]; off[1] += err[1];
    }
    const jl = trunkAndLegs(q);
    [['near', 1, 'a'], ['far', -1, 'b']].forEach(o => {
      const Ha = ja[o[0]].arm[2], Hb = jb[o[0]].arm[2];
      const dA = down(Ha, RAD.wrist, A.off), dB = down(Hb, RAD.wrist, B2.off);
      const nearFloor = (p, o2) => floorY - (p[1] + o2[1]) < 30;   // Hand wird aus geringer Höhe aufgesetzt / abgehoben
      if (!(dA && dB) && !(anchored && (dA && nearFloor(Hb, B2.off) || dB && nearFloor(Ha, A.off)))) return;
      const S = shoulder(jl, q, o[1]), t = target(Ha, Hb);
      q[o[2]] = pick([t[0] - S.p[0], t[1] - S.p[1]], S.L1, S.L2, q[o[2]]);
      anchored = true;
    });
    const low = lowest(joints(q));
    off[1] = anchored ? Math.min(off[1], floorY - low) : floorY - low;   // nie in den Boden; ohne Anker wie bisher aufliegen
    return { q: q, off: off };
  }
  function footOf(q, side) { const f = side === 'near' ? q.f : q.g, s = side === 'near' ? q.l[1] : q.r[1]; return f == null ? s - 90 : f; }

  /** Alle Punkte mit Auflageradius (für Bodenberührung). */
  function bodyPoints(j) {
    const out = [];
    const put = (name, pt, r) => { if (pt) out.push({ name: name, p: pt, r: r }); };
    put('hip', j.hip, RAD.hip); put('back', j.mid, RAD.mid); put('back', j.neck, RAD.neck); put('head', j.head, RAD.head);
    ['near', 'far'].forEach(s => {
      const L = j[s].leg, A = j[s].arm;
      put('knees', L[1], RAD.knee); put('heels', L[2], RAD.ankle); put('feet', L[3], RAD.toe);
      if (A) { put('forearms', A[1], RAD.elbow); put('hands', A[2], RAD.wrist); }
    });
    return out;
  }
  const lowest = j => Math.max.apply(null, bodyPoints(j).map(o => o.p[1] + o.r));

  /** Automatischer Fixpunkt: Hand, wenn sie aufliegt, sonst Fuß (Ferse/Zehen), sonst Knie, sonst Becken. */
  function autoPin(j) {
    const low = lowest(j), on = (pt, r) => pt[1] + r >= low - 2;
    if (on(j.near.arm[2], RAD.wrist)) return 'hand';
    if (on(j.near.leg[2], RAD.ankle) || on(j.near.leg[3], RAD.toe)) return 'foot';
    if (on(j.near.leg[1], RAD.knee)) return 'knee';
    return 'hip';
  }
  function pinPoint(j, pin) {
    return pin === 'hand' ? j.near.arm[2] : pin === 'foot' ? j.near.leg[2] : pin === 'knee' ? j.near.leg[1] : pin === 'head' ? j.head : j.hip;
  }

  /** Platzierung einer aufgelösten Pose: Verschiebung [ox, oy] in Matten-Koordinaten (Boden y = floorY). */
  function place(q, floorY) {
    const j = joints(q), pin = q.pin || autoPin(j), pp = pinPoint(j, pin);
    return { off: [(q.px || 0) - pp[0], floorY - lowest(j)], pin: pin };
  }

  /** Selbstprüfung: liefert Abweichungen der geforderten Bodenkontakte (touch). */
  function check(q) {
    const j = joints(q), low = lowest(j), probs = [];
    const byName = {}; bodyPoints(j).forEach(o => { (byName[o.name] = byName[o.name] || []).push(o); });
    (q.touch || []).forEach(n => {
      const best = Math.max.apply(null, (byName[n] || []).map(o => o.p[1] + o.r));
      if (!(low - best <= 2.5)) probs.push(n + ' schwebt ' + (low - best).toFixed(1));
    });
    return probs;
  }

  return { P: P, resolve: resolve, joints: joints, mix: mix, blend: blend, place: place, check: check, bodyPoints: bodyPoints, lowest: lowest, footOf: footOf, lateral: lateral, ik: ik, shoulder: shoulder, RAD: RAD, SH: SH, HP: HP, v: v };
})();
