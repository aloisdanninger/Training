/* ==========================================================================
   y25-data-routines.js  –  Yoga: feste Abläufe (Daten)
   Schritt:  { p: Haltungs-Id, b: Atemzüge im Halten, m: Übergang in Atemzügen (optional),
               say: eigener gesprochener Text (optional, sonst Text der Haltung), side: 'rechts'|'links' (optional) }
   b = 0 und m = 0.5 ergibt eine fließende Bewegung (Katze/Kuh) ohne Halten.
   Länge der Einheit: Atemzüge werden mit dem Faktor (Kurz/Standard/Lang) skaliert (min. 2, fließende Schritte bleiben).
   ========================================================================== */
App.YData.ROUTINES = (function () {
  /* Fließende Bewegung: ein voller Atemzug je Haltung, damit die Ansage ausgesprochen wird (sie wird beim Wechsel abgeschnitten) und der Wechsel nicht hetzt */
  const flow = (p, say) => say ? { p: p, b: 0, m: 1, say: say, sayShort: 'Katze und Kuh.' } : { p: p, b: 0, m: 1, mute: true };
  /* Katze/Kuh ist eine gemeinsame Übung: nur einmal am Anfang ansagen, die Wechsel folgen dem Atem ohne weitere Ansage */
  const catcow = n => { const a = []; for (let i = 0; i < n; i++) { a.push(flow('kuh', i === 0 ? 'Katze und Kuh im Wechsel. Mit dem Einatmen sinkt der Bauch und die Brust öffnet sich, mit dem Ausatmen rundet sich der Rücken. Folge einfach deinem Atem.' : '')); a.push(flow('katze', '')); } return a; };

  return [
    { id: 'morgen', name: 'Morgen – Guter Start', icon: '🌅', kind: 'morgen', minutes: '≈ 10 Min.', level: 'sanft, ohne Schwitzen',
      desc: 'Wach werden, Rücken und Hüften lösen, ruhig atmen. Immer derselbe Ablauf: stehen, Vierfüßler, Hund, Kind, sanfte Rückbeuge, wieder aufrichten.',
      intro: 'Guten Morgen. Gleich beginnt deine Yoga-Einheit. Sie dauert etwa zehn Minuten und ist ganz sanft. Stell dich hüftbreit auf die Matte.',
      outro: 'Das war deine Morgen-Einheit. Lass den Atem noch einen Moment ruhig fließen. Nimm dieses Gefühl mit in den Tag. Namaste.',
      steps: [
        { p: 'berg', b: 5, say: 'Berghaltung. Stehe aufrecht, die Füße hüftbreit. Schließe die Augen und spüre deinen Atem. Die Schultern sind weich.' },
        { p: 'arme-hoch', b: 4, say: 'Mit dem Einatmen die Arme seitlich nach oben heben. Strecke dich lang.' },
        { p: 'vorbeuge', b: 5, say: 'Mit dem Ausatmen aus der Hüfte nach vorn beugen. Lass die Knie weich und den Kopf und die Arme hängen.' },
        { p: 'halbe-vorbeuge', b: 2, say: 'Mit dem Einatmen die Hände auf die Schienbeine, den Rücken lang und nach vorn schauen.' },
        { p: 'vorbeuge', b: 3, say: 'Ausatmen: wieder loslassen und nach vorn hängen lassen.' },
        { p: 'tisch', b: 3, say: 'Beuge die Knie und komm langsam in den Vierfüßlerstand. Die Hände sind unter den Schultern, die Knie unter den Hüften.' }
      ].concat(catcow(5), [
        { p: 'hund', b: 6, say: 'Mit dem Ausatmen die Zehen aufstellen und die Hüfte nach oben und hinten schieben. Die Knie dürfen gebeugt bleiben. Der Rücken ist lang.' },
        { p: 'ausfall', b: 5, side: 'rechts', say: 'Setze den rechten Fuß mit einem Schritt zwischen die Hände. Das hintere Knie sinkt ab. Mit dem Einatmen die Arme heben und das Becken sanft nach vorn unten sinken lassen.' },
        { p: 'hund', b: 3, say: 'Hände zurück zum Boden, Zehen aufstellen und die Hüfte wieder nach oben schieben. Der Hund.' },
        { p: 'ausfall', b: 5, side: 'links', say: 'Setze jetzt den linken Fuß mit einem Schritt zwischen die Hände. Das hintere Knie sinkt ab. Arme heben und das Becken sanft sinken lassen.' },
        { p: 'kind', b: 6, say: 'Komm auf die Knie, setz dich zurück auf die Fersen und leg die Stirn ab. Die Arme sind lang nach vorn gestreckt. Atme in den Rücken.' },
        { p: 'sphinx', b: 6, say: 'Gleite auf den Bauch, die Unterarme unter die Schultern. Mit dem Einatmen die Brust heben. Die Schultern sind weich.' },
        { p: 'kind', b: 5, say: 'Drücke dich zurück in die Kindhaltung und lass den Rücken weit werden.' },
        { p: 'hund', b: 4, say: 'Komm über den Vierfüßlerstand wieder in den Hund. Zehen aufstellen, Hüfte nach oben.' },
        { p: 'vorbeuge', b: 5, say: 'Gehe mit kleinen Schritten zu den Händen nach vorn und lass dich in die Vorbeuge hängen. Die Knie sind weich.' },
        { p: 'berg', b: 3, say: 'Rolle dich Wirbel für Wirbel auf. Der Kopf kommt zuletzt. Stehe aufrecht in der Berghaltung.' },
        { p: 'arme-hoch', b: 3, say: 'Mit dem Einatmen die Arme heben und dich noch einmal ganz lang machen.' },
        { p: 'gebet', b: 6, say: 'Mit dem Ausatmen die Hände vor der Brust zusammenbringen. Schließe die Augen und spüre nach.' }
      ]) },

    { id: 'abend', name: 'Abend – Sanft loslassen', icon: '🌙', kind: 'abend', minutes: '≈ 11 Min.', level: 'entspannend',
      desc: 'Rücken und Hüften lösen, in der Rückenlage ausklingen, Beine hochlagern und am Ende ganz loslassen. Passt nach Kraft und Dehnung.',
      intro: 'Schön, dass du dir Zeit nimmst. Diese Einheit hilft dir, den Tag loszulassen. Leg dir eine Decke bereit und mach es dir auf der Matte bequem.',
      outro: 'Diese Einheit ist zu Ende. Bleibe noch einen Moment liegen. Wenn du bereit bist, rolle dich zur Seite und komm langsam hoch. Namaste.',
      steps: [
        { p: 'kind', b: 6, say: 'Komm auf die Knie und setz dich zurück auf die Fersen. Leg die Stirn ab, die Arme sind lang nach vorn. Mit jedem Ausatmen lass etwas mehr los.' },
        { p: 'tisch', b: 2, say: 'Komm in den Vierfüßlerstand. Die Hände sind unter den Schultern, die Knie unter den Hüften.' }
      ].concat(catcow(5), [
        { p: 'sphinx', b: 6, say: 'Gleite auf den Bauch, die Unterarme unter die Schultern. Mit dem Einatmen die Brust heben. Atme weich in die Brust.' },
        { p: 'kind', b: 5, say: 'Drücke dich zurück in die Kindhaltung und lass den Rücken weit werden.' },
        { p: 'knie-brust', b: 8, say: 'Leg dich auf den Rücken. Zieh beide Knie zur Brust und umfasse sie. Wiege sanft hin und her, wenn es dir gut tut.' },
        { p: 'bruecke', b: 5, say: 'Stelle die Füße hüftbreit auf. Mit dem Einatmen drücke die Füße in den Boden und hebe das Becken, so weit es angenehm ist.' },
        { p: 'knie-brust', b: 5, say: 'Mit dem Ausatmen das Becken wieder absenken und beide Knie zur Brust ziehen.' },
        { p: 'bruecke', b: 4, say: 'Noch einmal die Füße aufstellen und das Becken sanft heben.' },
        { p: 'beine-wand', b: 15, say: 'Lass das Becken sinken und strecke die Beine nach oben. Du darfst sie an eine Wand legen. Die Arme liegen locker neben dir. Lass alles los.' },
        { p: 'savasana', b: 18, say: 'Lass die Beine sinken. Leg dich flach auf den Rücken. Die Handflächen zeigen nach oben. Schließe die Augen, lass den Atem frei fließen und lass jeden Muskel los.' }
      ]) }
  ];
})();
