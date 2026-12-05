/* ==========================================================================
   00-config.js  –  Globaler Namespace + Konfiguration
   Alle weiteren Module hängen sich an das Objekt `App`.
   ========================================================================== */
const App = {};

App.Config = {
  version: 1,
  storageKey: 'training-state-v1',
  tokenKey: 'training-gh-token',
  profileKey: 'training-profile',   // gewähltes Profil (pro Gerät); leer = Standardprofil (bisherige Daten)
  /* GitHub-Sync: Fortschritt liegt als JSON auf eigenem Branch "progress" */
  github: { owner: 'aloisdanninger', repo: 'Training', branch: 'progress', path: 'progress/training.json' },
  /* Sekunden Vorbereitung zwischen zwei Übungen */
  prepareSeconds: 10,
  /* Übungen, die Befestigung brauchen (Band/TRX), nicht vorschlagen. Auf false setzen, wenn ein Ankerpunkt vorhanden ist. */
  excludeAnchored: true,
  /* Generator: vorhandenes Material (Standard) und Gewichtsauswahl am Trainingsende (kg) */
  gear: { KH: true, KB: true, Band: true, Stange: false, Stuhl: true },
  gearLabel: { KH: 'Kurzhanteln', KB: 'Kettlebell', Band: 'Gummiband', Stange: 'Klimmzugstange', Stuhl: 'Hocker / Bank / Stuhl' },
  kg: { KH: [1, 2, 3, 4, 5], KB: [6, 8, 10, 12, 16] },
  bandPts: [1, 2, 3, 4, 5],                    // Gummibänder (kurze Loops) – Stärke in Punkten
  /* Kieser-Dauer: Standard und Reglerbereich (Sekunden) */
  kieser: { min: 60, max: 120, step: 5, def: 120 },
  /* Klassisch: Sätze und Sekunden pro Satz wählbar, Pause zwischen den Sätzen */
  classic: { sets: { min: 1, max: 6, step: 1, def: 3 }, seconds: { min: 15, max: 90, step: 5, def: 30 }, rest: 10 },
  /* Zirkel: Runden und Sekunden pro Übung wählbar; Wechsel zwischen Übungen, Pause zwischen Runden */
  circuit: { rounds: { min: 1, max: 6, step: 1, def: 3 }, seconds: { min: 10, max: 60, step: 5, def: 30 }, transition: 10, roundRest: 30 },
  /* HIIT: Runden, Belastung und Pause (s) wählbar; längere Pause zwischen den Runden. Läuft immer vor dem Krafttraining. */
  hiit: { rounds: { min: 1, max: 4, step: 1, def: 2 }, work: { min: 20, max: 45, step: 5, def: 30 }, rest: { min: 10, max: 30, step: 5, def: 15 }, roundRest: 60 },
  /* Referenztraining: feste Übungen (App.Data.REFERENCE), fester Stil, fällig alle intervalDays Tage */
  reference: { style: 'kieser', seconds: 90, intervalDays: 30 },
  /* Schwierigkeitsbewertung: zu leicht = +levelStep s, zu schwer = -levelStep s (je Übung, kumulativ, begrenzt) */
  levelStep: 5, levelMax: 60, minSeconds: 10,
  /* Geometrie der Strichfigur (SVG-Einheiten) */
  /* Yoga-Gliederpuppe (3D-Stil): Geometrie der Puppe und Bühne; die Yoga-App überschreibt das in y01-config.js */
  yoga: { body: { torsoLow: 16, torsoUp: 20, neck: 13, upperArm: 21, foreArm: 22, thigh: 31, shin: 29, foot: 11, head: 10 }, stage: { w: 300, h: 190, floorY: 160 } },
  body: { torso: 40, neck: 13, upperArm: 22, foreArm: 20, thigh: 27, shin: 26 },
  stage: { w: 240, h: 200, floorY: 172 }
};
