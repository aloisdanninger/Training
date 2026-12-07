/* ==========================================================================
   y70-ui.js  –  Yoga: Oberfläche (Start, Einheit, Ende, Haltungen lernen, Verlauf, Profil)
   Nutzt Timer, Audio, Store/Sync/Profile aus der Training-App und App.Speech / App.YFlow / App.YAnim.
   ========================================================================== */
App.YUI = (function () {
  const $ = id => document.getElementById(id);
  const D = App.YData, S = App.Store, C = App.Config.yoga, Sp = App.Speech;
  const FILTERS = [['yogaKnee', '🦵 Knieschonend'], ['yogaWrist', '✋ Handgelenke schonen'], ['yogaWatch', '⚠️ Hinweise zu häufigen Fehlern']];
  const GUIDES = [['voll', 'Voll'], ['kurz', 'Kurz'], ['still', 'Still']];
  const GUIDE_INFO = { voll: 'Ausführliche Anleitung mit Atemführung – auch mit geschlossenen Augen im Dunkeln machbar.', kurz: 'Nur der Name der Haltung und wenige Hinweise.', still: 'Keine Sprache, nur Gong. Du folgst dem Bild.' };
  const TABS = { ueben: 'Yoga', lernen: 'Haltungen', verlauf: 'Verlauf', profil: 'Profil & Einstellungen' }, TAB_KEY = 'yoga-tab';
  let timer = null, flow = null, routine = null, base = 0, fired = 0, player = null, rec = null, wakeLock = null, noSleep = null, wakeWanted = false, ovRaf = 0, primed = null;

  const st = () => S.settings();
  const num = (v, d) => (typeof v === 'number' && !isNaN(v) ? v : d);
  const length = () => C.lengths.filter(l => l.id === st().yogaLength)[0] || C.lengths[1];
  const opts = () => ({ factor: length().factor, breath: num(st().yogaBreath, C.breath.def), move: C.moveSeconds, guide: st().yogaGuide || 'voll', knee: !!st().yogaKnee, wrist: !!st().yogaWrist, watch: !!st().yogaWatch });
  /* Einstellungen der laufenden Einheit (Probeübung: immer volle Sprachführung, feste Länge) */
  let ro = null;
  const runOpts = r => r.practice ? Object.assign(opts(), { factor: 1, guide: 'voll' }) : opts();
  const rid = () => st().yogaRoutine || D.ROUTINES[0].id;
  const rt = id => D.ROUTINES.filter(r => r.id === id)[0] || D.ROUTINES[0];
  /* Übungsauswahl: abgewählte Teile eines Ablaufs mit parts (z. B. Sivananda) weglassen */
  const offParts = r => { const v = st()['yogaOff_' + r.id]; return Array.isArray(v) ? v : []; };
  function compose(r, off) {
    if (!r.parts) return r;
    off = off || offParts(r);
    const keep = r.parts.filter(p => off.indexOf(p.id) < 0);
    return Object.assign({}, r, { steps: [].concat.apply([], (keep.length ? keep : r.parts).map(p => p.steps)) });
  }
  const sel = id => compose(rt(id));
  const mins = s => Math.max(1, Math.round(s / 60));
  const fmt = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
  function show(id) { ['home', 'train', 'done'].forEach(k => { $(k).hidden = k !== id; }); window.scrollTo(0, 0); }

  /* ---------------- Reiter ---------------- */
  function curTab() { try { const t = localStorage.getItem(TAB_KEY); return TABS[t] ? t : 'ueben'; } catch (e) { return 'ueben'; } }
  function setTab(t) {
    if (!TABS[t]) t = 'ueben';
    try { localStorage.setItem(TAB_KEY, t); } catch (e) { /* ignorieren */ }
    Object.keys(TABS).forEach(k => { $('tab-' + k).hidden = k !== t; });
    document.querySelectorAll('#tabbar button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    $('homeTitle').textContent = TABS[t]; window.scrollTo(0, 0);
    if (t === 'verlauf') renderHistory();
    if (t === 'lernen') renderPoses();
    if (t === 'profil') renderProfile();
  }

  /* ---------------- Start ---------------- */
  function renderHome() {
    $('profileBtn').textContent = '👤 ' + App.Profile.label();
    const o = opts();
    $('routines').textContent = '';
    D.ROUTINES.forEach(r => {
      const b = document.createElement('button'); b.className = 'btn choice rcard'; b.setAttribute('aria-pressed', String(r.id === rid()));
      b.innerHTML = '<span class="ic">' + r.icon + '</span><span><b>' + r.name + '</b><small>ca. ' + mins(App.YFlow.seconds(compose(r), o)) + ' Min. · ' + r.level + '</small><small>' + r.desc + '</small></span>';
      b.onclick = () => { S.setSettings({ yogaRoutine: r.id }); renderHome(); };
      $('routines').appendChild(b);
    });
    const cur = rt(rid());
    $('secParts').hidden = !cur.parts; $('parts').textContent = '';
    (cur.parts || []).forEach(p => {
      const off = offParts(cur), on = off.indexOf(p.id) < 0;
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = p.name; b.setAttribute('aria-pressed', String(on));
      b.onclick = () => {
        const o2 = on ? off.concat([p.id]) : off.filter(x => x !== p.id);
        if (o2.length >= cur.parts.length) return;   // mindestens ein Teil bleibt
        S.setSettings({ ['yogaOff_' + cur.id]: o2 }); renderHome();
      };
      $('parts').appendChild(b);
    });
    $('lengths').textContent = '';
    C.lengths.forEach(l => { const b = document.createElement('button'); b.className = 'btn choice'; b.textContent = l.label; b.setAttribute('aria-pressed', String(l.id === length().id)); b.onclick = () => { S.setSettings({ yogaLength: l.id }); renderHome(); }; $('lengths').appendChild(b); });
    $('guides').textContent = '';
    GUIDES.forEach(g => { const b = document.createElement('button'); b.className = 'btn choice'; b.textContent = g[1]; b.setAttribute('aria-pressed', String(g[0] === o.guide)); b.onclick = () => { S.setSettings({ yogaGuide: g[0] }); renderHome(); }; $('guides').appendChild(b); });
    $('guideInfo').textContent = GUIDE_INFO[o.guide];
    const br = $('breath'); br.min = C.breath.min; br.max = C.breath.max; br.step = 1; br.value = o.breath;
    $('breathLbl').textContent = 'Ein Atemzug dauert ' + o.breath + ' Sekunden (kürzer = flotter, länger = ruhiger)';
    br.oninput = () => { S.setSettings({ yogaBreath: +br.value }); $('breathLbl').textContent = 'Ein Atemzug dauert ' + br.value + ' Sekunden (kürzer = flotter, länger = ruhiger)'; };
    br.onchange = renderHome;
    $('filters').textContent = '';
    FILTERS.forEach(f => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = f[1]; b.setAttribute('aria-pressed', String(!!st()[f[0]])); b.onclick = () => { S.setSettings({ [f[0]]: !st()[f[0]] }); renderHome(); }; $('filters').appendChild(b); });
    $('start').textContent = rt(rid()).name + ' starten';
  }

  /* ---------------- Haltungen lernen ---------------- */
  function renderPoses() {
    const g = $('poseGrid'); if (g.childElementCount) return;
    D.POSES.forEach(p => {
      const c = document.createElement('div'); c.className = 'gcell'; c.tabIndex = 0;
      c.innerHTML = '<svg viewBox="0 0 300 190"></svg><b>' + p.de + '<small>' + p.sa + '</small></b>';
      g.appendChild(c);
      App.YAnim.createPlayer(c.querySelector('svg'), [p.id]).still(p.id);
      c.onclick = () => openPose(p.id);
    });
  }
  function openPose(id) {
    const p = D.byId[id]; $('ovName').textContent = p.de; $('ovSa').textContent = p.sa; $('ovEffect').textContent = p.effect;
    const li = (el, arr) => { el.textContent = ''; arr.forEach(t => { const e = document.createElement('li'); e.textContent = t; el.appendChild(e); }); };
    li($('ovHow'), p.how); li($('ovMist'), p.mistakes); $('ovEasy').textContent = p.easy;
    $('overlay').hidden = false;
    const ids = [p.prev || p.id, p.id], pl = App.YAnim.createPlayer($('ovFig'), ids);
    let t0 = 0;
    const loop = ts => {
      if (!t0) t0 = ts; const t = (ts - t0) / 1000, cyc = 6, u = t % cyc;
      pl.show(ids[0], ids[1], u < 0.8 ? 0 : Math.min(1, (u - 0.8) / 3));
      ovRaf = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(ovRaf); ovRaf = requestAnimationFrame(loop);
    $('ovPlay').onclick = () => { t0 = 0; };
    $('ovSpeak').onclick = () => { Sp.unlock(p.de + '. ' + p.how.join(' ')); };
    /* Probeübung: Haltedauer und Fehlerhinweise wählen, dann als geführter Mini-Ablauf starten */
    $('ovSided').textContent = p.practice && p.practice.sided ? ', beide Seiten' : '';
    const nb = () => num(st().yogaPracticeBreaths, 6);
    const drawB = () => {
      $('ovBreaths').textContent = '';
      [4, 6, 8, 12].forEach(n => { const b = document.createElement('button'); b.className = 'btn choice'; b.textContent = n + ' Atemzüge'; b.setAttribute('aria-pressed', String(n === nb())); b.onclick = () => { S.setSettings({ yogaPracticeBreaths: n }); drawB(); }; $('ovBreaths').appendChild(b); });
    };
    drawB();
    $('ovTempo').textContent = 'Atemtempo wie unter „Üben“: ein Atemzug = ' + opts().breath + ' Sekunden.';
    $('ovWatch').checked = !!st().yogaWatch;
    $('ovWatch').onchange = e => S.setSettings({ yogaWatch: e.target.checked });
    /* kein Sp.cancel() hier: cancel direkt vor speak verschluckt auf dem iPad die erste Ansage (unlock bricht selbst ab, falls nötig) */
    $('ovPractice').onclick = () => { cancelAnimationFrame(ovRaf); $('overlay').hidden = true; start(App.YPractice.build(p.id, { breaths: nb() })); };
  }
  function closePose() { cancelAnimationFrame(ovRaf); Sp.cancel(); $('overlay').hidden = true; }

  /* ---------------- Verlauf ---------------- */
  const yogaSessions = () => S.history().filter(s => s.kind === 'yoga');
  const dayKey = d => { d = new Date(d); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  function streakDays(list) {
    const days = {}; list.forEach(s => { days[dayKey(s.date)] = 1; });
    let n = 0, d = new Date(); if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
    while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  /* Monatskalender wie in der Training-App: Farbpunkt je Einheit, Tag antippen zeigt die Einheiten */
  let calMonth = null, calSel = null;
  const MONTHS = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const hhmm = d => new Date(d).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });
  function renderCalendar() {
    const days = {}; yogaSessions().forEach(s => { (days[dayKey(s.date)] = days[dayKey(s.date)] || []).push(s); });
    if (!calMonth) { calMonth = new Date(); calMonth.setDate(1); calMonth.setHours(0, 0, 0, 0); }
    $('calTitle').textContent = MONTHS[calMonth.getMonth()] + ' ' + calMonth.getFullYear();
    $('calPrev').onclick = () => { calMonth.setMonth(calMonth.getMonth() - 1); renderCalendar(); };
    $('calNext').onclick = () => { calMonth.setMonth(calMonth.getMonth() + 1); renderCalendar(); };
    const cal = $('cal'), today = dayKey(Date.now()); cal.textContent = '';
    ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach(d => { const e = document.createElement('div'); e.className = 'dow'; e.textContent = d; cal.appendChild(e); });
    const first = (calMonth.getDay() + 6) % 7, n = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 0).getDate();
    for (let i = 0; i < first; i++) { const b = document.createElement('button'); b.disabled = true; cal.appendChild(b); }
    for (let d = 1; d <= n; d++) {
      const key = dayKey(new Date(calMonth.getFullYear(), calMonth.getMonth(), d)), list = days[key] || [], b = document.createElement('button');
      b.className = (key === today ? 'today ' : '') + (key === calSel ? 'sel' : '');
      b.innerHTML = '<span>' + d + '</span><span class="dots">' + list.map(() => '<i class="dot" style="background:var(--c-yoga)"></i>').join('') + '</span>';
      b.setAttribute('aria-label', d + '. ' + MONTHS[calMonth.getMonth()] + ': ' + (list.length ? list.length + ' Einheit(en)' : 'kein Yoga'));
      b.onclick = () => { calSel = key; renderCalendar(); };
      cal.appendChild(b);
    }
    const sel = calSel ? days[calSel] || [] : null, cd = $('calDay');
    if (!sel) cd.innerHTML = '<p class="muted small">Tag antippen, um die Einheiten anzuzeigen.</p>';
    else if (!sel.length) cd.innerHTML = '<p class="muted small">' + new Date(calSel + 'T12:00').toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ': kein Yoga.</p>';
    else cd.innerHTML = '<b>' + new Date(sel[0].date).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' }) + '</b><ul>' + sel.map(s =>
      '<li><i class="dot" style="display:inline-block;background:var(--c-yoga)"></i> <b>' + hhmm(s.date) + ' · ' + (s.name || 'Yoga').replace(/</g, '&lt;') + '</b> · ' + mins(s.secs || 0) + ' Min.' + (s.completed ? '' : ' (abgebrochen)') + '</li>').join('') + '</ul>';
  }
  function renderHistory() {
    const L = yogaSessions().filter(s => s.completed), now = Date.now(), within = d => L.filter(s => now - new Date(s.date).getTime() < d * 864e5);
    $('kpis').innerHTML = [[L.length, 'Einheiten gesamt'], [within(7).length, 'letzte 7 Tage'], [within(30).length, 'letzte 30 Tage'], [Math.round(within(30).reduce((a, s) => a + (s.secs || 0), 0) / 60), 'Minuten (30 Tage)'], [streakDays(L), 'Tage in Folge']]
      .map(k => '<div class="kpi"><b>' + k[0] + '</b><span>' + k[1] + '</span></div>').join('');
    renderCalendar();
    const ul = $('histList'); ul.textContent = '';
    yogaSessions().slice().reverse().slice(0, 20).forEach(s => {
      const li = document.createElement('li'), d = new Date(s.date);
      li.innerHTML = '<b>' + d.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' }) + ' ' + d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }) + '</b> ' + (s.name || 'Yoga') + '<small>' + mins(s.secs || 0) + ' Min.' + (s.completed ? '' : ' · abgebrochen') + '</small>';
      ul.appendChild(li);
    });
    if (!ul.childElementCount) ul.innerHTML = '<li class="muted">Noch keine Einheit.</li>';
  }

  /* ---------------- Profil ---------------- */
  /** Hintergrundmusik: Modus (andere App / Ambient / Musikstücke / Aus), Lautstärke, Hörprobe (Logik in y46). */
  function musicInfo() {
    const M = App.YMusic, m = M.mode(), rec = App.YVoice && App.YVoice.available();
    $('bgm').textContent = '';
    M.MODES.forEach(x => { const b = document.createElement('button'); b.className = 'btn choice'; b.textContent = x[1]; b.setAttribute('aria-pressed', String(x[0] === m)); b.onclick = () => { M.setMode(x[0]); musicInfo(); }; $('bgm').appendChild(b); });
    const inApp = m === 'ambient' || m === 'tracks';
    $('bgmVolRow').hidden = !inApp; $('bgmTest').hidden = !inApp; $('bgmVol').value = M.volume();
    $('bgmTest').textContent = M.playing() ? '■ Musik stoppen' : '▶ Musik anhören';
    const noRec = inApp && !rec ? ' Ohne aufgenommene Stimme spricht die Gerätestimme, die auf dem iPhone/iPad die Musik kurz anhalten kann.' : '';
    $('musicInfo').textContent = m === 'extern'
      ? 'Musik zuerst in Spotify/Apple Music starten, dann hier das Yoga. Mit der Gerätestimme hält iOS diese Musik bei jeder Ansage an; mit aufgenommener Stimme läuft sie weiter. Stummmodus (Glocke im Kontrollzentrum) aus.'
      : m === 'ambient' ? 'Sanfte Klangflächen entstehen live in der App (Akkorde, ferne Glocken, leiser Wind), ohne Dateien. Bei Ansagen wird die Musik leiser. Auch im Stummmodus hörbar; andere Musik-Apps werden angehalten.' + noRec
      : m === 'tracks' ? (M.tracks() ? M.tracks() + ' Musikstück(e) in der App, sie laufen der Reihe nach. Bei Ansagen wird die Musik leiser.' + noRec
        : 'Noch keine Musikstücke vorhanden: MP3-Dateien in docs/music/ ablegen und python -I tools/make-music-list.py ausführen, dann ein neuer Commit.')
      : 'Keine Musik. Die Stimme ist auch im Stummmodus hörbar.';
  }  function renderProfile() {
    $('stats').textContent = yogaSessions().filter(s => s.completed).length + ' abgeschlossene Einheiten · Profil ' + App.Profile.label();
    $('syncBtn').textContent = App.Sync.hasToken() ? '☁ Jetzt synchronisieren' : '🔑 GitHub-Sync';
    $('speechOn').checked = Sp.isOn(); $('sound').checked = S.sound(); musicInfo();
    const sel = $('voiceSel'); sel.textContent = '';
    const v = Sp.voices(), cur = Sp.current();
    if (!v.length) { const o = document.createElement('option'); o.textContent = Sp.supported ? 'Standardstimme (keine deutsche Stimme gefunden)' : 'Sprachausgabe nicht verfügbar'; sel.appendChild(o); }
    v.forEach(x => { const o = document.createElement('option'); o.value = x.voiceURI; o.textContent = x.name.replace(/\s*\(.*\)$/, '') + ' – ' + Sp.quality(x) + ' (' + x.lang + ')'; o.selected = !!cur && cur.voiceURI === x.voiceURI; sel.appendChild(o); });
    $('rate').value = Sp.rate(); $('rateLbl').textContent = 'Sprechtempo ' + Sp.rate().toFixed(2).replace('.', ',');
    $('recRow').hidden = !App.YVoice.available(); $('recOn').checked = App.YVoice.on();
    $('voiceInfo').textContent = Sp.recorded() ? '✓ Aufgenommene Stimme aktiv (' + App.YVoice.count() + ' Ansagen). Sie mischt sich mit laufender Musik; Auswahl und Tempo unten gelten nur für die Gerätestimme.' : !Sp.supported ? '' : Sp.isNatural(cur)
      ? '✓ Natürliche Stimme aktiv: ' + cur.name + '.'
      : 'Aktiv ist eine einfache Gerätestimme (klingt hart). Natürlichere Stimme laden: Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Deutsch → „Anna“ antippen → „Anna (Premium)“ laden (ca. 300 MB, WLAN). Danach diese App ganz schließen und neu öffnen – die Stimme wird automatisch gewählt. Steht danach in der Liste keine Stimme mit „natürlich“, gibt Safari sie auf diesem Gerät nicht frei.';
  }

  /* ---------------- Bildschirm wach halten ---------------- */
  function requestWake() {
    wakeWanted = true;
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { wakeLock = w; w.addEventListener('release', () => { if (wakeLock === w) wakeLock = null; if (wakeWanted && document.visibilityState === 'visible') requestWake(); }); }, () => {}); } catch (e) { /* optional */ }
    startNoSleep();
  }
  function startNoSleep() {
    try {
      if (noSleep) { noSleep.v.play().catch(() => {}); return; }
      const c = document.createElement('canvas'); c.width = c.height = 4; if (!c.captureStream) return;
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

  /* ---------------- Einheit ---------------- */
  /** custom: fertiges Routine-Objekt (Probeübung); sonst die gewählte Einheit. */
  function start(custom) {
    routine = custom && custom.steps ? custom : sel(rid()); ro = runOpts(routine); flow = App.YFlow.build(routine, ro);
    // iOS: erster Satz muss hörbar direkt aus dem Tippen kommen -> ersten Sprachhinweis hier sprechen, im Takt dann überspringen
    const c0 = flow.blocks[0] && flow.blocks[0].cues[0];
    primed = c0 && c0.t < 0.5 ? c0.text : null;
    App.YVoice.preload([].concat.apply([], flow.blocks.map(b => b.cues.map(c => c.text))));
    if (Sp.isOn() && ro.guide !== 'still') Sp.unlock(primed || routine.name);
    App.Audio.setEnabled(S.sound()); App.Audio.unlock(); App.Audio.setVolume(1);
    App.YMusic.setMuted(false); App.YMusic.stop(); App.YMusic.start(); musicBtn(); voiceBtn();   // Hintergrundmusik in der App (nur bei Modus Ambient/Musikstücke)
    player = App.YAnim.createPlayer($('fig'), routine.steps.map(s => s.p));
    rec = { id: 'y' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date: new Date().toISOString(), kind: 'yoga', routine: routine.id, name: routine.name, completed: false, secs: 0 };
    show('train'); requestWake(); runFrom(0); $('pauseBtn').textContent = 'Pause';
  }
  function runFrom(i) {
    if (timer) timer.stop();
    base = i; fired = 0;
    timer = App.Timer(flow.blocks.slice(i), { onTick: tick, onBlockStart: blockStart, onFinish: finish });
    timer.start();
  }
  /** Beginn der Haltung n (Block-Index) – für Vor/Zurück. */
  function stepStart(n) { for (let i = 0; i < flow.blocks.length; i++) if (flow.blocks[i].step === n) return i; return flow.blocks.length - 1; }
  const curBlock = () => flow.blocks[base + (timer ? timer.state().index : 0)];
  function blockStart(b) {
    fired = 0;
    if (!resumed && (b.kind === 'intro' || (b.kind !== 'outro' && b.step === 0 && b.kind !== 'move'))) App.Audio.play('double');
    if (!resumed && b.kind === 'outro') App.Audio.play('finish');
    renderStep(b);
  }
  function renderStep(b) {
    const steps = flow.steps, i = Math.max(0, Math.min(steps.length - 1, b.step)), s = steps[i], P = D.byId[s.p];
    const showP = b.kind === 'move' ? P : b.kind === 'outro' ? D.byId[steps[steps.length - 1].p] : P;
    $('tName').textContent = showP.de + (s.side && b.kind !== 'outro' ? ' – ' + s.side + ' ' : '').replace(/ $/, '');
    $('tSa').textContent = showP.sa;
    $('tProgress').textContent = b.kind === 'intro' ? 'Einstimmen' : b.kind === 'outro' ? 'Nachspüren' : 'Haltung ' + (i + 1) + ' / ' + steps.length;
    const nx = steps[i + 1]; $('tNext').textContent = b.kind === 'outro' ? '' : nx ? 'Danach: ' + D.byId[nx.p].de + (nx.side ? ' (' + nx.side + ')' : '') : 'Danach: Ende';
    if (b.kind === 'intro') $('tSay').textContent = routine.intro; else if (b.kind === 'outro') $('tSay').textContent = routine.outro;
    else if (b.kind === 'move' || (b.cues[0] && b.cues[0].t < 1)) $('tSay').textContent = ro.guide === 'still' ? '' : (s.say || P.say);
  }
  function tick(s) {
    const b = s.block, m = s.motion;
    player.show(m.from, m.to, m.k);
    const done = flow.blocks.slice(0, base + s.index).reduce((a, x) => a + x.duration, 0) + s.elapsed;
    $('barFg').style.width = (100 * done / flow.total).toFixed(1) + '%';
    $('tTotal').textContent = 'noch ' + fmt(flow.total - done);
    rec.secs = Math.round(done);
    // Atemanzeige: einatmen = Kreis wächst, ausatmen = schrumpft. Läuft durchgehend nach der Gesamtzeit
    // (y50 legt alle Blöcke auf den Atemtakt), also ohne Neustart oder Pause bei Übergängen.
    const br = ro.breath, ph = (done % br) / br, inh = ph < 0.45, k = inh ? ph / 0.45 : 1 - (ph - 0.45) / 0.55;
    const bs = (0.55 + 0.45 * k).toFixed(2);
    $('breathDot').style.setProperty('--bs', bs); $('fig').style.setProperty('--bs', bs); $('breathTxt').textContent = inh ? 'ein' : 'aus';
    $('breathDot').dataset.b = inh ? 'in' : 'out';
    // Sprachhinweise nach Zeit abarbeiten
    while (fired < b.cues.length && b.cues[fired].t <= s.elapsed) {
      const c = b.cues[fired++];
      if (!c.low && ro.guide !== 'still') App.YMusic.duck(App.YFlow.speechSecs(c.text));   // Musik leiser, solange gesprochen wird
      if (primed && c.text === primed) primed = null; else Sp.speak(c.text, { low: !!c.low, cut: !!c.cut });
      if (!c.low && b.kind !== 'intro' && b.kind !== 'outro' && ro.guide !== 'still') $('tSay').textContent = c.text;
    }
  }
  function finish() {
    releaseWake(); document.body.classList.remove('night'); App.YMusic.stop();
    rec.completed = true; rec.secs = Math.round(flow.total); S.addSession(rec);
    $('dTitle').textContent = 'Namaste 🙏'; $('dText').textContent = routine.name + ' · ' + mins(rec.secs) + ' Minuten geschafft.';
    show('done'); if (App.Sync.hasToken()) App.Sync.sync();
  }
  function stop() {
    if (!confirm('Einheit beenden?')) return;
    timer.stop(); Sp.cancel(); App.YMusic.stop(); releaseWake(); document.body.classList.remove('night');
    if (rec.secs > 60) S.addSession(rec);
    show('home'); renderHome(); setTab(routine && routine.practice ? 'lernen' : 'ueben');
  }
  function jump(dir) {
    const b = curBlock(), n = Math.max(0, Math.min(flow.steps.length, (b.step < 0 ? -1 : b.step) + dir));
    Sp.cancel();
    runFrom(dir < 0 && b.step >= 0 && timer.state().elapsed > 6 && b.kind === 'hold' ? stepStart(b.step) : n >= flow.steps.length ? flow.blocks.length - 1 : stepStart(Math.max(0, n)));
  }

  /** Knopf „Stimme“: zeigt die Sprachanleitung der laufenden Einheit (Voll → Kurz → Still → Voll …). */
  const GUIDE_ICON = { voll: '🔊', kurz: '🔉', still: '🔇' };
  function voiceBtn() { const g = GUIDES.filter(x => x[0] === ro.guide)[0] || GUIDES[0]; $('voiceBtn').textContent = GUIDE_ICON[g[0]] + ' ' + g[1]; }
  /** Sprachanleitung während der Einheit wechseln (gilt nur für diese Einheit; die Einstellung bleibt). Der Ablauf wird mit der
      neuen Anleitung neu aufgebaut und an derselben Stelle der aktuellen Haltung fortgesetzt, ohne Gong und ohne die Ansagen zu wiederholen. */
  function setGuide(g) {
    if (!flow || !timer) return;
    const was = timer.isRunning(), cb = curBlock(), e = timer.state().elapsed;
    Sp.cancel(); ro = Object.assign({}, ro, { guide: g }); voiceBtn();
    flow = App.YFlow.build(routine, ro);
    let j = flow.blocks.findIndex(b => b.step === cb.step && b.kind === cb.kind); if (j < 0) j = stepStart(Math.max(0, cb.step));
    App.YVoice.preload([].concat.apply([], flow.blocks.map(b => b.cues.map(c => c.text))));
    timer.stop(); base = j; fired = 0; resumed = true;
    timer = App.Timer(flow.blocks.slice(j), { onTick: tick, onBlockStart: blockStart, onFinish: finish });
    timer.start();
    resumed = false; fired = flow.blocks[j].cues.filter(c => c.t <= e).length;   // bereits Gesprochenes nicht wiederholen
    timer.advance(e);
    if (!was) { timer.pause(); }
    if (g !== 'still' && Sp.isOn()) Sp.unlock(g === 'voll' ? 'Ausführliche Anleitung' : 'Kurze Anleitung');
  }
  let resumed = false;

  /** Knopf „Musik“ während der Einheit: nur sichtbar, wenn die Musik in der App läuft (Ambient/Musikstücke). */
  function musicBtn() { const M = App.YMusic, b = $('musicBtn'); b.hidden = !M.inApp(); b.textContent = M.muted() ? '🔇 Musik aus' : '🎵 Musik an'; }

  /* ---------------- Start der App ---------------- */
  function init() {
    D.POSES.forEach(p => { /* Daten sind beim Laden aufgelöst */ });
    document.querySelectorAll('#tabbar button').forEach(b => { b.onclick = () => setTab(b.dataset.tab); });
    $('start').onclick = start;
    $('pauseBtn').onclick = () => { if (timer.isRunning()) { timer.pause(); Sp.pause(); App.YMusic.pause(); $('pauseBtn').textContent = 'Weiter'; } else { timer.start(); Sp.resume(); App.YMusic.resume(); $('pauseBtn').textContent = 'Pause'; } };
    $('skipBtn').onclick = () => jump(1); $('backBtn').onclick = () => jump(-1);
    $('stopBtn').onclick = stop;
    $('nightBtn').onclick = () => { const on = document.body.classList.toggle('night'); $('nightBtn').textContent = on ? '☀ Hell' : '🌙 Dunkel'; };
    $('voiceBtn').onclick = () => { const i = GUIDES.findIndex(g => g[0] === ro.guide); setGuide(GUIDES[(i + 1) % GUIDES.length][0]); };
    $('musicBtn').onclick = () => {
      const M = App.YMusic; M.setMuted(!M.muted());
      if (!M.muted() && timer.isRunning()) { App.Audio.unlock(); M.start(); }
      musicBtn();
    };
    $('dHome').onclick =() => { show('home'); renderHome(); setTab(routine && routine.practice ? 'lernen' : 'ueben'); };
    $('ovClose').onclick = closePose;
    $('overlay').onclick = e => { if (e.target === $('overlay')) closePose(); };
    $('speechOn').onchange = e => Sp.setOn(e.target.checked);
    $('sound').onchange = e => S.setSound(e.target.checked);
    $('bgmVol').oninput = e => App.YMusic.setVolume(e.target.value);
    $('bgmTest').onclick = () => { const M = App.YMusic; if (M.playing()) M.stop(); else { App.Audio.unlock(); M.start(); } musicInfo(); };
    $('recOn').onchange = e => { App.YVoice.setOn(e.target.checked); renderProfile(); };
    $('voiceSel').onchange = e => { Sp.setVoice(e.target.value); Sp.unlock(App.YVoice.EXTRA.sample); };
    $('rate').oninput = e => { Sp.setRate(e.target.value); $('rateLbl').textContent = 'Sprechtempo ' + (+e.target.value).toFixed(2).replace('.', ','); };
    $('voiceTest').onclick = () => {
      Sp.unlock(App.YVoice.EXTRA.test);
      $('voiceInfo').textContent = 'Test läuft …';
      setTimeout(() => { $('voiceInfo').textContent = Sp.status() + '. Kein Ton? Lautstärke prüfen und den Stummmodus im Kontrollzentrum (Glocke) ausschalten; fehlt die Stimme: Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Deutsch, Stimme laden.'; }, 2500);
    };
    if (Sp.supported) { try { window.speechSynthesis.addEventListener('voiceschanged', () => { if (!$('tab-profil').hidden) renderProfile(); }); } catch (e) { /* ignorieren */ } }
    $('syncBtn').onclick = function () {
      if (!App.Sync.hasToken()) { const t = prompt('GitHub Fine-grained Token (Contents: Read & Write für Repo ' + App.Config.github.repo + ') – gleicher Token wie in der Training-App:', ''); if (!t) return; App.Sync.setToken(t.trim()); }
      App.Sync.sync().then(() => { renderHome(); renderProfile(); });
    };
    $('profileBtn').onclick = function () {
      const n = prompt('Profilname (z. B. Lois). Aktuell: ' + App.Profile.label(), App.Profile.name());
      if (n === null) return;
      if (n.trim() && !App.Profile.slugOf(n)) { alert('Bitte Buchstaben oder Ziffern verwenden.'); return; }
      App.Profile.set(n); location.reload();
    };
    $('profileBtn2').onclick = () => $('profileBtn').onclick();
    $('exportBtn').onclick = function () { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([S.exportJson()], { type: 'application/json' })); a.download = 'yoga-fortschritt.json'; a.click(); };
    $('importFile').onchange = function (e) { const f = e.target.files[0]; if (!f) return; f.text().then(t => { S.importJson(t); renderHome(); renderProfile(); }).catch(err => alert('Import fehlgeschlagen: ' + err.message)); };
    App.Sync.onStatus(s => { $('syncInfo').textContent = s.text; });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (timer && !timer.isFinished() && !$('train').hidden) requestWake(); else if (App.Sync.hasToken() && !$('home').hidden) App.Sync.sync().then(renderHome);
    });
    renderHome(); setTab(curTab());
    if (App.Sync.hasToken()) App.Sync.sync().then(renderHome);
  }
  return { init: init, compose: compose };
})();
