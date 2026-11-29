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

  /** Gelenkwinkel (relativ zum übergeordneten Glied), jeweils in ein Fenster gelegt, das den anatomischen Bereich
      enthält und die unmögliche Richtung ausspart: Gemischt wird nur innerhalb des Fensters -> kein Gelenk dreht
      „durch“ (Knie nicht nach vorn überstreckt, Hüfte nicht durch die Überstreckung, Rumpf den kurzen Weg).
      Hüfte = Oberschenkel − Rumpf (0 = Bein am Bauch, 180 = gestreckt), Knie = Unterschenkel − Oberschenkel (0 = gestreckt,
      + = gebeugt), Fuß = Fuß − Unterschenkel, Schulter = Oberarm − oberer Rücken (0 = Arm über Kopf, 180 = hängend),
      Ellbogen = Oberarm − Unterarm, Kopf = Kopf − oberer Rücken. */
  const wrap = (x, lo) => x - 360 * Math.floor((x - lo) / 360);   // -> [lo, lo + 360)
  const JW = { hip: -70, knee: -60, foot: -210, sh: -100, el: -90, head: -180 };
  const JR = { hip: [-60, 265], knee: [-12, 177], foot: [-195, 50], el: [-25, 175], head: [-95, 110] };
  function jointAngles(q) {
    const up = q.t + (q.c || 0), hd = q.hd == null ? up : q.hd;
    const leg = (L, f) => [wrap(L[0] - q.t, JW.hip), wrap(L[1] - L[0], JW.knee), wrap(f - L[1], JW.foot)];
    const arm = A => [wrap(A[0] - up, JW.sh), wrap(A[0] - A[1], JW.el)];
    return { head: wrap(hd - up, JW.head), l: leg(q.l, footOf(q, 'near')), r: leg(q.r, footOf(q, 'far')), a: arm(q.a), b: arm(q.b) };
  }
  /** Drehweg des Rumpfs: der kurze Weg – außer er führt kopfüber (180°), ohne dass eine der Haltungen umgekehrt ist
      (Rückenlage -> Kind: erst aufsetzen, dann vorbeugen; nicht durch den Kopfstand). */
  function trunkTurn(A, B2) {
    const d = wrap(B2.t - A.t, -180), inv = x => Math.abs(wrap(x, 0) - 180) < 45;
    if (inv(A.t) || inv(B2.t)) return d;
    const thru = dd => { const s = wrap(180 - A.t, 0); return dd > 0 ? s < dd : 360 - s < -dd; };   // erreicht der Weg 180°?
    return thru(d) && !thru(d - 360 * Math.sign(d)) ? d - 360 * Math.sign(d) : d;
  }
  /** Interpolation zweier aufgelöster Posen (k = 0..1): Rumpf ohne Kopfüber-Umweg, alle Glieder in Gelenkwinkeln. */
  function mix(A, B2, k) {
    const m = (x, y) => lerp2(x, y, k), ja = jointAngles(A), jb = jointAngles(B2), J = (s, i) => lerp(ja[s][i], jb[s][i], k);
    const t = A.t + trunkTurn(A, B2) * k, c = lerp(A.c || 0, B2.c || 0, k), up = t + c;
    const leg = s => { const th = t + J(s, 0), sh = th + J(s, 1); return { L: [th, sh], f: sh + J(s, 2) }; };
    const arm = s => { const u = up + J(s, 0); return [u, u - J(s, 1)]; };
    const L = leg('l'), Rr = leg('r');
    const o = { t: t, c: c, hd: up + lerp(ja.head, jb.head, k),
      a: arm('a'), b: arm('b'), l: L.L, r: Rr.L, f: L.f, g: Rr.f,
      az: m(A.az, B2.az), bz: m(A.bz, B2.bz), lz: m(A.lz, B2.lz), rz: m(A.rz, B2.rz), fo: lerp(A.fo || 0, B2.fo || 0, k),
      ty: lerp(A.ty || 0, B2.ty || 0, k), py: lerp(A.py || 0, B2.py || 0, k), hy: lerp(A.hy || 0, B2.hy || 0, k) };
    if (A.hn != null || B2.hn != null) o.hnMix = [A.hn, B2.hn, k];
    return o;
  }
  /** Übergang mit Bodenverankerung: Hände und Füße, die in BEIDEN Haltungen am Boden sind, bleiben stehen
      (oder werden mit kleinem Bogen umgesetzt, wenn sie sich verschieben); Arme und Beine folgen per IK.
      Das Becken wandert linear zwischen beiden Platzierungen. A/B: {q, off} (aus place), Rückgabe {q, off}. */
  /** Weg der Arme: Würde ein Arm beim Mischen durch den Boden schwingen (Bauchlage: Hände unter der Stirn -> neben dem
      Körper), wird er seitlich abgespreizt (über den Boden geführt) – die Schulter kann nicht hinten herum überstrecken.
      Gewählt einmal je Übergang (gleich für alle k -> kein Springen). Rückgabe: zusätzlicher Seitenabstand je Arm. */
  const sideCache = new WeakMap();
  const spread = (q, sd, k) => { ['a', 'b'].forEach(s => { const w = sd[s] * Math.sin(Math.PI * k), z = s === 'a' ? 'az' : 'bz'; if (w) q[z] = [q[z][0] + w * 0.6, q[z][1] + w]; }); return q; };
  function armSide(A, B2, floorY) {
    let m = sideCache.get(A.q); if (!m) sideCache.set(A.q, m = new Map());
    const key = B2.q; if (m.has(key)) return m.get(key);
    const pen = (sd, s) => [0.2, 0.4, 0.6, 0.8].reduce((sum, ks) => {
      const j = joints(spread(mix(A.q, B2.q, ks), sd, ks)), oy = lerp(A.off[1], B2.off[1], ks), arm = j[s === 'a' ? 'near' : 'far'].arm;
      return sum + Math.max(0, arm[2][1] + oy + RAD.wrist - floorY - 2) + Math.max(0, arm[1][1] + oy + RAD.elbow - floorY - 2);
    }, 0);
    const out = { a: 0, b: 0 };
    ['a', 'b'].forEach(s => {
      let bestP = pen(out, s);
      if (bestP > 8) [20, 35, 50].some(w => { const p = pen(Object.assign({}, out, { [s]: w }), s); if (p < bestP) { out[s] = w; bestP = p; } return p < 4; });
    });
    m.set(key, out);
    return out;
  }
  /** Rumpfkorrektur der geschlossenen Kette, einmal je Übergang von k = 0 bis 1 stetig verfolgt (21 Stützstellen). */
  const chainCache = new WeakMap();
  function chainDt(A, B2, floorY, k) {
    let m = chainCache.get(A.q); if (!m) chainCache.set(A.q, m = new Map());
    let tab = m.get(B2.q);
    if (!tab) {
      const tr = { prev: null }; tab = [];
      for (let i = 0; i <= 20; i++) { tr.dt = 0; blend(A, B2, i / 20, floorY, tr); tab.push(tr.dt); }
      m.set(B2.q, tab);
    }
    const x = Math.max(0, Math.min(20, k * 20)), i = Math.min(19, Math.floor(x));
    return lerp(tab[i], tab[i + 1], x - i);
  }
  function blend(A, B2, k, floorY, track) {
    const q = spread(mix(A.q, B2.q, k), armSide(A, B2, floorY), k), off = lerp2(A.off, B2.off, k);
    const ja = joints(A.q), jb = joints(B2.q), PI = Math.PI;
    const down = (p, r, o) => floorY - (p[1] + o[1] + r) < 2.5;
    const target = (pa, pb) => {   // Weltpunkt -> relativ zum gemischten Becken; Umsetzen mit kleinem Bogen
      const wa = add(pa, A.off), wb = add(pb, B2.off), d = Math.hypot(wb[0] - wa[0], wb[1] - wa[1]), t = lerp2(wa, wb, k);
      if (d > 4) t[1] -= Math.min(14, d * 0.35) * Math.sin(PI * k);
      return [t[0] - off[0], t[1] - off[1]];
    };
    const near = (x, y) => Math.abs(((x - y) % 360 + 540) % 360 - 180);
    /* IK-Lösung wählen: anatomisch möglich (Knie/Ellbogen beugen nur in eine Richtung), sonst die näher an der Mischung */
    const bad = (s, w) => { const x = w === 'knee' ? wrap(s[1] - s[0], JW.knee) : wrap(s[0] - s[1], JW.el), r = JR[w]; return x < r[0] || x > r[1] ? 1000 : 0; };
    /* Maß: Abstand des Ellbogens/Knies zur Lage in der Mischung (stetig, auch wenn der gemischte Winkel über die volle Beuge läuft) */
    /* sg: bevorzugte Beugerichtung (Vorzeichen des Gelenkwinkels) – verhindert, dass der Ellbogen mitten im Übergang umklappt */
    const pick = (d, L1, L2, want, w, sg) => {
      const e0 = v(want[0], L1), s1 = ik(d, 1, L1, L2), s2 = ik(d, -1, L1, L2);
      const sgn = s => { const x = wrap(s[0] - s[1], -180); return Math.abs(x) < 8 || Math.abs(x) > 172 ? 0 : Math.sign(x); };
      const sc = s => { const e = v(s[0], L1); return Math.hypot(e[0] - e0[0], e[1] - e0[1]) + (w ? bad(s, w) : 0) + (sg && sgn(s) === -sg ? 500 : 0); };
      const r = sc(s1) <= sc(s2) ? s1 : s2;
      return [want[0] + wrap(r[0] - want[0], -180), want[1] + wrap(r[1] - want[1], -180)];   // nahe an der Mischung bleiben (kein Sprung um 360°)
    };
    const jt = trunkAndLegs(q), legs = [];
    const st = [['near', 'l'], ['far', 'r']].map(o => {
      const La = ja[o[0]].leg, Lb = jb[o[0]].leg;
      const s = { o: o, La: La, Lb: Lb, onA: down(La[2], RAD.ankle, A.off) || down(La[3], RAD.toe, A.off), onB: down(Lb[2], RAD.ankle, B2.off) || down(Lb[3], RAD.toe, B2.off), ix: 2 };
      /* Ankerpunkt des Fußes: Knöchel oder Zehen – der Punkt, der in beiden Haltungen am Boden ist und am wenigsten wandert
         (Abrollen über die Zehen: Brett -> Tiefes Brett, Hund -> Brett) */
      const dist = i => Math.hypot(La[i][0] + A.off[0] - Lb[i][0] - B2.off[0], La[i][1] + A.off[1] - Lb[i][1] - B2.off[1]);
      const ok = i => down(La[i], i === 2 ? RAD.ankle : RAD.toe, A.off) && down(Lb[i], i === 2 ? RAD.ankle : RAD.toe, B2.off);
      if (ok(3) && (!ok(2) || dist(3) < dist(2))) s.ix = 3;
      /* Weiter Weg (Pflug -> Rückenlage: Zehen hinter dem Kopf -> vorn): Bein schwingt frei durch die Luft, nicht über den Boden */
      const side = (L, o2) => L[s.ix][0] + o2[0] - (L[0][0] + o2[0]);   // Fuß vor (+) oder hinter (−) dem Hüftgelenk
      if (s.onA && s.onB && dist(s.ix) > 0.6 * (B.thigh + B.shin) && side(La, A.off) * side(Lb, B2.off) < 0 && Math.abs(side(La, A.off)) > 15 && Math.abs(side(Lb, B2.off)) > 15) s.onA = s.onB = false;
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
    /* Hand, die weit von hinter nach vor die Schulter wandert (Heuschrecke -> Kind), wird frei umgesetzt, nicht über den Boden geführt */
    const swingArm = s => { const sx = jj => jj[s].arm[2][0] - jj[s].arm[0][0], a = sx(ja), b = sx(jb);   // Hand vor (+) / hinter (−) der Schulter
      return a * b < 0 && Math.abs(a) > 10 && Math.abs(b) > 10 && Math.abs(a - b) > 0.6 * (B.upperArm + B.foreArm); };
    const armDown = s => down(ja[s].arm[2], RAD.wrist, A.off) && down(jb[s].arm[2], RAD.wrist, B2.off) && !swingArm(s);
    let anchored = st.some(s => s.onA && s.onB) || armDown('near') || armDown('far');
    /* Geschlossene Kette (Hände UND Füße stehen): Rumpfwinkel so wählen, dass der Abstand Schulter–Hand dem gemischten
       Abstand beider Haltungen entspricht – sonst knicken die Ellbogen ein, wenn das Becken um die Füße schwenkt */
    if (fix.length && armDown('near')) {
      const sd = (jj, qq) => { const S = shoulder(jj, qq, 1).p, H = jj.near.arm[2]; return Math.hypot(H[0] - S[0], H[1] - S[1]); };
      const want = lerp(sd(ja, A.q), sd(jb, B2.q), k);
      const hw = lerp2(add(ja.near.arm[2], A.off), add(jb.near.arm[2], B2.off), k);
      const t0 = q.t, hd0 = q.hd;
      /* Das Fehlerminimum, das dem gemischten Winkel am nächsten liegt (nicht das globale) – sonst springt der Rumpf zwischen zwei Lösungen */
      const errs = [];
      for (let dt = -70; dt <= 70; dt += 1) {
        q.t = t0 + dt;
        const S = shoulder(trunkAndLegs(q), q, 1).p;
        errs.push(Math.abs(Math.hypot(hw[0] - off[0] - S[0], hw[1] - off[1] - S[1]) - want));
      }
      /* Bezug: beim Verfolgen der vorige Rumpfwinkel, sonst der einmal je Übergang stetig verfolgte Verlauf (Tabelle) */
      const ref = t0 + (track ? (track.prev == null ? 0 : track.prev) : chainDt(A, B2, floorY, k));
      let best = t0, bd = 1e9;
      errs.forEach((e, i) => { const tt = t0 + i - 70; if ((i === 0 || e <= errs[i - 1]) && (i === errs.length - 1 || e <= errs[i + 1]) && Math.abs(tt - ref) < bd) { bd = Math.abs(tt - ref); best = tt; } });
      if (track) { track.prev = best - t0; track.dt = best - t0; }
      q.t = best; q.hd = hd0 + (best - t0);
    }
    /* Standbein (beidseitig am Boden) bleibt stehen; Spielbein (nur einseitig am Boden) hebt bzw. setzt mit Bogen auf,
       statt beim Winkel-Mischen durch den Boden zu schwingen */
    st.forEach(s => {
      if (!(s.onA && s.onB) && !(anchored && (s.onA || s.onB))) return;
      const o = s.o, L = jt[o[0]].leg, H = L[0], Z = jt[o[0]].legZ, T = target(s.La[s.ix], s.Lb[s.ix]);
      const t = [T[0] - (L[s.ix][0] - L[2][0]), T[1] - (L[s.ix][1] - L[2][1])];   // Knöchelziel aus Anker und gemischter Fußstellung
      q[o[1]] = pick([t[0] - H[0], t[1] - H[1]], segLen(B.thigh, Z[1] - Z[0]), segLen(B.shin, Z[2] - Z[1]), q[o[1]], 'knee');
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
      if (!(dA && dB) && !(anchored && (dA && nearFloor(Hb, B2.off) || dB && nearFloor(Ha, A.off))) || swingArm(o[0])) return;
      const ea = wrap(A.q[o[2]][0] - A.q[o[2]][1], JW.el), eb = wrap(B2.q[o[2]][0] - B2.q[o[2]][1], JW.el);
      /* Ganz gefalteter Arm (Hände unter der Stirn) stützt nicht: Arm folgt der Mischung statt der IK (IK klappt sonst den Oberarm um) */
      if (Math.abs(wrap(ea, -180)) > 130 || Math.abs(wrap(eb, -180)) > 130) return;
      const S = shoulder(jl, q, o[1]), t = target(Ha, Hb);
      /* Beugerichtung aus den Haltungen (deutlich gebeugt), sonst natürliche Beuge (+, Ellbogen nach hinten) */
      const sg = Math.abs(ea) > 15 && Math.abs(eb) > 15 ? Math.sign(k < 0.5 ? ea : eb) : Math.abs(ea) > 15 ? Math.sign(ea) : Math.abs(eb) > 15 ? Math.sign(eb) : 1;
      q[o[2]] = pick([t[0] - S.p[0], t[1] - S.p[1]], S.L1, S.L2, q[o[2]], null, sg);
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

  return { P: P, resolve: resolve, joints: joints, mix: mix, jointAngles: jointAngles, JR: JR, blend: blend, place: place, check: check, bodyPoints: bodyPoints, lowest: lowest, footOf: footOf, lateral: lateral, ik: ik, shoulder: shoulder, RAD: RAD, SH: SH, HP: HP, v: v };
})();
