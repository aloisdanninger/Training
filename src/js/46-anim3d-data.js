/* ==========================================================================
   46-anim3d-data.js  –  DATEN: Feinschliff der Übungen für den Yoga-Stil (3D)
   Übungs-ID -> y3d-Angaben (Felder siehe 45-animation-yoga.js). Die Strichfigur nutzt diese Daten nicht.
   full: true = Pose komplett in Yoga-Feldern (y10-body.js), sonst werden die Felder über die Strichfigur-Pose gelegt.
   ========================================================================== */
App.Anim3D = {
  /* ---------- Oberkörper · Drücken ---------- */
  schraeg_liegestuetz: { hold: 'hands', pin: 'toe', view2: 'front',
    a: { full: true, t: 42, a: [178, 178], l: [222, 222], f: 150, hn: 90, az: [16, 18] },
    b: { full: true, t: 52, a: [178, 178], l: [232, 232], f: 155, hn: 90, az: [18, 18] },
    props: [{ box: { at: 'hand', x: [-12, 14], top: 'at', bench: true, z: 20 } }] },
  arnold_press: { grip: ['sup', 'pro'], props: ['dumbbell'], view2: 'front',
    a: { full: true, a: [160, 8], az: [9, 8] },
    mid: { full: true, a: [150, 0], az: [25, 23] },
    b: { full: true, a: [2, 2], az: [12, 12] } },
  schulterdruecken: { grip: 'pro', props: ['dumbbell'], view2: 'front',
    a: { full: true, a: [150, 2], az: [24, 23] }, b: { full: true, a: [2, 2], az: [12, 12] } },
  /* ---------- Oberkörper · Ziehen ---------- */
  face_pull: { grip: 'neu', view2: 'top', props: [{ rope: { x: 48, h: 112 } }],
    a: { full: true, a: [80, 82], az: [10, 9] },
    b: { full: true, a: [272, 40], az: [25, 15] } },
  upright_row: { view: 'front', grip: 'pro', props: ['dumbbell'],
    a: { full: true, a: [172, 174], b: [188, 186], az: [10, 12], bz: [7, 5] },
    b: { full: true, a: [252, 112], b: [108, 248], az: [12, 13], bz: [5, 4] } },
  trizeps_dip: { hold: 'hands', pin: 'ankle', bend: 1, view2: 'front',
    a: { full: true, t: 4, a: [190, 190], l: [100, 178], f: 90, hn: 90, az: [11, 11] },
    b: { full: true, t: 10, a: [190, 190], l: [72, 158], f: 90, hn: 90, az: [11, 11] },
    props: [{ box: { at: 'hand', x: [-30, 4], top: 'at', bench: true, z: 20 } }] },
  bizeps_curl: { grip: 'sup' },
  /* ---------- Rumpf ---------- */
  plank: { pin: 'toe', grip: 'neu',
    a: { full: true, t: 83.5, a: [180, 90], l: [263.5, 263.5], f: 170, az: [11, 8] },
    b: { full: true, t: 83, a: [180, 90], l: [263, 263], f: 170, az: [11, 8] } },
  pallof_press: { view: 'front', grip: 'neu', props: [{ band: { x: -60, h: 96 } }], view2: 'top',
    a: { full: true, a: [170, 60], b: [190, 300], az: [11, 16], bz: [6, 1] },
    b: { full: true, a: [176, 176], b: [184, 184], az: [29, 51], bz: [-12, -34] } },
  russian_twist: { grip: 'neu', view2: 'top', a: { ty: 35, az: [12, 2], bz: [12, 2] }, b: { ty: -35, az: [12, 2], bz: [12, 2] } },
  /* ---------- Unterkörper ---------- */
  goblet_squat: { grip: 'neu', props: ['kb'], kbDown: true, both: { az: [11, 2], bz: [11, 2] } },
  step_up: { pin: 'ankle' },
  bulgarian_split_squat: { pin: 'fankle', props: [{ box: { at: 'foot', x: [-20, 6], top: 'at', bench: true, z: 18 } }],
    a: { full: true, t: 2, l: [205, 290], r: [165, 192], f: 250, g: 90 },
    b: { full: true, t: 8, l: [218.8, 379.2], r: [105, 175], f: 250, g: 90 } },
  hip_thrust: { pin: 'neck', hold: 'none',
    a: { full: true, t: 300, hd: 290, a: [200, 270], l: [67, 165.5], f: 90 },
    b: { full: true, t: 270, hd: 255, a: [200, 270], l: [95, 180], f: 90 },
    props: [{ box: { at: 'neck', x: [-22, 4], top: 'at', bench: true, z: 20 } }] },
  romanian_deadlift: { grip: 'pro' },
  kettlebell_swing: { grip: 'pro', props: ['kb'], both: { az: [11, 2], bz: [11, 2] } },
  /* ---------- Oberkörper (Ergänzung) ---------- */
  wand_liegestuetz: { hold: 'hands', pin: 'toe', both: { hn: 0 }, props: [{ wall: { at: 'hand', dx: 3.5 } }] },
  floor_press: { grip: 'pro' },
  seitheben: { grip: 'neu' },
  kb_high_pull: { grip: 'pro', props: ['kb'], kbDown: true, view2: 'front', both: { az: [16, 2], bz: [16, 2] } },
  trizeps_ueberkopf: { grip: 'neu', props: ['db1'], view2: 'front', a: { a: [350, 192], az: [11, 2], bz: [11, 2] }, b: { a: [362, 362], az: [11, 2], bz: [11, 2] } },
  holzhacker: { grip: 'neu', props: ['kb'], both: { az: [11, 2], bz: [11, 2] } },
  kniestrecken_sitzend: { pin: 'fankle', props: [{ box: { at: 'hip', x: [-16, 14], top: 'at', bench: true, z: 18 } }] },
  kb_sumo_squat: { grip: 'pro', props: ['kb'], kbDown: true, both: { a: [172, 176], b: [188, 184], az: [10, 12], bz: [7, 5] } },
  reverse_fly: { grip: 'neu', view2: 'front', b: { a: [188, 192], az: [27, 47], bz: [27, 47] } },
  band_pull_apart: { grip: 'pro', view: 'side', view2: 'front', a: { a: [90, 90], b: [90, 90], az: [11, 9], bz: [11, 9] }, b: { a: [92, 92], b: [92, 92], az: [28, 49], bz: [28, 49] } },
  wadenheben: { pin: 'toe', b: { f: 148, g: 148 } },
  wadenheben_einbeinig: { pin: 'toe', b: { f: 148 } },
  wadenheben_gebeugt: { pin: 'toe', b: { f: 148, g: 148 } },
  dead_hang: { grip: 'pro', lift: 14, both: { l: [172, 215], r: [176, 222] } },
  tibialis_raise: { pin: 'ankle', props: [{ wall: { at: 'back' } }], b: { f: 58, g: 58 } },
  st_quad: { mid: { r: [183, 258], b: [200, 215] }, b: { grab: [null, 'ankle'] } },
  st_waden: { props: [{ wall: { at: 'handB', dx: 3 } }] },
  m_chair_ext: { props: [{ box: { at: 'hip', x: [-16, 14], top: 'at', bench: true, z: 18 } }] },
  m_knee_to_wall: { props: [{ wall: { at: 'hand', dx: 3 } }] },
  m_calf_dynamic: { props: [{ wall: { at: 'hand', dx: 3 } }] },
  m_wall_rotation: { props: [{ wall: { at: 'hand', dx: 3 } }] },
  copenhagen_plank: { pin: 'fankle', hold: 'hands', props: [{ box: { at: 'ffoot', x: [-12, 12], top: 'at', bench: true, z: 14 } }],
    a: { full: true, t: -84, a: [180, 92], b: [0, 0], l: [122, 122], r: [106, 106], hn: 0 },
    b: { full: true, t: -75, a: [180, 92], b: [0, 0], l: [112, 112], r: [97, 97], hn: 0 } },
  kb_deadlift: { grip: 'pro', props: ['kb'], kbDown: true, both: { az: [11, 2], bz: [11, 2] } }
};

