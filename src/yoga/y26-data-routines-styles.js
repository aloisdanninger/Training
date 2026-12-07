/* ==========================================================================
   y26-data-routines-styles.js  –  Yoga: Abläufe nach Stil (Vinyasa, Hatha, Sivananda)
   Schritt-Felder wie y25, zusätzlich (y50): tips (eigene Hinweise), free (eigener Atemrhythmus, z. B. Atemübungen).
   range: [min, max] Minuten in Standardlänge (Selbsttest).
   parts: [{id, name, steps}] – Übungsauswahl: einzelne Teile lassen sich abwählen (y70 compose()).
          Jeder Teil beginnt mit einer vollständigen Ansage, damit er auch ohne die vorigen Teile funktioniert.
   ========================================================================== */
(function () {
  const fl = (p, say, side) => ({ p: p, b: 0, m: 1, say: say, side: side });

  /* ---------------- Vinyasa: Sonnengruß A, fließend, eine Bewegung pro Atemzug ---------------- */
  function sunA(first) {
    return [
      fl('arme-hoch', first ? 'Einatmen: die Arme in einem großen Bogen nach oben.' : 'Einatmen: Arme hoch.'),
      fl('vorbeuge', first ? 'Ausatmen: aus der Hüfte nach vorn beugen, die Knie weich.' : 'Ausatmen: Vorbeuge.'),
      fl('halbe-vorbeuge', first ? 'Einatmen: Hände an die Schienbeine, der Rücken wird lang.' : 'Einatmen: halbe Vorbeuge.'),
      fl('brett', first ? 'Hände zum Boden, die Füße nach hinten ins Brett.' : 'Brett.'),
      fl('chaturanga', first ? 'Ausatmen: die Ellbogen nah am Körper beugen und tief sinken. Gern mit den Knien am Boden.' : 'Ausatmen: tief sinken.'),
      fl('kobra', first ? 'Einatmen: die Brust nach vorn oben in die Kobra.' : 'Einatmen: Kobra.'),
      { p: 'hund', b: 5, say: first ? 'Ausatmen: die Zehen aufstellen und die Hüfte nach oben und hinten schieben. Der herabschauende Hund. Bleib hier fünf Atemzüge.' : 'Ausatmen: Hund. Fünf Atemzüge.' },
      fl('halbe-vorbeuge', first ? 'Geh mit den Füßen zu den Händen. Einatmen: der Rücken wird lang.' : 'Füße zu den Händen, Einatmen: lang.'),
      fl('vorbeuge', 'Ausatmen: Vorbeuge.'),
      fl('arme-hoch', first ? 'Einatmen: mit langem Rücken aufrichten, die Arme nach oben.' : 'Einatmen: aufrichten, Arme hoch.'),
      fl('berg', 'Ausatmen: die Arme sinken. Berghaltung.')
    ];
  }
  const vinyasa = (who) => [
    fl('brett', 'Hände zum Boden, die Füße nach hinten ins Brett.'),
    fl('chaturanga', 'Ausatmen: tief sinken.'),
    fl('kobra', 'Einatmen: Kobra.'),
    { p: 'hund', b: 3, say: 'Ausatmen: Hund.' + (who ? ' ' + who : '') }
  ];
  function standingSide(side, other) {
    const S = side === 'rechts' ? 'rechten' : 'linken';
    return [
      { p: 'krieger1', b: 5, side: side, say: 'Setze den ' + S + ' Fuß mit einem großen Schritt zwischen die Hände. Die hintere Ferse sinkt zum Boden. Mit dem Einatmen richte dich auf in Krieger eins, die Arme nach oben.' },
      { p: 'krieger2', b: 5, side: side, say: 'Öffne Becken und Brust zur Seite. Die Arme sinken auf Schulterhöhe. Krieger zwei. Der Blick geht über die vordere Hand.' },
      { p: 'dreieck', b: 5, side: side, say: 'Strecke das vordere Bein. Schiebe den Oberkörper weit nach vorn und lass ihn zur Seite sinken. Das Dreieck. Die untere Hand am Schienbein, der obere Arm zur Decke.' }
    ].concat(vinyasa(other ? 'Gleich die andere Seite.' : ''));
  }

  const VINYASA = { id: 'vinyasa', name: 'Vinyasa Flow', icon: '🌊', kind: 'vinyasa', level: 'fließend, kräftigend', range: [14, 24],
    desc: 'Bewegung im Rhythmus des Atems: drei Sonnengrüße, Krieger I, Krieger II und Dreieck verbunden durch kurze Vinyasas, Baum, dann ruhiges Ausklingen am Boden.',
    intro: 'Willkommen zum Vinyasa Flow. Hier verbindest du jede Bewegung mit einem Atemzug. Geh in deinem Tempo, die Knie dürfen jederzeit am Boden bleiben. Stell dich an das vordere Ende der Matte.',
    outro: 'Der Flow ist zu Ende. Bleib noch liegen und spüre, wie die Energie in deinem Körper nachklingt. Namaste.',
    steps: [{ p: 'berg', b: 4, say: 'Berghaltung. Die Füße stehen hüftbreit, der Atem fließt ruhig durch die Nase. Spüre den Boden unter dir.' }]
      .concat(sunA(true), sunA(false), sunA(false), [
        { p: 'vorbeuge', b: 0, m: 1, say: 'Ausatmen: Vorbeuge.' },
        { p: 'brett', b: 0, m: 1, say: 'Hände zum Boden, die Füße nach hinten ins Brett.' },
        { p: 'hund', b: 3, say: 'Schiebe die Hüfte nach oben in den Hund.' }
      ], standingSide('rechts', true), standingSide('links', false), [
        { p: 'vorbeuge', b: 3, say: 'Geh mit kleinen Schritten zu den Händen und lass dich in die Vorbeuge hängen.' },
        { p: 'berg', b: 2, say: 'Rolle dich Wirbel für Wirbel auf in die Berghaltung.' },
        { p: 'baum', b: 6, side: 'rechts', say: 'Baum. Das Gewicht kommt auf das linke Bein, den rechten Fuß setzt du innen an Wade oder Oberschenkel. Die Hände vor der Brust.' },
        { p: 'berg', b: 1, say: 'Fuß absetzen.' },
        { p: 'baum', b: 6, side: 'links', say: 'Jetzt die andere Seite. Das Gewicht auf das rechte Bein, den linken Fuß innen an Wade oder Oberschenkel.' },
        { p: 'stockhaltung', b: 2, say: 'Komm langsam zum Sitzen. Strecke die Beine lang nach vorn.' },
        { p: 'sitz-vorbeuge', b: 8, say: 'Mit dem Einatmen wird der Rücken lang, mit dem Ausatmen beugst du dich aus der Hüfte nach vorn über die Beine.' },
        { p: 'drehsitz', b: 5, side: 'rechts', say: 'Komm hoch. Stelle das rechte Knie auf, den Fuß außen neben das linke Knie, und drehe dich mit dem Ausatmen nach rechts.' },
        { p: 'drehsitz', b: 5, side: 'links', say: 'Zur Mitte, Beine wechseln. Das linke Knie aufstellen und mit dem Ausatmen nach links drehen.' },
        { p: 'bruecke', b: 5, say: 'Leg dich auf den Rücken, stelle die Füße hüftbreit auf. Mit dem Einatmen hebe das Becken in die Brücke.' },
        { p: 'knie-brust', b: 4, say: 'Rolle langsam ab und zieh die Knie zur Brust.' },
        { p: 'savasana', b: 15, say: 'Strecke die Beine aus und lass dich ganz in den Boden sinken. Schließe die Augen. Endentspannung.' }
      ]) };

  /* ---------------- Hatha: langsam, längeres Halten ---------------- */
  /* Katze/Kuh ist eine gemeinsame Übung: nur einmal ansagen, die Wechsel folgen dem Atem (mute = keine eigene Ansage) */
  const catcow = n => { const a = []; for (let i = 0; i < n; i++) { a.push(i ? { p: 'kuh', b: 0, m: 1, mute: true } : { p: 'kuh', b: 0, m: 1, sayShort: 'Katze und Kuh.', say: 'Katze und Kuh im Wechsel. Mit dem Einatmen sinkt der Bauch und die Brust öffnet sich, mit dem Ausatmen rundet sich der Rücken.' }); a.push({ p: 'katze', b: 0, m: 1, mute: true }); } return a; };
  const HATHA = { id: 'hatha', name: 'Hatha – Ruhig und klar', icon: '🪷', kind: 'hatha', level: 'langsam, ausgewogen', range: [14, 24],
    desc: 'Klassische Haltungen in Ruhe gehalten: Ankommen im Sitz, Vierfüßler, Hund, Krieger II, Dreieck, Baum, Kobra und Heuschrecke, Vorbeuge, Drehsitz und Entspannung.',
    intro: 'Willkommen zur Hatha-Einheit. Wir nehmen uns Zeit für jede Haltung und halten sie mit ruhigem Atem. Setz dich bequem auf die Matte.',
    outro: 'Die Einheit ist zu Ende. Nimm dir noch einen Moment, bevor du langsam aufstehst. Namaste.',
    steps: [
      { p: 'schneidersitz', b: 8, say: 'Setz dich bequem in den Schneidersitz. Richte die Wirbelsäule auf und schließe die Augen. Lass den Atem ruhig durch die Nase fließen und komm an.' },
      { p: 'tisch', b: 2, say: 'Komm in den Vierfüßlerstand. Die Hände unter den Schultern, die Knie unter den Hüften.' }
    ].concat(catcow(4), [
      { p: 'hund', b: 6, say: 'Stelle die Zehen auf und schiebe die Hüfte nach oben und hinten in den Hund. Die Knie dürfen gebeugt bleiben.' },
      { p: 'vorbeuge', b: 5, say: 'Geh mit kleinen Schritten zu den Händen nach vorn und lass dich in die Vorbeuge hängen.' },
      { p: 'berg', b: 4, say: 'Rolle dich Wirbel für Wirbel auf. Berghaltung. Spüre deine Füße am Boden.' },
      { p: 'krieger2', b: 6, side: 'rechts', say: 'Mach mit dem linken Bein einen weiten Schritt nach hinten, der linke Fuß quer. Beuge das rechte Knie und breite die Arme aus. Krieger zwei.' },
      { p: 'dreieck', b: 6, side: 'rechts', say: 'Strecke das rechte Bein. Schiebe den Oberkörper nach vorn und lass ihn zur Seite sinken in das Dreieck.' },
      { p: 'berg', b: 2, say: 'Mit dem Einatmen komm hoch und setze die Füße zusammen.' },
      { p: 'krieger2', b: 6, side: 'links', say: 'Jetzt die andere Seite. Das rechte Bein weit nach hinten, der rechte Fuß quer. Beuge das linke Knie und breite die Arme aus.' },
      { p: 'dreieck', b: 6, side: 'links', say: 'Strecke das linke Bein und lass den Oberkörper zur Seite sinken in das Dreieck.' },
      { p: 'berg', b: 2, say: 'Komm hoch und setze die Füße zusammen.' },
      { p: 'baum', b: 6, side: 'rechts', say: 'Baum. Das Gewicht auf das linke Bein, der rechte Fuß innen an Wade oder Oberschenkel. Die Hände vor der Brust.' },
      { p: 'baum', b: 6, side: 'links', say: 'Wechsel. Das Gewicht auf das rechte Bein, der linke Fuß innen an Wade oder Oberschenkel.' },
      { p: 'tisch', b: 2, say: 'Komm langsam auf die Matte in den Vierfüßlerstand.' },
      { p: 'bauchlage', b: 3, say: 'Leg dich auf den Bauch, die Stirn auf den Händen.' },
      { p: 'kobra', b: 5, say: 'Stelle die Hände neben die Brust. Mit dem Einatmen hebe Kopf und Brust in die Kobra. Das Becken bleibt am Boden.' },
      { p: 'bauchlage', b: 3, say: 'Mit dem Ausatmen ablegen und ruhen.' },
      { p: 'heuschrecke', b: 4, say: 'Die Arme neben den Körper, das Kinn am Boden. Mit dem Einatmen hebe die gestreckten Beine. Die Heuschrecke.' },
      { p: 'kind', b: 5, say: 'Lege die Beine ab und drück dich zurück in die Kindhaltung.' },
      { p: 'stockhaltung', b: 3, say: 'Komm zum Sitzen und strecke die Beine lang nach vorn.' },
      { p: 'sitz-vorbeuge', b: 8, say: 'Mit dem Ausatmen beuge dich aus der Hüfte nach vorn über die Beine. Lass los, ohne zu ziehen.' },
      { p: 'drehsitz', b: 6, side: 'rechts', say: 'Richte dich auf. Das rechte Knie aufstellen, der Fuß außen neben das linke Knie. Mit dem Ausatmen nach rechts drehen.' },
      { p: 'drehsitz', b: 6, side: 'links', say: 'Zur Mitte und wechseln. Das linke Knie aufstellen und nach links drehen.' },
      { p: 'bruecke', b: 6, say: 'Leg dich auf den Rücken und stelle die Füße auf. Mit dem Einatmen hebe das Becken in die Brücke.' },
      { p: 'knie-brust', b: 4, say: 'Rolle ab und zieh die Knie zur Brust.' },
      { p: 'savasana', b: 20, say: 'Strecke dich lang aus. Endentspannung. Lass den Atem frei fließen und jeden Muskel los.' }
    ]) };

  /* ---------------- Sivananda: zwölf Grundstellungen in fester Reihenfolge, Teile abwählbar ---------------- */
  const wechsel = n => { const t = [[1, 'Schließe mit dem rechten Daumen das rechte Nasenloch. Atme links ein … schließe links mit dem Ringfinger, öffne rechts und atme rechts aus.']]; for (let i = 3; i < n - 1; i += 2) t.push([i, i % 4 === 3 ? 'Rechts ein … links aus.' : 'Links ein … rechts aus.']); return t; };
  const relax = [[2, 'Spüre deine Füße und Beine. Lass sie schwer werden.'], [6, 'Lass Becken und Bauch los. Der Atem fließt von allein.'], [10, 'Lass den Rücken in den Boden sinken. Die Schultern werden weich.'],
    [14, 'Arme und Hände sind schwer und warm.'], [18, 'Lass den Kiefer los, die Zunge, die Augen, die Stirn.'], [24, 'Dein ganzer Körper ruht. Du beobachtest nur noch den Atem.'], [34, 'Bleib in dieser Stille.']];
  function sunS(side, first) {
    const S = side === 'rechts' ? 'rechte' : 'linke';
    return [
      { p: 'gebet', b: 1, say: first ? 'Stell dich aufrecht hin und bring die Hände vor der Brust zusammen.' : 'Hände vor der Brust.' },
      fl('arme-hoch', first ? 'Einatmen: die Arme nach oben strecken.' : 'Einatmen: Arme hoch.'),
      fl('vorbeuge', first ? 'Ausatmen: nach vorn beugen, die Hände neben die Füße.' : 'Ausatmen: Vorbeuge.'),
      fl('ausfall-haende', first ? 'Einatmen: das ' + S + ' Bein weit nach hinten, das Knie ab, der Blick nach vorn.' : 'Einatmen: das ' + S + ' Bein nach hinten.', side),
      fl('brett', 'Atem anhalten: auch das andere Bein nach hinten ins Brett.'),
      fl('acht-punkte', first ? 'Ausatmen: Knie, Brust und Kinn sinken zum Boden.' : 'Ausatmen: Knie, Brust, Kinn.'),
      fl('kobra', 'Einatmen: Kobra.'),
      { p: 'hund', b: 2, say: first ? 'Ausatmen: die Hüfte nach oben in den Hund.' : 'Ausatmen: Hund.' },
      fl('ausfall-haende', 'Einatmen: das ' + S + ' Bein nach vorn zwischen die Hände.', side),
      fl('vorbeuge', 'Ausatmen: das andere Bein dazu, Vorbeuge.'),
      fl('arme-hoch', 'Einatmen: aufrichten, die Arme nach oben.'),
      fl('gebet', 'Ausatmen: die Hände zurück vor die Brust.')
    ];
  }
  const PARTS = [
    { id: 'anfang', name: 'Anfangsentspannung', steps: [
      { p: 'savasana', b: 12, say: 'Leg dich auf den Rücken, die Beine etwas geöffnet, die Arme neben dem Körper. Schließe die Augen und komm an. Lass den Atem ruhig werden.' }] },
    { id: 'atem', name: 'Atemübungen', steps: [
      { p: 'schneidersitz', b: 3, say: 'Setz dich aufrecht in den Schneidersitz. Die Hände ruhen auf den Knien.' },
      { p: 'schneidersitz', b: 10, fixed: true, free: true, say: 'Kapalabhati, die Schnellatmung. Atme kurz und kräftig durch die Nase aus, der Bauch zieht dabei nach innen. Das Einatmen geschieht von allein. Beginne langsam.',
        tips: [[3, 'Ausatmen, ausatmen, ausatmen … in deinem Tempo.'], [6, 'Atme jetzt tief ein … und halte den Atem kurz an.'], [8, 'Atme langsam aus und atme normal weiter.']] },
      { p: 'schneidersitz', b: 10, fixed: true, free: true, say: 'Zweite Runde Kapalabhati. Kurz und kräftig ausatmen, das Einatmen kommt von allein.',
        tips: [[3, 'Bleib gleichmäßig.'], [6, 'Atme tief ein … und halte den Atem an.'], [8, 'Langsam ausatmen.']] },
      { p: 'schneidersitz', b: 20, fixed: true, free: true, say: 'Wechselatmung. Die rechte Hand formt das Vishnu Mudra: Zeige- und Mittelfinger sind eingerollt.', tips: wechsel(20) },
      { p: 'schneidersitz', b: 3, say: 'Lass die Hand sinken und spüre nach.' }] },
    { id: 'sonne', name: 'Sonnengruß', steps: sunS('rechts', true).concat(sunS('links', false), [
      { p: 'savasana', b: 4, say: 'Leg dich auf den Rücken und ruhe einen Moment.' }]) },
    { id: 'delfin', name: 'Delfin (statt Kopfstand)', steps: [
      { p: 'kind', b: 3, say: 'Komm in die Kindhaltung.' },
      { p: 'delfin', b: 8, say: 'Komm auf die Unterarme, die Ellbogen schulterbreit, die Hände gefaltet. Stelle die Zehen auf und schiebe die Hüfte nach oben. Der Delfin bereitet den Kopfstand vor.' },
      { p: 'kind', b: 5, say: 'Setze die Knie ab und ruhe in der Kindhaltung.' }] },
    { id: 'schulter', name: 'Schulterstand, Pflug, Fisch', steps: [
      { p: 'savasana', b: 2, say: 'Leg dich auf den Rücken.' },
      { p: 'schulterstand', b: 12, say: 'Heb die Beine und das Becken, stütze den Rücken mit den Händen und strecke die Beine zur Decke. Der Schulterstand.' },
      { p: 'pflug', b: 8, say: 'Lass die gestreckten Beine langsam über den Kopf sinken. Der Pflug.' },
      { p: 'savasana', b: 3, say: 'Rolle langsam Wirbel für Wirbel ab und strecke die Beine aus.' },
      { p: 'fisch', b: 8, say: 'Die Hände unter das Gesäß, auf die Unterarme stützen und die Brust heben. Der Kopf sinkt sanft nach hinten. Der Fisch.' },
      { p: 'savasana', b: 3, say: 'Leg dich ab und entspanne.' }] },
    { id: 'vorbeuge', name: 'Sitzende Vorbeuge', steps: [
      { p: 'stockhaltung', b: 3, say: 'Komm hoch zum Sitzen und strecke die Beine lang nach vorn.' },
      { p: 'sitz-vorbeuge', b: 12, say: 'Mit dem Einatmen die Arme heben, mit dem Ausatmen aus der Hüfte nach vorn beugen. Die sitzende Vorbeuge.' },
      { p: 'stockhaltung', b: 2, say: 'Richte dich langsam auf.' }] },
    { id: 'bauch', name: 'Kobra, Heuschrecke, Bogen', steps: [
      { p: 'bauchlage', b: 3, say: 'Leg dich auf den Bauch, die Stirn auf den Händen.' },
      { p: 'kobra', b: 6, say: 'Die Hände neben die Brust. Mit dem Einatmen Kopf und Brust heben. Die Kobra.' },
      { p: 'bauchlage', b: 3, say: 'Ablegen und ruhen.' },
      { p: 'heuschrecke', b: 5, say: 'Die Arme unter den Körper oder neben den Körper. Mit dem Einatmen die Beine heben. Die Heuschrecke.' },
      { p: 'bauchlage', b: 3, say: 'Ablegen und ruhen.' },
      { p: 'bogen', b: 5, say: 'Beuge die Knie und fasse die Fußgelenke. Mit dem Einatmen Brust und Oberschenkel heben. Der Bogen.' },
      { p: 'kind', b: 5, say: 'Löse die Hände und ruhe in der Kindhaltung.' }] },
    { id: 'drehsitz', name: 'Drehsitz', steps: [
      { p: 'stockhaltung', b: 2, say: 'Komm zum Sitzen, die Beine lang nach vorn.' },
      { p: 'drehsitz', b: 8, side: 'rechts', say: 'Das rechte Knie aufstellen, den Fuß außen neben das linke Knie. Mit dem Ausatmen nach rechts drehen. Der Drehsitz.' },
      { p: 'drehsitz', b: 8, side: 'links', say: 'Zur Mitte und wechseln. Das linke Knie aufstellen und nach links drehen.' }] },
    { id: 'kraehe', name: 'Krähe', steps: [
      { p: 'hocke', b: 3, say: 'Komm in die Hocke, die Hände vor dir am Boden.' },
      { p: 'kraehe', b: 5, say: 'Die Knie an die Oberarme, das Gewicht nach vorn, und wenn es geht, die Füße anheben. Die Krähe.' },
      { p: 'kind', b: 4, say: 'Setze die Füße ab und ruhe in der Kindhaltung.' }] },
    { id: 'stehen', name: 'Stehende Vorbeuge, Dreieck', steps: [
      { p: 'berg', b: 3, say: 'Stell dich aufrecht hin, die Füße zusammen.' },
      { p: 'vorbeuge', b: 8, say: 'Mit dem Einatmen die Arme heben, mit dem Ausatmen aus der Hüfte nach vorn beugen. Die stehende Vorbeuge.' },
      { p: 'berg', b: 2, say: 'Rolle dich langsam auf.' },
      { p: 'dreieck', b: 6, side: 'rechts', say: 'Grätsche die Beine weit, der rechte Fuß zeigt nach vorn. Schiebe den Oberkörper nach rechts und lass ihn zur Seite sinken. Das Dreieck.' },
      { p: 'berg', b: 2, say: 'Komm hoch.' },
      { p: 'dreieck', b: 6, side: 'links', say: 'Jetzt der linke Fuß nach vorn, und zur linken Seite sinken.' },
      { p: 'berg', b: 2, say: 'Komm hoch und setze die Füße zusammen.' }] },
    { id: 'ende', name: 'Endentspannung', steps: [
      { p: 'savasana', b: 40, fixed: true, free: true, say: 'Leg dich auf den Rücken zur Endentspannung. Schließe die Augen. Lass deinen Körper ganz schwer werden.', tips: relax }] }
  ];
  const SIVANANDA = { id: 'sivananda', name: 'Sivananda – Die zwölf Grundstellungen', icon: '🕉️', kind: 'sivananda', level: 'klassisch, mit Atemübungen', range: [25, 50],
    desc: 'Die klassische Reihe: Entspannung, Atemübungen, Sonnengruß, Delfin, Schulterstand, Pflug, Fisch, Vorbeuge, Kobra, Heuschrecke, Bogen, Drehsitz, Krähe, Dreieck, Endentspannung. Teile lassen sich abwählen.',
    intro: 'Willkommen zur Sivananda-Einheit. Wir folgen der klassischen Reihe mit Ruhepausen zwischen den Haltungen. Atme durch die Nase und geh nie über deine Grenze.',
    outro: 'Die Einheit ist zu Ende. Bewege langsam Finger und Zehen, strecke dich und komm über die rechte Seite hoch. Om Shanti.',
    parts: PARTS, steps: [].concat.apply([], PARTS.map(p => p.steps)) };

  App.YData.ROUTINES.push(VINYASA, HATHA, SIVANANDA);
})();
