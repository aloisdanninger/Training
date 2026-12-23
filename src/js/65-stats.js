/* ==========================================================================
   65-stats.js  –  Auswertung der Trainingshistorie (reine Funktionen, ohne DOM)
   App.Stats : Art einer Einheit, durchgeführte Übungen, Zähler je Übung,
               Kennzahlen, Kalender-Tage und Wochenminuten.
   Eingang : Sessions aus App.Store.history() (je Profil getrennt)
   ========================================================================== */
App.Stats = (function () {
  /** Trainingsarten in fester Reihenfolge (= feste Farbreihenfolge in der Anzeige). */
  const KINDS = [
    { id: 'kraft', label: 'Kraft', icon: '💪' },
    { id: 'hiit', label: 'HIIT', icon: '🔥' },
    { id: 'stretch', label: 'Dehnen', icon: '🧘' },
    { id: 'foam', label: 'Faszien', icon: '🧽' },
    { id: 'ref', label: 'Referenz', icon: '📋' },
    { id: 'yoga', label: 'Yoga', icon: '🪷' },
    { id: 'warmup', label: 'Warm-up', icon: '🤸' }
  ];
  const kindById = id => KINDS.filter(k => k.id === id)[0] || KINDS[0];

  function kindOf(s) {
    if (s.programType === 'reference') return 'ref';
    if (s.kind === 'stretch' || s.kind === 'foam' || s.kind === 'yoga' || s.kind === 'warmup') return s.kind;
    const a = s.areaIds || [];
    return a.length && a.every(x => x === 'hiit') ? 'hiit' : 'kraft';
  }
  /** Vollständig durchgeführte Übungen einer Einheit.
      Neu: s.done. Ältere Einheiten: Referenz = gemessene Übungen, sonst bei abgeschlossenem Training das ganze Programm. */
  function doneIds(s) {
    if (Array.isArray(s.done)) return s.done;
    if (s.ref && s.ref.secs) return Object.keys(s.ref.secs);
    return s.completed ? (s.exerciseIds || []) : [];
  }
  function counts(sessions) {
    const c = {};
    sessions.forEach(s => doneIds(s).forEach(id => { c[id] = (c[id] || 0) + 1; }));
    return c;
  }
  const pad = n => ('0' + n).slice(-2);
  /** Lokaler Tag als 'JJJJ-MM-TT'. */
  const dayKey = d => { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  /** Montag 0:00 der Woche (lokal). */
  function weekStart(d) { d = new Date(d); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; }
  const mins = s => (s.durationSec || s.secs || 0) / 60;   // Yoga-Einheiten speichern die Dauer als secs

  /** Yoga-Einheiten aus dem lokalen Speicher der Yoga-App (gleicher Browser-Ursprung, gleiches Profil).
      Sie sind nur vorhanden, wenn die Yoga-App auf diesem Gerät benutzt bzw. synchronisiert wurde. */
  function yogaSessions() {
    try {
      const slug = App.Profile.slug(), sfx = slug ? '-p-' + slug : '', s = JSON.parse(localStorage.getItem('yoga-state-v1' + sfx));
      const own = s && Array.isArray(s.sessions) ? s.sessions.filter(x => x && x.kind === 'yoga' && x.date) : [];
      const cloud = JSON.parse(localStorage.getItem('yoga-remote-v1' + sfx) || '[]'), seen = {};   // aus der Cloud geholt (Training-Sync)
      own.forEach(x => { seen[x.date] = true; });
      return own.concat(cloud.filter(x => !seen[x.date]));
    } catch (e) { return []; }
  }
  /** Training und Yoga zusammen, nach Datum sortiert. */
  const combined = training => (training || []).concat(yogaSessions()).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

  /** Sessions je Tag: { 'JJJJ-MM-TT': [session, ...] } */
  function byDay(sessions) {
    const m = {};
    sessions.forEach(s => { const k = dayKey(s.date); (m[k] = m[k] || []).push(s); });
    return m;
  }
  /** Minuten je Woche und Art für die letzten n Wochen (älteste zuerst). */
  function weekly(sessions, n, now) {
    const w0 = weekStart(now || Date.now()), out = [];
    for (let i = n - 1; i >= 0; i--) { const st = new Date(w0); st.setDate(st.getDate() - 7 * i); out.push({ start: st, min: {}, total: 0, count: 0 }); }
    sessions.forEach(function (s) {
      const ws = weekStart(s.date).getTime(), w = out.filter(x => x.start.getTime() === ws)[0];
      if (!w) return;
      const k = kindOf(s); w.min[k] = (w.min[k] || 0) + mins(s); w.total += mins(s); if (!s.after) w.count++;
    });
    return out;
  }
  /** Wochen in Folge mit mindestens einer Einheit (die laufende Woche zählt mit, bricht die Serie aber noch nicht). */
  function streakWeeks(sessions, now) {
    const set = {}; sessions.forEach(s => { set[weekStart(s.date).getTime()] = 1; });
    const w = weekStart(now || Date.now()); let n = 0;
    if (!set[w.getTime()]) w.setDate(w.getDate() - 7);
    while (set[w.getTime()]) { n++; w.setDate(w.getDate() - 7); }
    return n;
  }
  function summary(sessions, now) {
    now = now || Date.now();
    const since = d => sessions.filter(s => !s.after && new Date(s.date).getTime() > now - d * 864e5);   // Dehnen nach dem Training zählt nicht als eigene Einheit
    const s30 = since(30), s30all = sessions.filter(s => new Date(s.date).getTime() > now - 30 * 864e5), wk = weekly(sessions, 8, now);
    const perKind = {};
    KINDS.forEach(k => { perKind[k.id] = { count: 0, min: 0 }; });
    sessions.forEach(s => { const p = perKind[kindOf(s)]; if (!s.after) p.count++; p.min += mins(s); });
    return {
      total: sessions.filter(s => !s.after).length, last7: since(7).length, last30: s30.length,
      minTotal: Math.round(sessions.reduce((a, s) => a + mins(s), 0)), min30: Math.round(s30all.reduce((a, s) => a + mins(s), 0)),
      days30: Object.keys(byDay(s30all)).length, streak: streakWeeks(sessions, now),
      avgWeek: Math.round(wk.reduce((a, w) => a + w.count, 0) / 8 * 10) / 10, perKind: perKind
    };
  }
  return { KINDS: KINDS, kindById: kindById, kindOf: kindOf, doneIds: doneIds, counts: counts, dayKey: dayKey, weekStart: weekStart,
    yogaSessions: yogaSessions, combined: combined, byDay: byDay, weekly: weekly, streakWeeks: streakWeeks, summary: summary };
})();