/* ---------- Bodenübungen: Grundhaltungen mit echten Bodenkontakten (Hände/Knie/Füße per IK auf der Matte) ---------- */
Object.assign(App.Anim3D, (function () {
  const fl = function () { return Object.assign.apply(null, [{ full: true }].concat([].slice.call(arguments))); };
  /* Vierfüßlerstand: Hände unter den Schultern, Knie unter der Hüfte, Fußrücken liegt auf */
  const TISCH = { t: 82, l: [180, 267], r: [180, 267], f: 258, g: 258, h: [0, 0, 1], hb: [0, 0, 1], hd: 86, az: [10, 9.5], bz: [10, 9.5], touch: ['hands', 'knees', 'feet'] };
  /* Liegestütz oben / unten (Hände schulterbreit, auf den Zehen) */
  const PU_UP = { t: 70, l: [250, 257], f: 152, h: [0, 0, 1], hd: 74, az: [16, 18], touch: ['hands', 'feet'] };
  const PU_DN = { t: 86, l: [264, 265], f: 172, h: [-14, 0, 1], hd: 88, az: [20, 18], touch: ['hands', 'feet'] };
  /* Bauchlage: Becken, Oberschenkel, Fußrücken liegen auf, Stirn knapp über der Matte */
  const PRONE = { t: 90, l: [265, 268], r: [265, 268], f: 262, g: 262, hd: 84, touch: ['hip', 'knees', 'feet'] };
  return {
    liegestuetz: { pin: 'hand', view2: 'front', a: fl(PU_UP), b: fl(PU_DN) },
    negativ_liegestuetz: { pin: 'hand', view2: 'front', a: fl(PU_UP), b: fl(PU_DN) },
    enge_liegestuetz: { pin: 'hand', view2: 'front', a: fl(PU_UP, { az: [8, 5] }), b: fl(PU_DN, { az: [9, 5], h: [-17, 0, 1] }) },
    bird_dog: { pin: 'knee', view2: 'top', a: fl(TISCH), b: fl(TISCH, { a: [90, 90], h: null, r: [272, 272], g: 352, touch: ['knees', 'hands'] }) },
    /* Katze/Kuh: Becken bleibt über den Knien, Schultern über den Händen – nur die Wirbelsäule rundet bzw. senkt sich */
    st_catcow: { pin: 'knee', a: fl(TISCH, { t: 66, c: 32, hd: 132 }), b: fl(TISCH, { t: 100, c: -30, hd: 22 }) },
    bird_dog_row: { pin: 'knee', grip: 'neu', props: ['kb'], kbDown: true,
      a: fl(TISCH, { h: [3, 9, 1], r: [272, 272], g: 352, touch: ['knees', 'hands'] }), b: fl(TISCH, { h: null, a: [250, 160], az: [12, 10], r: [272, 272], g: 352, touch: ['knees', 'hands'] }) },
    hip_extension: { pin: 'knee', a: fl(TISCH), b: fl(TISCH, { r: [284, 284], g: 4, touch: ['knees', 'hands'] }) },
    st_child: { pin: 'knee', a: fl(TISCH), b: fl(TISCH, { t: 92, c: 12, l: [125, 270], r: [125, 270], h: [46, 0, 1], hb: [46, 0, 1], hd: 125, az: [9, 8], bz: [9, 8], touch: ['head', 'knees'] }) },
    m_adductor_rock: { pin: 'knee', a: fl(TISCH, { lz: [16, 16], rz: [16, 16] }), b: fl(TISCH, { t: 100, c: 6, l: [130, 270], r: [130, 270], lz: [16, 16], rz: [16, 16], h: [43, 0, 1], hb: [43, 0, 1], hd: 112 }) },
    m_frog: { pin: 'knee', grip: 'flat', a: fl(TISCH, { t: 98, h: null, hb: null, a: [180, 90], lz: [24, 22], rz: [24, 22], touch: ['knees', 'forearms'] }),
      b: fl(TISCH, { t: 95, h: null, hb: null, a: [178, 90], l: [160, 270], r: [160, 270], lz: [24, 22], rz: [24, 22], touch: ['knees', 'forearms'] }) },
    st_thread: { pin: 'knee', a: fl(TISCH), b: fl(TISCH, { t: 98, c: 8, hd: 122, h: [2, 0, 1], az: [-6, -34], ty: 28, hy: 30, touch: ['knees', 'hands'] }) },
    m_tspine_rot: { pin: 'knee', a: fl(TISCH, { h: null, a: [196, 40], az: [6, 8], ty: 12 }), b: fl(TISCH, { h: null, a: [0, 150], az: [12, 6], ty: -62, hy: -40, hd: 60 }) },
    knie_liegestuetz: { pin: 'knee', view2: 'front', a: fl(PU_UP, { t: 72, l: [228, 270], f: 262, touch: ['hands', 'knees'] }), b: fl(PU_DN, { t: 86, l: [250, 270], f: 262, touch: ['hands', 'knees'] }) },
    shoulder_taps: { pin: 'toe', view2: 'front', a: fl(PU_UP, { hb: [0, 0, 1], bz: [16, 18] }), b: fl(PU_UP, { h: null, a: [168, 318], az: [10, -6], hb: [0, 0, 1], bz: [16, 18], ty: 8, touch: ['feet'] }) },
    plank_walkout: { pin: 'toe', a: fl(PU_UP), b: fl(PU_UP, { t: 80, l: [258, 262], f: 162, h: [30, 0, 1] }) },
    scapular_pushup: { pin: 'hand', view2: 'front', a: fl(PU_UP, { t: 72, c: -8 }), b: fl(PU_UP, { t: 68, c: 10, hd: 80 }) },
    push_up_plus: { pin: 'hand', view2: 'front', a: fl(PU_DN), b: fl(PU_UP, { t: 68, c: 10, hd: 80 }) },
    liegestuetz_rotation: { pin: 'toe', a: fl(PU_DN), b: fl(PU_UP, { t: 74, ty: -80, hy: -60, b: [0, 0], bz: [10, 10], touch: ['hands'] }) },
    mountain_climber: { pin: 'hand', a: fl(PU_UP, { t: 79, l: [112, 242], f: 160, r: [238, 252], g: 150, touch: ['hands'] }), b: fl(PU_UP, { t: 79, l: [238, 252], f: 150, r: [112, 242], g: 160, touch: ['hands'] }) },
    /* Bärengang: Hände und Zehen am Boden, Knie schweben knapp darüber, gegengleiche Schritte */
    bear_crawl: { pin: 'hip', grip: 'flat',
      a: fl(TISCH, { t: 88, h: [10, 0, 1], hb: [-6, 0, 1], l: [196, 271], r: [172, 271], f: 180, g: 172, touch: ['hands', 'feet'] }),
      b: fl(TISCH, { t: 88, h: [-6, 0, 1], hb: [10, 0, 1], l: [172, 271], r: [196, 271], f: 172, g: 180, touch: ['hands', 'feet'] }) },
    y_raise: { pin: 'hip', view2: 'top', grip: 'neu', a: fl(PRONE, { a: [100, 100], az: [18, 26], bz: [18, 26] }), b: fl(PRONE, { a: [82, 82], az: [18, 26], bz: [18, 26], hd: 80 }) },
    trizepsheben: { pin: 'hip', grip: 'sup', a: fl(PRONE, { a: [266, 266], az: [12, 11] }), b: fl(PRONE, { a: [294, 294], az: [12, 11], hd: 80 }) },
    /* Seitstütz (Frontansicht, unten = nahe Seite): Unterarm auf der Matte, Füße gestapelt; a = Hüfte abgesenkt, b = Körper in einer Linie */
    side_plank: { pin: 'ankle', view: 'front', view2: 'top', grip: 'neu',
      a: { full: true, t: -70, l: [98, 98], r: [98, 98], f: 98, g: 98, a: [180, 90], az: [9, 28], b: [0, 0], bz: [6, 6], hd: -70 },
      b: { full: true, t: -78, l: [102, 102], r: [102, 102], f: 102, g: 102, a: [180, 90], az: [9, 28], b: [0, 0], bz: [6, 6], hd: -78 } },
    side_plank_reach: { pin: 'ankle', view: 'front', view2: 'top', grip: 'neu',
      a: { full: true, t: -78, l: [102, 102], r: [102, 102], f: 102, g: 102, a: [180, 90], az: [9, 28], b: [0, 0], bz: [6, 6], hd: -78 },
      b: { full: true, t: -77, l: [102, 102], r: [102, 102], f: 102, g: 102, a: [180, 90], az: [9, 28], b: [196, 206], bz: [-2, -10], hd: -100 } },
    rueckenstrecker: { pin: 'hip', view2: 'top', a: fl(PRONE, { a: [100, 280], az: [24, 9], bz: [24, 9] }), b: fl(PRONE, { t: 70, a: [80, 262], az: [24, 9], bz: [24, 9], hd: 74 }) },
    /* Dehnungen */
    st_trizeps: { view2: 'front',
      a: { full: true, a: [180, 180], az: [10, 11] },
      b: { full: true, a: [354, 212], az: [10, 3], b: [65, 305], bz: [4, -8], hd: 8 } },
    st_rotation: { pin: 'hip', view2: 'top',
      a: { full: true, t: 270, hd: 272, l: [45, 165], f: 90, a: [240, 240], az: [28, 49], touch: ['hip', 'feet'] },
      b: { full: true, t: 270, hd: 272, l: [70, 115], f: 90, a: [240, 240], az: [28, 49], lz: [34, 18], rz: [-22, -8], hy: -30, touch: ['hip', 'feet'] } },
    st_brustoeffner: { view2: 'front',
      a: { full: true, a: [180, 180], az: [10, 11] },
      mid: { full: true, t: -3, a: [222, 226], az: [22, 36], hd: -10 },
      b: { full: true, t: -6, a: [258, 262], az: [27, 47], hd: -20 } },
    m_open_book: { pin: 'hip', view: 'front', view2: 'top',
      a: { full: true, t: -90, hd: -90, l: [90, 90], f: 90, lz: [36, 36], rz: [-25, -25], a: [270, 270], az: [29, 50], b: [270, 270], bz: [-12, -33] },
      mid: { full: true, t: -90, hd: -90, l: [90, 90], f: 90, lz: [36, 36], rz: [-25, -25], a: [270, 270], az: [29, 50], b: [0, 0], bz: [9, 9], ty: -60, hy: -60 },
      b: { full: true, t: -90, hd: -90, l: [90, 90], f: 90, lz: [36, 36], rz: [-25, -25], a: [270, 270], az: [29, 50], b: [250, 250], bz: [26, 44], ty: -30, hy: -20 } },
    superman: { pin: 'hip', a: fl(PRONE, { a: [100, 100], az: [10, 9] }), b: fl(PRONE, { t: 84, a: [80, 80], az: [10, 9], hd: 86, l: [278, 278], f: 276, g: 276 }) }
  };
})());
/* Gummiband-Varianten nutzen die 3D-Daten ihrer Basisübung */
[['band_glute_bridge', 'glute_bridge'], ['band_hip_thrust', 'hip_thrust'], ['band_squat', 'kniebeuge'], ['band_wall_sit', 'wall_sit'], ['band_leg_abduction', 'seitliches_beinheben'], ['band_donkey_kick', 'hip_extension'], ['band_lateral_walk', 'seitlicher_ausfallschritt'], ['band_curtsy_lunge', 'curtsy_lunge'], ['band_pushup', 'liegestuetz'], ['band_lateral_raise', 'seitheben'], ['band_reverse_fly', 'reverse_fly']].forEach(function (p) { if (App.Anim3D[p[1]]) App.Anim3D[p[0]] = App.Anim3D[p[1]]; });
