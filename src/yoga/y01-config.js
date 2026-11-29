/* ==========================================================================
   y01-config.js  –  Yoga: Konfiguration (überschreibt/ergänzt App.Config aus 00-config.js)
   Eigener lokaler Speicher und eigene Sync-Datei (progress/yoga-<profil>.json auf dem Branch "progress").
   Token und Profil sind mit der Training-App geteilt (gleicher Browser-Ursprung).
   ========================================================================== */
App.Config.storageKey = 'yoga-state-v1';
App.Config.github = Object.assign({}, App.Config.github, { path: 'progress/yoga.json' });
/* iPad/iPhone: 'ambient' (Standard, "Musik nebenbei") = Stimme und Gong mischen sich über laufende Musik
   (Spotify, Apple Music) wie in der Kraft-App; dann gilt aber der Stummmodus.
   'playback' (Musik nebenbei aus) = auch bei Stummmodus hörbar, unterbricht aber andere Audio-Apps. */
/* Musik in der App (ambient/tracks/off) braucht 'playback'; nur 'extern' = Musik einer anderen App nutzt 'ambient' (y46). */
App.Config.audioSession = (function () {
  try {
    const m = localStorage.getItem('yoga-bgm') || (localStorage.getItem('yoga-music') === '0' ? 'off' : 'extern');
    return m === 'extern' ? 'ambient' : 'playback';
  } catch (e) { return 'ambient'; }
})();
App.Config.yoga = {
  /* Dauer eines Atemzugs in Sekunden (ein + aus) – Tempo der Anleitung */
  breath: { min: 4, max: 9, def: 6 },
  /* Dauer der Übergänge zwischen zwei Haltungen (s) */
  moveSeconds: 4,
  /* Länge der Einheit: Faktor auf die Atemzüge je Haltung */
  lengths: [{ id: 'short', label: 'Kurz', factor: 0.75 }, { id: 'normal', label: 'Standard', factor: 1 }, { id: 'long', label: 'Lang', factor: 1.3 }],
  /* Geometrie der Gliederpuppe (SVG-Einheiten). torso = unterer + oberer Rücken */
  body: { torsoLow: 16, torsoUp: 20, neck: 13, upperArm: 21, foreArm: 22, thigh: 31, shin: 29, foot: 11, head: 10 },
  stage: { w: 300, h: 190, floorY: 160 }
};
