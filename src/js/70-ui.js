/* ==========================================================================
   70-ui.js  –  UI: Startbildschirm, Trainingsbildschirm, Ende, Katalog
   Verbindet Daten (App.Data), Logik (App.Programs), Timer, Animation, Audio, Speicher.
   Enthält keine Trainingsregeln – nur Darstellung und Ereignisbehandlung.
   ========================================================================== */
App.UI = (function () {
  const $ = id => document.getElementById(id);
  const D = App.Data, S = App.Store, CIRC = 2 * Math.PI * 150;
  const STRENGTH_MODES = D.MODES.filter(m => m.kind === 'strength');
  const PTYPES = [{ id: 'random', label: '🎲 Zufällig' }, { id: 'reference', label: '📋 Referenztraining' }];
  const CFG = App.Config;
  /* Regler je Stil: [Einstellungs-Schlüssel, Beschriftung, Einheit, {min,max,step,def}] */
  const STYLE_OPTS = {
    kieser: [['kieserSeconds', 'Dauer pro Übung', 'Sekunden', CFG.kieser]],
    classic: [['classicSets', 'Anzahl Sätze', 'Sätze', CFG.classic.sets], ['classicSeconds', 'Dauer pro Satz', 'Sekunden', CFG.classic.seconds]],
    circuit: [['circuitRounds', 'Anzahl Runden', 'Runden', CFG.circuit.rounds], ['circuitSeconds', 'Dauer pro Übung', 'Sekunden', CFG.circuit.seconds]]
  };
  const HIIT_OPTS = [['hiitRounds', 'HIIT-Runden', 'Runden', CFG.hiit.rounds], ['hiitWork', 'Belastung', 'Sekunden', CFG.hiit.work], ['hiitRest', 'Pause', 'Sekunden', CFG.hiit.rest]];
  /* Rahmenbedingungen für den Zufallsgenerator: [Einstellung, Beschriftung] */
  const FILTERS = [['noJump', '🚫 Ohne Springen'], ['kneeFriendly', '🦵 Knieschonend'], ['wristFriendly', '✋ Handgelenke schonen']];
  const gearOf = st => Object.assign({}, CFG.gear, st.gear);
  const filterOf = st => ({ noJump: !!st.noJump, kneeFriendly: !!st.kneeFriendly, wristFriendly: !!st.wristFriendly, gear: gearOf(st) });
  const WTYPES = [['KH', 'Kurzhantel'], ['KB', 'Kettlebell']];
  const wtName = (ex, t) => App.Programs.unitOf(ex) === 'kg' && t ? ' (' + WTYPES.filter(x => x[0] === t)[0][1] + ')' : '';
  const defType = ex => S.weightType(ex.id) || (/kettlebell/i.test((ex.equipment || []).join(' ')) ? 'KB' : 'KH');
  const kgTxt = ex => { const k = S.weight(ex.id); return k ? 'zuletzt ' + k + ' ' + App.Programs.unitOf(ex) + wtName(ex, S.weightType(ex.id)) : ex.weight ? 'Gewicht ' + ex.weight : ''; };
  const PINGS = [60, 30, 10, 3, 2, 1];            // verbleibende Sekunden mit einfachem Ping
  let player, timer = null, session = null, wakeLock = null, shownEx = null, pending = null;

  const fmt = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
  /* Startseite in Reitern (Tab-Leiste unten); zuletzt gewählter Reiter wird gemerkt */
  const TABS = { kraft: 'Krafttraining', dehnen: 'Dehnen', faszien: 'Faszienrolle', verlauf: 'Verlauf & Statistik', profil: 'Profil & Einstellungen' }, TAB_KEY = 'training-tab';
  function curTab() { try { const t = localStorage.getItem(TAB_KEY); return TABS[t] ? t : 'kraft'; } catch (e) { return 'kraft'; } }
  function setTab(t) {
    if (!TABS[t]) t = 'kraft';
    try { localStorage.setItem(TAB_KEY, t); } catch (e) { /* ignorieren */ }
    Object.keys(TABS).forEach(k => { $('tab-' + k).hidden = k !== t; });
    document.querySelectorAll('#tabbar button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    $('homeTitle').textContent = TABS[t]; window.scrollTo(0, 0);
    if (t === 'verlauf') renderStats();
  }
  /* ---------------- Verlauf & Statistik (Reiter „Verlauf“) ---------------- */
  let calMonth = null, calSel = null, weekSel = -1;
  const MONTHS = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const kindColor = k => 'var(--c-' + k + ')';
  const hm = d => { d = new Date(d); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };
  const dm = d => { d = new Date(d); return d.getDate() + '.' + (d.getMonth() + 1) + '.'; };
  function renderStats() {
    const ST = App.Stats, H = ST.combined(S.history()), sm = ST.summary(H), days = ST.byDay(H);
    // Kennzahlen
    $('kpis').innerHTML = [[sm.total, 'Einheiten gesamt'], [sm.last7, 'letzte 7 Tage'], [sm.last30, 'letzte 30 Tage'],
      [sm.min30, 'Minuten (30 Tage)'], [sm.streak, sm.streak === 1 ? 'Woche in Folge' : 'Wochen in Folge'], [String(sm.avgWeek).replace('.', ','), 'Ø Einheiten/Woche (8 Wo.)']]
      .map(k => '<div class="kpi"><b>' + k[0] + '</b><span>' + k[1] + '</span></div>').join('');
    // Kalender
    if (!calMonth) { calMonth = new Date(); calMonth.setDate(1); calMonth.setHours(0, 0, 0, 0); }
    $('calTitle').textContent = MONTHS[calMonth.getMonth()] + ' ' + calMonth.getFullYear();
    const cal = $('cal'), today = ST.dayKey(Date.now()); cal.textContent = '';
    ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach(d => { const e = document.createElement('div'); e.className = 'dow'; e.textContent = d; cal.appendChild(e); });
    const first = (calMonth.getDay() + 6) % 7, nDays = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 0).getDate();
    for (let i = 0; i < first; i++) { const b = document.createElement('button'); b.disabled = true; cal.appendChild(b); }
    for (let d = 1; d <= nDays; d++) {
      const key = ST.dayKey(new Date(calMonth.getFullYear(), calMonth.getMonth(), d)), list = days[key] || [], b = document.createElement('button');
      b.className = (key === today ? 'today ' : '') + (key === calSel ? 'sel' : '');
      b.innerHTML = '<span>' + d + '</span><span class="dots">' + list.map(s => '<i class="dot" style="background:' + kindColor(ST.kindOf(s)) + '"></i>').join('') + '</span>';
      b.setAttribute('aria-label', d + '. ' + MONTHS[calMonth.getMonth()] + ': ' + (list.length ? list.length + ' Einheit(en)' : 'kein Training'));
      b.onclick = () => { calSel = key; renderStats(); };
      cal.appendChild(b);
    }
    $('legend').innerHTML = ST.KINDS.map(k => '<span><i style="background:' + kindColor(k.id) + '"></i>' + k.label + '</span>').join('');
    // Details zum gewählten Tag
    const sel = calSel ? days[calSel] || [] : null, cd = $('calDay');
    if (!sel) cd.innerHTML = '<p class="muted small">Tag antippen, um die Trainings anzuzeigen.</p>';
    else if (!sel.length) cd.innerHTML = '<p class="muted small">' + fmtDate(calSel) + ': kein Training.</p>';
    else cd.innerHTML = '<b>' + fmtDate(sel[0].date) + '</b><ul>' + sel.map(function (s) {
      const k = ST.kindById(ST.kindOf(s)), done = ST.doneIds(s), yoga = k.id === 'yoga';
      return '<li><i class="dot" style="display:inline-block;background:' + kindColor(k.id) + '"></i> <b>' + hm(s.date) + ' · ' + k.icon + ' ' + k.label + '</b> · ' +
        Math.round((s.durationSec || s.secs || 0) / 60) + ' Min. · ' + (yoga ? esc(s.name || 'Yoga') : done.length + '/' + (s.exerciseIds || []).length + ' Übungen') + (s.completed ? '' : ' (abgebrochen)') +
        (yoga ? '' : '<small>' + esc(done.map(id => D.byId[id] ? D.byId[id].name : id).join(', ')) + '</small>') + '</li>';
    }).join('') + '</ul>';
    // Minuten pro Woche (gestapelt nach Art)
    const wk = ST.weekly(H, 12), max = Math.max(30, ...wk.map(w => w.total)), wc = $('weekChart'); wc.textContent = '';
    wk.forEach(function (w, i) {
      const col = document.createElement('div'); col.className = 'wcol' + (i === weekSel ? ' sel' : '');
      ST.KINDS.slice().reverse().forEach(k => { if (w.min[k.id]) col.insertAdjacentHTML('beforeend', '<span class="seg" style="height:' + (w.min[k.id] / max * 100) + '%;background:' + kindColor(k.id) + '"></span>'); });
      const tip = 'Woche ab ' + dm(w.start) + ': ' + Math.round(w.total) + ' Min., ' + w.count + ' Einheit(en)' +
        (w.total ? ' – ' + ST.KINDS.filter(k => w.min[k.id]).map(k => k.label + ' ' + Math.round(w.min[k.id])).join(', ') : '');
      col.title = tip;
      if (i % 3 === 2 || i === wk.length - 1) col.insertAdjacentHTML('beforeend', '<span class="wl">' + dm(w.start) + '</span>');
      col.onclick = () => { weekSel = i; renderStats(); };
      wc.appendChild(col);
      if (i === weekSel) $('weekInfo').textContent = tip;
    });
    if (weekSel < 0) $('weekInfo').textContent = 'Letzte 12 Wochen · Balken antippen für Details';
    wc.setAttribute('aria-label', 'Trainingsminuten der letzten 12 Wochen: ' + wk.map(w => dm(w.start) + ' ' + Math.round(w.total)).join(', '));
    // Nach Trainingsart
    $('kindTable').innerHTML = '<tr><th>Art</th><th>Einheiten</th><th>Minuten</th></tr>' + ST.KINDS.map(k => '<tr><td><i class="dot" style="display:inline-block;background:' + kindColor(k.id) +
      '"></i> ' + k.icon + ' ' + k.label + '</td><td>' + sm.perKind[k.id].count + '</td><td>' + Math.round(sm.perKind[k.id].min) + '</td></tr>').join('') +
      '<tr><td><b>Gesamt</b></td><td><b>' + sm.total + '</b></td><td><b>' + sm.minTotal + '</b></td></tr>';
    // Häufigste Übungen
    const cnt = ST.counts(H), top = Object.keys(cnt).filter(id => D.byId[id]).sort((a, b) => cnt[b] - cnt[a]).slice(0, 10), tmax = top.length ? cnt[top[0]] : 1;
    $('topEx').innerHTML = top.length ? top.map(id => '<li><span>' + esc(D.byId[id].name) + '</span><b>' + cnt[id] + '×</b><span class="bar" style="width:' + (cnt[id] / tmax * 100) + '%"></span></li>').join('')
      : '<li class="muted">Noch keine Übungen durchgeführt.</li>';
  }

  function show(id) { ['home', 'preview', 'train', 'done', 'gallery'].forEach(n => { $(n).hidden = n !== id; }); window.scrollTo(0, 0); }
  function btn(label, cls, pressed, onClick, html) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls;
    if (html) b.innerHTML = html; else b.textContent = label;
    if (pressed != null) b.setAttribute('aria-pressed', pressed);
    b.onclick = onClick; return b;
  }

  /* ---------------- Startbildschirm ---------------- */
  let stretchSel = [];   // gewählte Dehnprogramme (nur für diese Sitzung)
  const isRef = () => S.settings().programType === 'reference';
  function currentMode() { return isRef() ? D.modeById('reference') : D.modeById(S.settings().style, S.settings()); }
  const hiitMode = () => D.modeById('hiit', S.settings());
  const blocksOf = (program, mode) => App.Programs.buildBlocks(program, mode, S.offsets(), hiitMode(), S.sideOverrides());
  const workLen = b => (b.duration - (b.pause ? b.pause.len : 0)) / (b.sides || 1);   // Übungszeit je Seite (ohne Wechselpause) – vergleichbar mit früheren Referenzwerten
  const fmtDate = d => new Date(d).toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' });

  /* ---------------- Referenztraining ---------------- */
  const refSessions = () => S.history().filter(s => s.programType === 'reference' && s.ref);
  function refDue() {
    const r = refSessions(), last = r[r.length - 1];
    const next = last ? new Date(last.date).getTime() + CFG.reference.intervalDays * 864e5 : 0;
    return { last: last, next: next, due: !last || Date.now() >= next };
  }
  function startReference() { openPreview(App.Programs.buildProgram({ programType: 'reference' }), D.modeById('reference'), 'strength'); }

  function renderHome() {
    let st = S.settings();
    if (/^kieser\d+$/.test(st.style)) {         // alter Stand (kieser90/kieser120) -> 'kieser' + Dauer
      S.setSettings({ style: 'kieser', kieserSeconds: parseInt(st.style.slice(6), 10) || CFG.kieser.def }); st = S.settings();
    }
    if (st.style === 'classic3') { S.setSettings({ style: 'classic' }); st = S.settings(); }
    if (st.programType !== 'random' && st.programType !== 'reference') { S.setSettings({ programType: 'random' }); st = S.settings(); }   // früher 'standard'
    const ref = st.programType === 'reference', hasH = st.areas.indexOf('hiit') >= 0, hasK = st.areas.some(a => a !== 'hiit');
    const rd = refDue();
    $('refDue').hidden = !rd.due || ref;
    $('refDueText').textContent = rd.last ? 'Letztes Referenztraining am ' + fmtDate(rd.last.date) + ' – Zeit für den monatlichen Leistungscheck.' : 'Noch kein Referenztraining – starte deinen ersten Leistungscheck.';
    $('secAreas').hidden = ref; $('hiitOpts').hidden = ref || !hasH; $('secStyle').hidden = $('styleOpts').hidden = ref || (hasH && !hasK);
    $('refInfo').hidden = !ref;
    $('refInfo').textContent = 'Immer dieselben ' + D.REFERENCE.length + ' Übungen aus Oberkörper, Rumpf und Unterkörper · Kieser ' + CFG.reference.seconds +
      ' s je Übung (plus deine Anpassungen) · 1× pro Monat. ' + (rd.last ? 'Zuletzt: ' + fmtDate(rd.last.date) + (rd.due ? ' – fällig.' : ' · nächstes ab ' + fmtDate(rd.next) + '.') : 'Noch keines gemacht.');
    renderSliders($('hiitOpts'), HIIT_OPTS, st);
    const areas = $('areas'); areas.textContent = '';
    D.AREAS.forEach(a => {
      const on = st.areas.indexOf(a.id) >= 0;
      areas.appendChild(btn('', 'choice', on, () => {
        const sel = st.areas.indexOf(a.id) >= 0 ? st.areas.filter(x => x !== a.id) : st.areas.concat(a.id);
        S.setSettings({ areas: sel }); renderHome();
      }, '<span class="ic">' + (on ? '☑' : '☐') + '</span><span>' + a.icon + ' ' + a.label + '</span>'));
    });
    const fb = $('filters'); fb.textContent = '';
    FILTERS.forEach(f => fb.appendChild(btn(f[1], '', !!st[f[0]], () => { S.setSettings({ [f[0]]: !st[f[0]] }); renderHome(); })));
    const gb = $('gear'), gear = gearOf(st); gb.textContent = '';
    Object.keys(CFG.gearLabel).forEach(k => gb.appendChild(btn((gear[k] ? '✓ ' : '') + CFG.gearLabel[k], '', !!gear[k], () => {
      S.setSettings({ gear: Object.assign(gearOf(st), { [k]: !gear[k] }) }); renderHome();
    })));
    const styles = $('styles'); styles.textContent = '';
    STRENGTH_MODES.forEach(m => styles.appendChild(btn(m.short, 'choice', st.style === m.id, () => { S.setSettings({ style: m.id }); renderHome(); })));
    renderStyleOpts(st);
    const pt = $('ptype'); pt.textContent = '';
    PTYPES.forEach(p => pt.appendChild(btn(p.label, 'choice', st.programType === p.id, () => { S.setSettings({ programType: p.id }); renderHome(); })));
    const as = $('animStyle'); as.textContent = '';
    [['stick', '✏️ Strichfigur'], ['yoga', '🧘 Yoga-Stil (3D)']].forEach(o => as.appendChild(btn(o[1], 'choice', (S.settings().animStyle || 'stick') === o[0], () => { S.setSettings({ animStyle: o[0] }); renderHome(); })));
    $('sound').checked = S.sound();
    updateSummary();
    const st2 = $('stretches'); st2.textContent = '';
    const sel = stretchSel.filter(id => D.STRETCH_PROGRAMS.some(p => p.id === id));
    D.STRETCH_PROGRAMS.forEach(p => st2.appendChild(btn((sel.indexOf(p.id) >= 0 ? '✓ ' : '🧘 ') + p.label, '', sel.indexOf(p.id) >= 0, () => {
      stretchSel = sel.indexOf(p.id) >= 0 ? sel.filter(x => x !== p.id) : sel.concat(p.id); renderHome();
    })));
    const ss = $('stretchStart'), sp = sel.length ? App.Programs.buildStretch(sel) : null;
    ss.hidden = !sp;
    if (sp) {
      ss.textContent = 'Dehnprogramm starten · ' + sp.exerciseIds.length + ' Übungen · ca. ' + Math.max(1, Math.round(App.Programs.totalSeconds(blocksOf(sp, D.modeById('stretch'))) / 60)) + ' Min.';
      ss.onclick = () => openPreview(sp, D.modeById('stretch'), 'stretch');
    }
    // Faszienrolle: Bereiche (Mehrfachauswahl, gespeichert) -> Zufallsprogramm
    const fa = (st.foamAreas || ['full']).filter(id => D.FOAM_AREAS.some(a => a.id === id)), fbox = $('foams'); fbox.textContent = '';
    D.FOAM_AREAS.forEach(a => {
      const on = fa.indexOf(a.id) >= 0;
      fbox.appendChild(btn('', 'choice', on, () => { S.setSettings({ foamAreas: on ? fa.filter(x => x !== a.id) : fa.concat(a.id) }); renderHome(); },
        '<span class="ic">' + (on ? '☑' : '☐') + '</span><span>' + a.icon + ' ' + a.label + '</span>'));
    });
    const fs = $('foamStart'), fp = fa.length ? App.Programs.buildFoam(fa) : null;
    fs.hidden = !fp;
    if (fp) {
      fs.textContent = 'Faszienrolle starten · ' + fp.exerciseIds.length + ' Übungen · ca. ' + Math.max(1, Math.round(App.Programs.totalSeconds(blocksOf(fp, D.modeById('foam'))) / 60)) + ' Min.';
      fs.onclick = () => openPreview(fp, D.modeById('foam'), 'foam');
    }
    const h = S.history(), week = Date.now() - 7 * 864e5;
    $('stats').textContent = h.length + ' Einheiten insgesamt · ' + h.filter(s => new Date(s.date).getTime() > week).length + ' in den letzten 7 Tagen';
    $('profileBtn').textContent = '👤 ' + App.Profile.label();
    if (!$('tab-verlauf').hidden) renderStats();
    $('syncBtn').textContent = App.Sync.hasToken() ? '☁ Jetzt synchronisieren' : '🔑 GitHub-Sync';
  }

  /** Regler für den gewählten Stil (werden nur beim Stilwechsel neu aufgebaut, damit das Ziehen nicht abbricht). */
  function renderStyleOpts(st) { renderSliders($('styleOpts'), STYLE_OPTS[st.style] || [], st); }
  function renderSliders(box, list, st) {
    box.textContent = '';
    list.forEach(function (o) {
      const key = o[0], cfg = o[3], lab = document.createElement('label'), val = document.createElement('b'), inp = document.createElement('input');
      lab.className = 'slider'; inp.type = 'range'; inp.min = cfg.min; inp.max = cfg.max; inp.step = cfg.step; inp.value = st[key] || cfg.def;
      inp.setAttribute('aria-label', o[1]); val.textContent = inp.value + ' ' + o[2];
      inp.oninput = function () { val.textContent = inp.value + ' ' + o[2]; S.setSettings({ [key]: +inp.value }); updateSummary(); };
      lab.appendChild(document.createTextNode(o[1] + ': ')); lab.appendChild(val); lab.appendChild(inp); box.appendChild(lab);
    });
  }
  function updateSummary() {
    const st = S.settings();
    // Platzhalterprogramm mit gleicher Struktur (Übungen je Bereich laut Regeln bzw. Referenzliste) für die Zeitschätzung
    const ids = isRef() ? D.REFERENCE.slice() : [].concat.apply([], D.AREAS.filter(a => st.areas.indexOf(a.id) >= 0).map(a => new Array(App.Programs.slotCount(a)).fill(a.hiit ? 'hampelmann' : 'plank')));
    const n = ids.length, preview = n ? App.Programs.totalSeconds(blocksOf({ exerciseIds: ids }, currentMode())) : 0;
    $('summary').textContent = n ? n + ' Übungen · ca. ' + Math.round(preview / 60) + ' Minuten' : 'Bitte mindestens einen Bereich wählen.';
    $('start').disabled = !n; $('start').style.opacity = n ? 1 : .5; $('start').textContent = isRef() ? 'Referenztraining starten' : 'Training starten';
  }

  /* ---------------- Training ---------------- */
  function buildStrength(keep, prev) {
    const st = S.settings();
    return App.Programs.buildProgram({ areaIds: st.areas, programType: st.programType, history: S.history(), ratings: S.ratings(), filter: filterOf(st), keep: keep, prev: prev });
  }
  function startStrength() { openPreview(buildStrength(), currentMode(), 'strength'); }

  /* ---------------- Übersicht vor dem Start ---------------- */
  function esc(t) { return String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]); }
  function renderGear() {
    const program = pending.program;
    const gear = App.Programs.equipmentSummary(program.exerciseIds.concat(warmOn() ? pending.warm.exerciseIds : [])), ul = $('pvGear'); ul.textContent = '';
    if (!gear.length) ul.innerHTML = '<li>Kein Material nötig 🎉</li>';
    gear.forEach(function (g) {
      let detail = '';
      if (g.weights) detail = ['leicht', 'mittel', 'schwer'].filter(k => g.weights[k]).map(k => '<b style="display:inline">' + k + '</b>: ' + esc(g.weights[k].join(', '))).join('<br>');
      else detail = esc(g.usedBy.join(', '));
      const li = document.createElement('li');
      li.innerHTML = '<b>' + esc(g.item) + (g.optional ? ' (optional)' : '') + '</b><small>' + detail + '</small>';
      ul.appendChild(li);
    });
  }
  const warmAreas = p => p.areaIds && p.areaIds.length ? p.areaIds : ['upper', 'lower', 'core'];
  const warmOn = () => !!pending.warm && S.settings().warmup !== false;      // Warm-up: Voreinstellung AN, abwählbar
  function openPreview(program, mode, kind, locked, warmState) {
    pending = { program: program, mode: mode, kind: kind, locked: locked || {}, warm: null, wlocked: {} };
    if (kind === 'strength') {        // Warm-up zum gewählten Training (bleibt beim Neu würfeln des Trainings erhalten)
      pending.warm = warmState ? warmState.warm : App.Programs.buildWarmup(warmAreas(program), null, null, null, filterOf(S.settings()));
      pending.wlocked = warmState ? warmState.wlocked : {};
    }
    const rerollable = (kind === 'strength' && program.type === 'random') || (kind === 'stretch' && !!program.programIds) || (kind === 'foam' && !!program.foamAreas);
    const blocks = blocksOf(program, mode), perEx = {};
    blocks.forEach(b => { if (b.type === 'work') perEx[b.exerciseIndex] = (perEx[b.exerciseIndex] || 0) + b.duration; });
    const sides = S.sideOverrides();
    $('pvTitle').textContent = kind === 'stretch' || kind === 'foam' ? program.label : program.type === 'reference' ? '📋 Referenztraining' : 'Dein Training';
    const hasH = program.exerciseIds.some(id => D.byId[id].category === 'hiit'), hasK = program.exerciseIds.some(id => D.byId[id].category !== 'hiit');
    const label = kind !== 'strength' ? mode.label : [hasH ? hiitMode().label : '', hasK ? mode.label : ''].filter(Boolean).join(' + ');
    $('pvSummary').textContent = program.exerciseIds.length + ' Übungen · ca. ' + Math.round(App.Programs.totalSeconds(blocks) / 60) + ' Minuten · ' + label +
      (program.type === 'random' ? ' · Zufallsprogramm' : program.type === 'reference' ? ' · Leistungscheck, am Ende Vergleich mit dem letzten Mal' : '');
    pending.baseSummary = $('pvSummary').textContent;
    renderWarm();
    renderGear();
    // Übungsliste, gruppiert nach Bereich (nur bei Kraftprogrammen)
    const ol = $('pvList'), cnt = App.Stats.counts(S.history()); ol.textContent = ''; let lastCat = null;
    program.exerciseIds.forEach(function (id, i) {
      const ex = D.byId[id];
      const cat = program.areaOf ? program.areaOf[i] : ex.category;
      if (kind === 'strength' && cat !== lastCat) {
        lastCat = cat; const h = document.createElement('li'); h.className = 'area'; h.textContent = App.Programs.areaById(cat).label; ol.appendChild(h);
      }
      const li = document.createElement('li'), kt = kgTxt(ex);
      const w = (kt ? ' · ' + kt : '') + (kind === 'strength' && S.offsets()[id] ? ' · ' + (S.offsets()[id] > 0 ? '+' : '−') + Math.abs(S.offsets()[id]) + ' s angepasst' : '');
      const what = cat === 'full' && ex.pattern ? D.PATTERN_LABEL[ex.pattern] : ex.category === 'stretch' ? (ex.dynamic ? 'Mobilität' : 'Dehnung') : ex.category === 'foam' ? 'Faszienrolle · ' + ex.subCategory : ex.subCategory;
      li.innerHTML = '<b>' + esc(ex.name) + '</b> <span class="muted">· ' + fmt(perEx[i]) + ' min</span><small>' + esc(what) + ' · ' + esc(ex.targetMuscles.join(', ')) + esc(w) + (App.Programs.isSided(ex, sides) ? ' · ↔ Seitenwechsel' : '') + ' · ' + (cnt[id] ? cnt[id] + '× gemacht' : 'neu') + '</small>';
      if (rerollable) {                       // Festhalten: bleibt beim Neu würfeln erhalten
        const pin = document.createElement('button'); pin.type = 'button'; pin.className = 'pin';
        const upd = () => { const on = !!pending.locked[id]; pin.textContent = on ? '🔒' : '📌'; pin.classList.toggle('on', on); li.classList.toggle('locked', on);
          pin.setAttribute('aria-pressed', on); pin.setAttribute('aria-label', (on ? 'Festhalten aufheben: ' : 'Festhalten: ') + ex.name); updateReroll(); };
        pin.onclick = () => { if (pending.locked[id]) delete pending.locked[id]; else pending.locked[id] = true; upd(); };
        li.insertBefore(pin, li.firstChild); upd();
      }
      ol.appendChild(li);
    });
    $('pvReroll').hidden = !rerollable;
    updateReroll();
    show('preview');
  }
  /** Warm-up-Karte der Übersicht: Schalter, Liste (mit Festhalten), Zeit in der Zusammenfassung. */
  function renderWarm() {
    const card = $('pvWarmCard'), w = pending.warm;
    card.hidden = !w;
    if (!w) return;
    const on = warmOn(), secs = App.Programs.totalSeconds(blocksOf(w, D.modeById('warmup'))), ol = $('pvWarmList'), sides = S.sideOverrides();
    $('pvWarmOn').checked = on; $('pvWarmMin').textContent = Math.round(secs / 60);
    $('pvSummary').textContent = pending.baseSummary + (on ? ' · plus Warm-up ca. ' + Math.round(secs / 60) + ' Min.' : '');
    ol.textContent = ''; ol.hidden = !on; $('pvWarmRe').hidden = !on;
    const per = {}; blocksOf(w, D.modeById('warmup')).forEach(b => { if (b.type === 'work') per[b.exerciseIndex] = (per[b.exerciseIndex] || 0) + b.duration; });
    w.exerciseIds.forEach(function (id, i) {
      const ex = D.byId[id], li = document.createElement('li');
      li.innerHTML = '<b>' + esc(ex.name) + '</b> <span class="muted">· ' + fmt(per[i]) + ' min</span><small>' + (ex.category === 'hiit' ? 'Cardio (locker)' : 'Mobilität') + ' · ' + esc(ex.targetMuscles.join(', ')) + (App.Programs.isSided(ex, sides) ? ' · ↔ Seitenwechsel' : '') + '</small>';
      const pin = document.createElement('button'); pin.type = 'button'; pin.className = 'pin';
      const upd = () => { const l = !!pending.wlocked[id]; pin.textContent = l ? '🔒' : '📌'; pin.classList.toggle('on', l); li.classList.toggle('locked', l); pin.setAttribute('aria-pressed', l); pin.setAttribute('aria-label', (l ? 'Festhalten aufheben: ' : 'Festhalten: ') + ex.name); };
      pin.onclick = () => { if (pending.wlocked[id]) delete pending.wlocked[id]; else pending.wlocked[id] = true; upd(); $('pvWarmRe').disabled = w.exerciseIds.every(x => pending.wlocked[x]); };
      li.insertBefore(pin, li.firstChild); upd(); ol.appendChild(li);
    });
    $('pvWarmRe').disabled = w.exerciseIds.every(x => pending.wlocked[x]);
  }
  /** Beschriftung/Zustand des Würfel-Knopfs je nach Festhalte-Markierungen. */
  function updateReroll() {
    const ids = pending.program.exerciseIds, n = ids.filter(id => pending.locked[id]).length;
    $('pvReroll').textContent = n ? '🎲 Übrige neu würfeln (' + n + ' festgehalten)' : '🎲 Neu würfeln';
    $('pvReroll').disabled = n >= ids.length;
  }
  /** Neu würfeln: festgehaltene Übungen bleiben an ihrer Stelle. */
  function reroll() {
    const p = pending.program, k = pending.locked, lk = pending.kind;
    const np = lk === 'foam' ? App.Programs.buildFoam(p.foamAreas, null, k, p) : lk === 'stretch' ? App.Programs.buildStretch(p.programIds, null, k, p) : buildStrength(k, p);
    const keepNow = {}; np.exerciseIds.forEach(id => { if (k[id]) keepNow[id] = true; });
    if (p.after) np.after = true;
    openPreview(np, pending.mode, lk, keepNow, pending.warm ? { warm: pending.warm, wlocked: pending.wlocked } : null);
  }

  function run(program, mode, meta) {
    const blocks = blocksOf(program, mode);
    const totalAll = App.Programs.totalSeconds(blocks), workSecs = {};
    blocks.forEach(b => { if (b.type === 'work') { const id = program.exerciseIds[b.exerciseIndex]; workSecs[id] = (workSecs[id] || 0) + workLen(b); } });
    session = { program: program, mode: mode, kind: meta.kind, next: meta.next, startedAt: new Date(), doneCount: 0, completed: [], base: {}, chosen: {}, kg: {}, wt: {}, workSecs: workSecs, savedId: null,
      ui: { lastCount: null, lastCue: null, lastRem: null, lastEl: 0 } };
    shownEx = null; show('train'); requestWake();
    timer = App.Timer(blocks, {
      onBlockStart: function (b) {
        if (shownEx !== b.exercise) { shownEx = b.exercise; showExercise(b); }
        showNext(b);
        App.Audio.play(b.sound);                              // Doppelping bei Start einer Übung/eines Satzes
        session.ui.lastRem = null; session.ui.lastEl = 0;
        $('tProgress').textContent = (session.kind === 'warmup' ? 'Warm-up · ' : '') + (b.exerciseIndex + 1) + ' / ' + b.exerciseCount + (b.type === 'prepare' ? ' · Vorbereitung' : '');
      },
      onBlockEnd: function (b, i) {
        if (b.exerciseEnd && b.type === 'work') { session.doneCount++; session.completed.push(program.exerciseIds[b.exerciseIndex]); }
        if (b.endSound && i < blocks.length - 1) App.Audio.play(b.endSound);   // Doppelping bei Ende; am Trainingsende spielt 'finish'
      },
      onTick: function (s) {
        const b = s.block, rem = Math.ceil(s.workRemaining - 1e-6), u = session.ui;
        $('ringFg').style.strokeDasharray = CIRC;
        $('ringFg').style.strokeDashoffset = CIRC * Math.min(1, s.workElapsed / s.workDuration);
        if (u.lastCount !== rem) { $('count').textContent = rem; u.lastCount = rem; }
        // Einfacher Ping bei 60/30/10/3/2/1 s Restzeit (nur wenn der Block länger ist als der Schwellwert)
        // Seitenwechsel (b.pause): nach Seite 1 langer Ton, 5 s Stillstand, danach kurzer Ping zum Weitermachen
        if (b.pause && s.running) {
          [3, 2, 1].forEach(k => { if (b.pause.at > 3 && u.lastEl < b.pause.at - k && s.elapsed >= b.pause.at - k && s.elapsed < b.pause.at) App.Audio.play('ping'); });   // 3-2-1-Countdown vor dem Seitenwechsel
          if (u.lastEl < b.pause.at && s.elapsed >= b.pause.at) App.Audio.play('long');
          else if (u.lastEl < b.pause.at + b.pause.len && s.elapsed >= b.pause.at + b.pause.len) App.Audio.play('ping');
        }
        u.lastEl = s.elapsed;
        if (s.running && !s.paused && u.lastRem !== null && u.lastRem !== rem && PINGS.indexOf(rem) >= 0 && rem < s.workDuration) App.Audio.play('ping');
        u.lastRem = rem;
        const cue = s.paused ? 'Seite wechseln · weiter in ' + Math.ceil(s.pauseRemaining - 1e-6) + ' s' : (/^(Satz|Runde)/.test(b.label) ? b.label + ' · ' : '') + s.motion.cue;
        if (u.lastCue !== cue) { $('cue').textContent = cue; u.lastCue = cue; }
        player.render(s.motion.p);
        let left = s.remaining; for (let k = s.index + 1; k < blocks.length; k++) left += blocks[k].duration;
        $('tTotal').textContent = 'Gesamt ' + fmt(left) + ' / ' + fmt(totalAll);
        $('pauseBtn').textContent = s.running ? 'Pause' : 'Weiter';
      },
      onFinish: function () { App.Audio.play(session.kind === 'warmup' ? 'double' : 'finish'); finish(true); }
    });
    timer.start();
  }

  function showExercise(b) {
    const ex = b.exercise;
    $('tName').textContent = ex.name; $('tMuscles').textContent = ex.targetMuscles.join(' · ');
    $('tDesc').textContent = ex.description; $('tInstr').textContent = ex.instructions;
    $('tEquip').textContent = ex.equipment.length ? 'Material: ' + ex.equipment.join(', ') + (kgTxt(ex) ? ' (' + kgTxt(ex) + ')' : '') : 'Kein Material nötig';
    player.setExercise(ex);
    const kg = App.Programs.kgOptions(ex).length ? S.weight(ex.id) : null, lv = S.level(ex.id);
    $('tKg').hidden = !kg; $('tKg').textContent = kg ? kg + ' ' + App.Programs.unitOf(ex) + wtName(ex, S.weightType(ex.id)) : '';
    $('tFelt').hidden = !(lv && FELT[lv.last]); $('tFelt').textContent = lv && FELT[lv.last] ? FELT[lv.last][0] : '';
  }
  /** "Als Nächstes": in der Vorbereitung die kommende (= angezeigte) Übung, während der Übung die darauffolgende. Je Block aktualisiert. */
  function showNext(b) {
    const ids = session.program.exerciseIds, nextIdx = b.exerciseIndex + 1;
    const nextEx = b.type === 'prepare' ? b.exercise : b.nextEx !== undefined ? b.nextEx : (nextIdx < ids.length ? D.byId[ids[nextIdx]] : null);   // Zirkel liefert nextEx selbst
    $('tNext').textContent = nextEx ? 'Als Nächstes: ' + nextEx.name : 'Letzte Übung';
  }

  function finish(completed) {
    releaseWake();
    const secs = Math.round((Date.now() - session.startedAt.getTime()) / 1000), p = session.program;
    if (session.doneCount > 0) {
      const rec = { id: 's' + session.startedAt.getTime() + Math.random().toString(36).slice(2, 6), date: session.startedAt.toISOString(),
        kind: session.kind, areaIds: p.areaIds, modeId: session.mode.id, programType: p.type, exerciseIds: p.exerciseIds, done: session.completed.slice(),
        completed: completed, durationSec: secs, t: Date.now() };
      if ((p.after && session.kind === 'stretch') || session.kind === 'warmup') rec.after = true;   // Zugabe zum Krafttraining: Kalenderpunkt ja, eigene Einheit in der Statistik nein
      // Referenztraining: Belastungszeit je vollständig absolvierter Übung + Empfinden (wird bei der Bewertung ergänzt)
      if (p.type === 'reference') {
        rec.ref = { mode: session.mode.label, secs: {}, felt: {} };
        session.completed.forEach(id => { rec.ref.secs[id] = session.workSecs[id]; });
      }
      // Gewichte: zuletzt verwendetes Gewicht je Übung vorbelegen (am Ende per Auswahlliste änderbar)
      session.completed.forEach(id => { const k = S.weight(id); if (k && App.Programs.kgOptions(D.byId[id]).length) session.kg[id] = k; });
      if (Object.keys(session.kg).length) {
        rec.kg = Object.assign({}, session.kg);
        Object.keys(session.kg).forEach(id => { if (App.Programs.unitOf(D.byId[id]) === 'kg') { session.wt[id] = session.wt[id] || defType(D.byId[id]); (rec.kgType = rec.kgType || {})[id] = session.wt[id]; } });
      }
      S.addSession(rec); session.savedId = rec.id;
      if (App.Sync.hasToken()) App.Sync.sync();
    }
    if (session.kind === 'warmup') {                 // Warm-up beendet oder übersprungen -> weiter mit dem Training
      const nx = session.next; if (nx) { nx(); return; }
      show('home'); renderHome(); return;
    }
    if (!completed) { show('home'); renderHome(); return; }
    $('dText').textContent = fmt(secs) + ' Minuten · ' + p.exerciseIds.length + ' Übungen';
    $('dTitle').textContent = p.type === 'reference' ? 'Referenztraining geschafft! 📋' : 'Geschafft! 🎉';
    renderRating(session.completed); renderCompare();
    $('dAsk').hidden = session.kind !== 'strength'; show('done');
  }

  /* Bildschirm während des Trainings wach halten (sonst Sperrbildschirm und iPhone beendet den Ton):
     1. Screen Wake Lock API (wird beim Zurückkehren in die App und nach Freigabe neu angefordert)
     2. Fallback für ältere iOS-Versionen: winziges, stummes Video aus einem Canvas, das dauerhaft läuft (NoSleep-Verfahren) */
  let noSleep = null, wakeWanted = false;
  function requestWake() {
    wakeWanted = true;
    try {
      if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) {
        wakeLock = w;
        w.addEventListener('release', () => { if (wakeLock === w) wakeLock = null; if (wakeWanted && document.visibilityState === 'visible') requestWake(); });
      }, () => {});
    } catch (e) { /* optional */ }
    startNoSleep();
  }
  function startNoSleep() {
    try {
      if (noSleep) { noSleep.v.play().catch(() => {}); return; }
      const c = document.createElement('canvas'); c.width = c.height = 4;
      if (!c.captureStream) return;
      const g = c.getContext('2d'), v = document.createElement('video'); let k = 0;
      v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.muted = true; v.loop = true;
      v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none';
      g.fillRect(0, 0, 4, 4); v.srcObject = c.captureStream(2); document.body.appendChild(v); v.play().catch(() => {});
      noSleep = { v: v, iv: setInterval(() => { g.fillStyle = (k++ % 2) ? '#000' : '#020202'; g.fillRect(0, 0, 4, 4); }, 500) };
    } catch (e) { noSleep = null; }
  }
  function releaseWake() {
    wakeWanted = false;
    try { if (wakeLock) wakeLock.release(); } catch (e) { /* optional */ } wakeLock = null;
    if (noSleep) { try { clearInterval(noSleep.iv); noSleep.v.pause(); noSleep.v.srcObject = null; noSleep.v.remove(); } catch (e) { /* optional */ } noSleep = null; }
  }

  /* ---------------- Katalog (Kontrolle aller Animationen) ---------------- */
  function renderGallery() {
    const grid = $('galleryGrid');
    const cnt = App.Stats.counts(S.history()), paint = () => Array.prototype.forEach.call(grid.querySelectorAll('.gcount'), el => {
      const n = cnt[el.dataset.id] || 0; el.textContent = n ? n + '× durchgeführt' : 'noch nicht durchgeführt';
    });
    const paintSides = () => { const sd = S.sideOverrides(); Array.prototype.forEach.call(grid.querySelectorAll('.sidebtn'), b => {
      const on = App.Programs.isSided(D.byId[b.dataset.id], sd); b.setAttribute('aria-pressed', String(on)); b.textContent = (on ? '☑' : '☐') + ' ↔ Seitenwechsel';
      b.title = on ? 'Geplante Zeit je Seite (Übung dauert doppelt so lang), dazwischen 5 s Wechsel (langer Ton)' : 'Übung läuft ohne Unterbrechung durch';
    }); };
    if (grid.firstChild) { paint(); paintSides(); return; }
    D.EXERCISES.concat(D.STRETCHES, D.FOAM).forEach(ex => {
      const c = document.createElement('div'); c.className = 'gcell';
      const sc = ex.category === 'stretch' ? (ex.dynamic ? 'Mobilität' : 'Dehnung') : ex.category === 'foam' ? 'Faszienrolle · ' + ex.subCategory : ex.subCategory;
      c.innerHTML = '<b>' + ex.name + '</b><small class="muted">' + sc + (ex.needsAnchor ? ' · Befestigung nötig' : '') + '</small><br>';
      c.tabIndex = 0; c.setAttribute('role', 'button'); c.onclick = () => openOverlay(ex);
      c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openOverlay(ex); } };
      [0, 1].forEach(k => {
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        const pl = App.Animation.createPlayer(s); pl.setExercise(ex); pl.render(k); c.appendChild(s);
      });
      const sw = starsEl(ex.id); sw.className += ' small'; c.appendChild(sw);
      const gc = document.createElement('small'); gc.className = 'gcount'; gc.dataset.id = ex.id; c.appendChild(gc);
      const sb = document.createElement('button'); sb.type = 'button'; sb.className = 'sidebtn'; sb.dataset.id = ex.id;
      sb.onclick = e => { e.stopPropagation(); S.setSide(ex.id, !App.Programs.isSided(ex, S.sideOverrides())); paintSides(); };
      sb.onkeydown = e => e.stopPropagation(); c.appendChild(sb);
      grid.appendChild(c);
    });
    paint(); paintSides();
  }
  /* ---------------- Bewertung (Sterne) ---------------- */
  /** Sterne-Element; ein Tipp auf den aktuellen Wert setzt zurück auf 0 (unbewertet). */
  function starsEl(id) {
    const w = document.createElement('span'); w.className = 'stars'; w.dataset.id = id; w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Bewertung');
    for (let i = 1; i <= 5; i++) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = '★'; b.setAttribute('aria-label', i + ' Sterne');
      b.onclick = function (e) { e.stopPropagation(); S.setRating(id, S.rating(id) === i ? 0 : i); refreshStars(id); };
      w.appendChild(b);
    }
    paintStars(w); return w;
  }
  function paintStars(w) {
    const r = S.rating(w.dataset.id);
    Array.prototype.forEach.call(w.children, (b, i) => { b.className = i < r ? 'on' : ''; });
    w.title = r ? r + ' von 5 Sternen' : 'nicht bewertet';
  }
  function refreshStars(id) { Array.prototype.forEach.call(document.querySelectorAll('.stars'), w => { if (w.dataset.id === id) paintStars(w); }); }

  /** Bewertung der vollständig durchgeführten Übungen am Trainingsende: Sterne + (Kraft) zu leicht / richtig / zu schwer. */
  const LEVELS = [['leicht', 'Zu leicht', 1], ['richtig', 'Richtig', 0], ['schwer', 'Zu schwer', -1]];
  function renderRating(ids) {
    const ul = $('dRateList'); ul.textContent = ''; $('dRate').hidden = !ids.length;
    ids.forEach(function (id) {
      const li = document.createElement('li'), top = document.createElement('div'), n = document.createElement('span');
      li.className = 'ex'; top.className = 'top'; n.textContent = D.byId[id].name;
      top.appendChild(n); top.appendChild(starsEl(id)); li.appendChild(top);
      const opts = session.kind === 'strength' ? App.Programs.kgOptions(D.byId[id]) : [];
      if (opts.length) li.appendChild(kgSelect(id, opts));
      if (session.kind === 'strength') {
        const row = document.createElement('div'); row.className = 'lvl';
        LEVELS.forEach(function (l) {
          const b = btn(l[1], 'choice', session.chosen[id] === l[0], function () {
            if (!(id in session.base)) session.base[id] = (S.level(id) || {}).offset || 0;      // Stand vor diesem Training
            const off = Math.max(-CFG.levelMax, Math.min(CFG.levelMax, session.base[id] + l[2] * CFG.levelStep));
            session.chosen[id] = l[0]; S.setLevel(id, off, l[0]);
            if (session.program.type === 'reference' && session.savedId) { S.updateSession(session.savedId, s => { s.ref.felt[id] = l[0]; }); renderCompare(); }
            Array.prototype.forEach.call(row.children, (x, k) => x.setAttribute('aria-pressed', LEVELS[k][0] === l[0]));
            hint.textContent = off === session.base[id] ? 'Dauer bleibt gleich.' : 'Nächstes Mal ' + (l[2] > 0 ? 'um ' : 'um ') + CFG.levelStep + ' s ' + (l[2] > 0 ? 'länger' : 'kürzer') + ' (gesamt ' + (off > 0 ? '+' : off < 0 ? '−' : '') + Math.abs(off) + ' s).';
          });
          row.appendChild(b);
        });
        const hint = document.createElement('small'); hint.className = 'muted'; hint.style.flexBasis = '100%';
        li.appendChild(row); li.appendChild(hint);
      }
      ul.appendChild(li);
    });
  }

  /** Auswahlliste "Gewicht" je Übung; Standard = zuletzt eingetragenes Gewicht. Speichert in der Session und als neuen Standard. */
  function kgSelect(id, opts) {
    const box = document.createElement('label'), sel = document.createElement('select'), cur = session.kg[id] || S.weight(id) || '';
    const ex = D.byId[id], isKg = App.Programs.unitOf(ex) === 'kg', typ = isKg ? document.createElement('select') : null;
    box.className = 'kg'; box.appendChild(document.createTextNode(isKg ? 'Gewicht' : 'Stärke'));
    if (typ) {                                     // Art: Kurzhantel oder Kettlebell (gleiche kg fühlen sich unterschiedlich an)
      const t0 = session.wt[id] || defType(ex);
      WTYPES.forEach(x => { const op = document.createElement('option'); op.value = x[0]; op.textContent = x[1]; if (x[0] === t0) op.selected = true; typ.appendChild(op); });
      typ.setAttribute('aria-label', 'Art des Gewichts für ' + ex.name); box.appendChild(typ);
    }
    [['', '– nicht angeben']].concat(opts.map(k => [k, k + ' ' + App.Programs.unitOf(D.byId[id])])).forEach(function (o) {
      const op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; if (String(o[0]) === String(cur)) op.selected = true; sel.appendChild(op);
    });
    if (cur && opts.indexOf(+cur) < 0) { const op = document.createElement('option'); op.value = cur; op.textContent = cur + ' ' + App.Programs.unitOf(D.byId[id]); op.selected = true; sel.appendChild(op); }
    sel.setAttribute('aria-label', 'Gewicht für ' + D.byId[id].name);
    sel.onchange = function () {
      const v = +sel.value || 0;
      if (v) { session.kg[id] = v; if (typ) session.wt[id] = typ.value; S.setWeight(id, v, typ ? typ.value : null); } else { delete session.kg[id]; delete session.wt[id]; }
      save();
    };
    if (typ) typ.onchange = function () { session.wt[id] = typ.value; if (session.kg[id]) S.setWeight(id, session.kg[id], typ.value); save(); };
    const save = () => { if (session.savedId) S.updateSession(session.savedId, s => { s.kg = Object.assign({}, session.kg); s.kgType = Object.assign({}, session.wt); }); };
    box.appendChild(sel); return box;
  }

  /**
   * Vergleich Referenztraining: aktuelles vs. vorheriges. Belastungszeit kann sich durch die Schwierigkeitsanpassung geändert haben,
   * das Empfinden ist jedes Mal anders. Leistungswert je Übung = Sekunden + Empfinden (zu leicht +5 s, zu schwer −5 s).
   */
  const FELT = { leicht: ['Zu leicht', 1], richtig: ['Richtig', 0], schwer: ['Zu schwer', -1] };
  function renderCompare() {
    const box = $('dCmp'), body = $('dCmpBody');
    if (!session || session.program.type !== 'reference' || !session.savedId) { box.hidden = true; return; }
    const refs = refSessions(), cur = refs.filter(s => s.id === session.savedId)[0];
    if (!cur) { box.hidden = true; return; }
    const prev = refs.filter(s => s.id !== cur.id && s.date < cur.date).pop();
    box.hidden = false;
    if (!prev) { body.innerHTML = '<p class="muted">Dein erstes Referenztraining ist gespeichert. Beim nächsten (ab ' + fmtDate(new Date(cur.date).getTime() + CFG.reference.intervalDays * 864e5) + ') siehst du hier den Vergleich.</p>'; return; }
    const score = (s, id) => s.ref.secs[id] == null ? null : s.ref.secs[id] + (s.ref.felt[id] ? FELT[s.ref.felt[id]][1] * CFG.levelStep : 0);
    const feltTxt = (s, id) => s.ref.secs[id] == null ? '–' : s.ref.felt[id] ? FELT[s.ref.felt[id]][0] : 'offen';
    const secTxt = (s, id) => s.ref.secs[id] == null ? '–' : s.ref.secs[id] + ' s';
    let up = 0, down = 0, same = 0, rows = '';
    cur.exerciseIds.forEach(function (id) {
      const a = score(prev, id), b = score(cur, id);
      let tr = '<span class="muted">–</span>';
      if (a != null && b != null) {
        if (b > a) { tr = '<span class="up">▲ besser</span>'; up++; } else if (b < a) { tr = '<span class="down">▼ schwächer</span>'; down++; } else { tr = '= gleich'; same++; }
      }
      rows += '<tr><td>' + esc(D.byId[id].name) + '</td><td>' + secTxt(prev, id) + ' → <b>' + secTxt(cur, id) + '</b></td><td>' + feltTxt(prev, id) + ' → <b>' + feltTxt(cur, id) + '</b></td><td>' + tr + '</td></tr>';
    });
    const tot = s => Object.keys(s.ref.secs).reduce((x, k) => x + s.ref.secs[k], 0), cnt = (s, f) => Object.keys(s.ref.felt).filter(k => s.ref.felt[k] === f).length;
    const feltSum = s => cnt(s, 'leicht') + '× zu leicht · ' + cnt(s, 'richtig') + '× richtig · ' + cnt(s, 'schwer') + '× zu schwer';
    body.innerHTML = '<p class="muted">' + fmtDate(prev.date) + ' → <b>' + fmtDate(cur.date) + '</b></p>' +
      '<p><b>' + up + '</b> Übungen besser · <b>' + same + '</b> gleich · <b>' + down + '</b> schwächer</p>' +
      '<p class="muted small">Belastungszeit gesamt: ' + Math.round(tot(prev) / 60 * 10) / 10 + ' → ' + Math.round(tot(cur) / 60 * 10) / 10 + ' min<br>Empfinden damals: ' + feltSum(prev) + '<br>Empfinden heute: ' + feltSum(cur) + '</p>' +
      '<div class="tscroll"><table class="cmp"><thead><tr><th>Übung</th><th>Dauer</th><th>Empfinden</th><th>Trend</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="muted small">Trend = Dauer plus Empfinden (zu leicht zählt +' + CFG.levelStep + ' s, zu schwer −' + CFG.levelStep + ' s). Offene Bewertungen oben ergänzen – der Vergleich aktualisiert sich sofort.</p>';
  }

  /* ---------------- Übungs-Overlay (Katalog) ---------------- */
  let ovPlayer = null, ovRaf = 0;
  function openOverlay(ex) {
    if (!ovPlayer) ovPlayer = App.Animation.createPlayer($('ovFig'));
    $('ovName').textContent = ex.name; $('ovMuscles').textContent = ex.targetMuscles.join(' · ');
    $('ovDesc').textContent = ex.description; $('ovInstr').textContent = ex.instructions;
    $('ovEquip').textContent = (ex.equipment.length ? 'Material: ' + ex.equipment.join(', ') + (kgTxt(ex) ? ' (' + kgTxt(ex) + ')' : '') : 'Kein Material nötig') +
      (ex.needsAnchor ? ' · braucht einen Befestigungspunkt' : '');
    const fl = Object.keys(ex.flags || {}).map(k => D.FLAG_LABEL[k]);
    $('ovAttr').textContent = ex.category === 'foam' ? 'Faszienrolle: langsam rollen (ca. 2–3 cm pro Sekunde), an Druckpunkten 20–30 s halten und atmen' + (ex.oneSided ? ' · je Seite' : '') : ex.category === 'stretch' ? (ex.dynamic ? 'Mobilität: langsam wiederholen' : 'Dehnung: in die Position gleiten und halten') :
      [ex.pattern ? 'Muster: ' + D.PATTERN_LABEL[ex.pattern] : '', 'Position: ' + ex.position, 'Belastung: ' + D.LOAD_LABEL[ex.load], 'Niveau: ' + D.LEVEL_LABEL[ex.difficulty],
        fl.length ? fl.join(', ') : (ex.category !== 'hiit' || !ex.flags.jump ? 'ohne Sprünge' : '')].filter(Boolean).join(' · ');
    const sb = $('ovStars'); sb.textContent = ''; sb.appendChild(starsEl(ex.id));
    ovPlayer.setExercise(ex);
    $('overlay').hidden = false; document.body.style.overflow = 'hidden';
    const t0 = performance.now(), ease = x => x * x * (3 - 2 * x);
    cancelAnimationFrame(ovRaf);
    (function frame(now) {
      const k = (((now || t0) - t0) / 6000) % 1; ovPlayer.render(k < 0.5 ? ease(k * 2) : ease(2 - k * 2));
      ovRaf = requestAnimationFrame(frame);
    })(t0);
  }
  function closeOverlay() { cancelAnimationFrame(ovRaf); $('overlay').hidden = true; document.body.style.overflow = ''; }

  function route() {
    if (timer && !timer.isFinished()) return;
    if (location.hash === '#gallery') { renderGallery(); show('gallery'); } else if (!$('gallery').hidden) { show('home'); renderHome(); }
  }

  /* ---------------- Init ---------------- */
  function init() {
    player = App.Animation.createPlayer($('fig'));
    $('sound').onchange = e => { S.setSound(e.target.checked); App.Audio.setEnabled(e.target.checked); };
    App.Audio.setEnabled(S.sound());
    $('vol').value = S.volume(); App.Audio.setVolume(S.volume());
    $('vol').oninput = e => { S.setVolume(e.target.value); App.Audio.setVolume(e.target.value); };
    $('vol').onchange = () => { App.Audio.unlock(); App.Audio.play('double'); };   // Hörprobe
    $('start').onclick = startStrength;
    $('refStart').onclick = startReference;
    $('ovClose').onclick = closeOverlay;
    $('overlay').onclick = e => { if (e.target === $('overlay')) closeOverlay(); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('overlay').hidden) closeOverlay(); });
    $('pvStart').onclick = () => {
      App.Audio.unlock();
      const p = pending, go = () => run(p.program, p.mode, { kind: p.kind });
      if (warmOn()) run(p.warm, D.modeById('warmup'), { kind: 'warmup', next: go }); else go();
    };
    $('pvWarmOn').onchange = () => { S.setSettings({ warmup: $('pvWarmOn').checked }); renderWarm(); renderGear(); };
    $('pvWarmRe').onclick = () => {
      const nw = App.Programs.buildWarmup(warmAreas(pending.program), null, pending.wlocked, pending.warm, filterOf(S.settings())), keep = {};
      nw.exerciseIds.forEach(id => { if (pending.wlocked[id]) keep[id] = true; });
      pending.warm = nw; pending.wlocked = keep; renderWarm(); renderGear();
    };
    $('pvReroll').onclick = reroll;
    $('pvBack').onclick = () => { show('home'); renderHome(); };
    // Beschreibung einklappbar (pro Gerät gemerkt, damit der Pause-Knopf im eigenen Layout gut erreichbar ist)
    const det = $('tDetails'), DK = 'training-info-collapsed';
    try { det.open = localStorage.getItem(DK) !== '1'; } catch (e) { /* ignorieren */ }
    det.ontoggle = () => { try { localStorage.setItem(DK, det.open ? '0' : '1'); } catch (e) { /* ignorieren */ } };
    $('pauseBtn').onclick = () => { if (timer.isRunning()) timer.pause(); else timer.start(); };
    $('skipBtn').onclick = () => timer.skip();
    $('stopBtn').onclick = () => { if (confirm(session.kind === 'warmup' ? 'Warm-up überspringen und mit dem Training beginnen?' : 'Training abbrechen?')) { timer.stop(); finish(false); } };
    $('askYes').onclick = () => { const sp = App.Programs.stretchForAreas(session.program.areaIds); sp.after = true; openPreview(sp, D.modeById('stretch'), 'stretch'); };   // 'after': Dehnen direkt nach dem Training   // Übersicht + Neu mischen vor dem Start
    $('askNo').onclick = $('dHome').onclick = () => { show('home'); renderHome(); };
    $('syncBtn').onclick = function () {
      if (!App.Sync.hasToken()) {
        const t = prompt('GitHub Fine-grained Token (Contents: Read & Write für Repo ' + App.Config.github.repo + '):', '');
        if (!t) return; App.Sync.setToken(t.trim());
      }
      App.Sync.sync().then(renderHome);
    };
    document.querySelectorAll('#tabbar button').forEach(b => { b.onclick = () => setTab(b.dataset.tab); });
    setTab(curTab());
    $('calPrev').onclick = () => { calMonth.setMonth(calMonth.getMonth() - 1); renderStats(); };
    $('calNext').onclick = () => { calMonth.setMonth(calMonth.getMonth() + 1); renderStats(); };
    $('profileBtn2').onclick = () => $('profileBtn').onclick();
    $('profileBtn').onclick = function () {
      const n = prompt('Profilname (z. B. Lois oder Elke). Jedes Profil hat eigene Daten und eine eigene Sync-Datei. Aktuell: ' + App.Profile.label(), App.Profile.name());
      if (n === null) return;
      if (n.trim() && !App.Profile.slugOf(n)) { alert('Bitte Buchstaben oder Ziffern verwenden.'); return; }
      App.Profile.set(n); location.reload();       // Neu laden, damit der Zustand des gewählten Profils geladen wird
    };
    $('exportBtn').onclick = function () {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([S.exportJson()], { type: 'application/json' }));
      a.download = 'training-fortschritt.json'; a.click();
    };
    $('importFile').onchange = function (e) {
      const f = e.target.files[0]; if (!f) return;
      f.text().then(t => { S.importJson(t); renderHome(); }).catch(err => alert('Import fehlgeschlagen: ' + err.message));
    };
    App.Sync.onStatus(s => { $('syncInfo').textContent = s.text; });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (timer && !timer.isFinished()) requestWake(); else if (App.Sync.hasToken() && !$('home').hidden) App.Sync.sync().then(renderHome);
    });
    window.addEventListener('hashchange', route);
    renderHome(); route();
    if (App.Sync.hasToken()) App.Sync.sync().then(renderHome);
  }
  return { init: init };
})();
