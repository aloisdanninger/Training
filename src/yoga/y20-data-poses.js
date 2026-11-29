/* ==========================================================================
   y20-data-poses.js  –  Yoga: Haltungen (Daten)
   Anzeige: deutscher Name + Sanskrit. Gesprochen wird nur Deutsch (`say`).
   Felder:
     id, de, sa            Kennung, deutscher Name, Sanskrit-Name
     tags                  Gruppen (stehen, vierfuss, boden, ...)
     effect                Wirkung (kurz)
     how                   Ausführung in Schritten (Lernansicht)
     mistakes              typische Fehler
     easy                  einfachere Variante
     say                   gesprochene Anleitung beim Einnehmen der Haltung (Deutsch)
     tips                  [Atemzug, Text] – Hinweise, die während des Haltens gesprochen werden
     kneeHint, wristHint   Zusatzhinweis, wenn „Knieschonend“ / „Handgelenke schonen“ aktiv ist
     pose                  Winkel der Strichfigur (siehe y10-body.js)
   Seitenwechsel: dieselbe Haltung, im Ablauf als „rechts“/„links“ gesprochen.
   ========================================================================== */
App.YData = (function () {
  const P = App.YPose.P;

  const POSES = [
    /* ---------------------------- Stehen ---------------------------- */
    { id: 'berg', de: 'Berghaltung', sa: 'Tadasana', tags: ['stehen'],
      effect: 'Aufrichtung, Körperwahrnehmung, ruhiger Atem',
      how: ['Füße hüftbreit und parallel, Gewicht gleichmäßig auf beide Füße verteilen.', 'Knie locker, Becken neutral, Bauch leicht aktiv.', 'Schultern locker nach hinten unten, Arme hängen seitlich.', 'Scheitel streckt sich zur Decke, Blick geradeaus.'],
      mistakes: ['Knie durchgedrückt', 'Hohlkreuz', 'Schultern hochgezogen'], easy: 'Mit dem Rücken an einer Wand stehen.',
      say: 'Berghaltung. Stell dich aufrecht hin, die Füße hüftbreit. Die Schultern sind weich, die Arme hängen locker. Spüre den Boden unter den Füßen.',
      tips: [[3, 'Das Gewicht ruht gleichmäßig auf beiden Füßen. Der Scheitel wächst zur Decke.']],
      pose: P(0, { a: [178, 178], touch: ['feet', 'heels'], pin: 'foot', px: 0 }), view2: 'front', stretch: [] },

    { id: 'arme-hoch', prev: 'berg', de: 'Arme heben', sa: 'Urdhva Hastasana', tags: ['stehen'],
      effect: 'Streckt Körperseiten und Schultern, weckt auf',
      how: ['Aus der Berghaltung die Arme seitlich nach oben führen.', 'Handflächen zeigen zueinander, Schultern bleiben weg von den Ohren.', 'Rippen nicht nach vorn schieben, Becken bleibt neutral.', 'Blick geradeaus oder leicht zu den Händen.'],
      mistakes: ['Hohlkreuz', 'Schultern zu den Ohren'], easy: 'Arme nur bis auf Schulterhöhe heben.',
      say: 'Mit dem Einatmen die Arme seitlich nach oben heben. Die Handflächen zeigen zueinander.',
      tips: [[2, 'Strecke dich lang. Die Schultern bleiben weich.']],
      pose: P(0, { a: [4, 4], hd: -8, az: [10, 9], touch: ['feet', 'heels'], pin: 'foot', px: 0 }), view2: 'front', stretch: ['shoulders', 'flanks'] },

    { id: 'gebet', prev: 'arme-hoch', de: 'Hände vor der Brust', sa: 'Anjali Mudra', tags: ['stehen'],
      effect: 'Sammelt, beruhigt, Abschluss',
      how: ['Handflächen vor der Brustmitte zusammenlegen.', 'Daumen berühren das Brustbein, Ellbogen hängen locker.', 'Augen schließen, ruhig atmen.'],
      mistakes: ['Schultern hochgezogen'], easy: 'Im Sitzen auf einem Stuhl.',
      say: 'Bring die Hände vor der Brust zusammen. Schließe die Augen. Spüre deinen Atem und den Boden unter dir.',
      tips: [[3, 'Spüre nach: Wie fühlt sich dein Körper jetzt an?']],
      pose: P(0, { a: [172, 28], hd: 4, az: [12, 1.7], touch: ['feet', 'heels'], pin: 'foot', px: 0 }), view2: 'front', stretch: [] },

    { id: 'vorbeuge', prev: 'berg', de: 'Vorbeuge', sa: 'Uttanasana', tags: ['stehen', 'vorbeuge'],
      effect: 'Dehnt hintere Beine und Rücken, beruhigt',
      how: ['Aus der Hüfte nach vorn beugen, Knie bleiben weich.', 'Oberkörper und Kopf hängen lassen, Nacken locker.', 'Hände zum Boden oder auf die Schienbeine, nicht ziehen.', 'Gewicht leicht nach vorn auf die Fußballen.'],
      mistakes: ['Knie durchgedrückt', 'Rücken mit Gewalt runterziehen'], easy: 'Knie stärker beugen, Hände auf einen Block oder Stuhl.',
      say: 'Mit dem Ausatmen aus der Hüfte nach vorn beugen. Lass die Knie weich, den Kopf und die Arme hängen.',
      tips: [[2, 'Lass den Nacken ganz locker. Mit jedem Ausatmen darfst du ein bisschen loslassen.'], [4, 'Wenn es sich gut anfühlt, bewege die Knie ganz leicht hin und her.']],
      pose: P(120, { c: 50, l: [172, 172], hd: 182, h: [8, 0, 1], az: [11, 9], touch: ['feet', 'heels'], pin: 'foot', px: 0 }), stretch: ['hamstrings', 'back'] },

    { id: 'halbe-vorbeuge', prev: 'vorbeuge', de: 'Halbe Vorbeuge', sa: 'Ardha Uttanasana', tags: ['stehen', 'vorbeuge'],
      effect: 'Streckt den Rücken, aktiviert die Rückenmuskeln',
      how: ['Aus der Vorbeuge die Hände an die Schienbeine legen.', 'Mit dem Einatmen den Rücken lang machen, Blick nach vorn unten.', 'Der Rücken ist flach wie ein Tisch.', 'Brustbein zieht nach vorn.'],
      mistakes: ['Rücken rund', 'Nacken überstreckt'], easy: 'Hände auf die Oberschenkel stützen.',
      say: 'Mit dem Einatmen die Hände auf die Schienbeine, den Rücken lang machen und nach vorn schauen.',
      tips: [[2, 'Der Rücken ist lang, die Brust zieht nach vorn.']],
      pose: P(94, { a: [205, 205], hd: 58, l: [172, 176], az: [11, 8], touch: ['feet', 'heels'], pin: 'foot', px: 0 }), stretch: ['hamstrings'] },

    /* ---------------------------- Vierfüßler ---------------------------- */
    { id: 'tisch', prev: 'kind', de: 'Vierfüßlerstand', sa: 'Bharmanasana', tags: ['vierfuss'],
      effect: 'Basis für Rückenübungen, stabilisiert Schultern und Rumpf',
      how: ['Hände unter den Schultern, Knie unter den Hüften.', 'Finger gespreizt, Gewicht gleichmäßig auf die Hände.', 'Rücken lang und gerade, Nacken in Verlängerung.', 'Blick zum Boden zwischen die Hände.'],
      mistakes: ['Schultern sinken ein', 'Hohlkreuz'], easy: 'Decke unter die Knie legen.',
      say: 'Komm in den Vierfüßlerstand. Die Hände sind unter den Schultern, die Knie unter den Hüften.',
      tips: [[2, 'Der Rücken ist lang. Drücke die Hände sanft in die Matte.']],
      kneeHint: 'Leg dir eine gefaltete Decke unter die Knie.', wristHint: 'Stütze dich auf die Fäuste oder die Unterarme, wenn die Handgelenke schmerzen.',
      pose: P(80, { l: [180, 267], f: 258, h: [0, 0, 1], hd: 85, az: [10, 9.5], touch: ['hands', 'knees', 'feet'], pin: 'hand', px: 0 }), view2: 'front', stretch: [] },

    { id: 'kuh', prev: 'tisch', de: 'Kuh', sa: 'Bitilasana', tags: ['vierfuss', 'ruecken'],
      effect: 'Mobilisiert die Wirbelsäule, öffnet die Brust',
      how: ['Aus dem Vierfüßlerstand beim Einatmen den Bauch Richtung Boden sinken lassen.', 'Brust öffnen, Blick nach vorn oben.', 'Schultern bleiben weg von den Ohren.'],
      mistakes: ['Nacken zu stark überstreckt'], easy: 'Kleinere Bewegung.',
      say: 'Einatmen: Bauch sinkt, die Brust öffnet sich, der Blick geht nach vorn.',
      tips: [],
      kneeHint: 'Leg dir eine gefaltete Decke unter die Knie.', wristHint: 'Stütze dich auf die Fäuste oder die Unterarme.',
      pose: P(95, { c: -45, l: [180, 267], f: 258, h: [0, 0, 1], hd: -12, az: [10, 9.5], touch: ['hands', 'knees', 'feet'], pin: 'hand', px: 0 }), stretch: ['belly', 'chest'] },

    { id: 'katze', prev: 'tisch', de: 'Katze', sa: 'Marjaryasana', tags: ['vierfuss', 'ruecken'],
      effect: 'Dehnt den oberen Rücken, mobilisiert die Wirbelsäule',
      how: ['Beim Ausatmen den Rücken zur Decke runden.', 'Kinn zur Brust, Steißbein leicht einrollen.', 'Hände in die Matte drücken.'],
      mistakes: ['Arme einknicken'], easy: 'Kleinere Bewegung.',
      say: 'Ausatmen: Rücken rund machen, den Kopf hängen lassen.',
      tips: [],
      kneeHint: 'Leg dir eine gefaltete Decke unter die Knie.', wristHint: 'Stütze dich auf die Fäuste oder die Unterarme.',
      pose: P(55, { c: 30, l: [180, 267], f: 258, h: [0, 0, 1], hd: 125, az: [10, 9.5], touch: ['hands', 'knees', 'feet'], pin: 'hand', px: 0 }), stretch: ['back'] },

    { id: 'hund', prev: 'tisch', de: 'Herabschauender Hund', sa: 'Adho Mukha Svanasana', tags: ['vierfuss', 'umkehr'],
      effect: 'Dehnt Rückseite von Beinen und Rücken, kräftigt Arme und Schultern',
      how: ['Aus dem Vierfüßlerstand die Hüfte nach oben hinten schieben.', 'Hände schulterbreit, Finger gespreizt, Arme lang.', 'Knie dürfen gebeugt bleiben, der Rücken bleibt lang.', 'Fersen strecken sich Richtung Boden, Kopf zwischen den Armen.'],
      mistakes: ['Rücken rund', 'Schultern hochgezogen'], easy: 'Knie beugen oder Hände auf einen Stuhl.',
      say: 'Mit dem Ausatmen die Zehen aufstellen und die Hüfte nach oben und hinten schieben. Die Knie dürfen gebeugt bleiben. Der Rücken ist lang.',
      tips: [[2, 'Drücke die Hände in die Matte und schiebe die Hüfte weit nach hinten oben.'], [4, 'Die Fersen strecken sich zum Boden, der Nacken ist locker.']],
      kneeHint: 'Knie leicht gebeugt lassen.', wristHint: 'Hände weit spreizen und den Druck über die Fingerspitzen verteilen.',
      pose: P(147, { l: [198, 198], hd: 160, h: [30, 0, 1], az: [10, 9.5], touch: ['hands', 'feet'], pin: 'hand', px: 0 }), stretch: ['hamstrings', 'calves', 'shoulders'] },

    { id: 'kind', prev: 'tisch', de: 'Kindhaltung', sa: 'Balasana', tags: ['vierfuss', 'ruhe'],
      effect: 'Entspannt Rücken und Hüften, beruhigt',
      how: ['Aus dem Vierfüßlerstand das Gesäß auf die Fersen sinken lassen.', 'Arme lang nach vorn oder neben den Körper legen.', 'Stirn ruht auf der Matte.', 'In den Rücken atmen.'],
      mistakes: ['Hüfte hebt ab'], easy: 'Decke zwischen Gesäß und Fersen, Knie weiter auseinander.',
      say: 'Setz dich zurück auf die Fersen und leg die Stirn ab. Die Arme sind lang nach vorn gestreckt. Atme in den Rücken.',
      tips: [[2, 'Mit jedem Ausatmen sinkt du ein Stück tiefer.'], [4, 'Spüre, wie sich dein Rücken beim Einatmen weitet.']],
      kneeHint: 'Leg eine Decke zwischen Gesäß und Fersen.', wristHint: 'Arme neben den Körper legen.',
      pose: P(92, { c: 12, l: [125, 270], f: 258, h: [36, 0, 1], hd: 125, az: [9, 8], touch: ['head', 'knees'], pin: 'hand', px: 0 }), stretch: ['back', 'hips'] },

    /* ---------------------------- Boden ---------------------------- */
    { id: 'sphinx', prev: 'kind', de: 'Sphinx', sa: 'Salamba Bhujangasana', tags: ['boden', 'rueckbeuge'],
      effect: 'Sanfte Rückbeuge, öffnet Brust, kräftigt den Rücken',
      how: ['In Bauchlage die Unterarme unter die Schultern legen.', 'Beine liegen lang und hüftbreit, Fußrücken am Boden.', 'Brust heben, Schultern weg von den Ohren.', 'Nacken lang, Blick nach vorn.'],
      mistakes: ['Schultern hochgezogen', 'Hohlkreuz zu stark'], easy: 'Ellbogen weiter nach vorn, Brust weniger heben.',
      say: 'Leg dich auf den Bauch, die Unterarme unter die Schultern. Mit dem Einatmen die Brust heben. Die Schultern sind weich.',
      tips: [[2, 'Drücke die Unterarme sanft in die Matte. Der Nacken bleibt lang.'], [4, 'Atme in die Brust hinein.']],
      pose: P(77, { c: -27, l: [264, 267], f: 258, a: [180, 90], hd: 14, az: [10, 9], touch: ['hip', 'forearms', 'knees', 'feet'], pin: 'hip', px: 0 }), stretch: ['belly'] },

    { id: 'knie-brust', prev: 'savasana', de: 'Knie zur Brust', sa: 'Apanasana', tags: ['boden', 'ruhe'],
      effect: 'Entspannt den unteren Rücken und die Hüften',
      how: ['In Rückenlage die Knie zur Brust ziehen.', 'Hände umfassen die Schienbeine oder Knie.', 'Schultern bleiben am Boden, Nacken lang.', 'Sanft hin und her wiegen ist erlaubt.'],
      mistakes: ['Kopf zieht nach vorn'], easy: 'Nur ein Knie zur Brust ziehen.',
      say: 'Leg dich auf den Rücken. Zieh beide Knie zur Brust und umfasse sie mit den Händen. Der Nacken bleibt lang.',
      tips: [[2, 'Mit dem Ausatmen sanft die Knie näher heranziehen.'], [4, 'Spüre, wie sich der untere Rücken auf der Matte ausbreitet.']],
      pose: P(270, { l: [330, 170], a: [60, 100], hd: 277, az: [11, 8], touch: ['head', 'hip'], pin: 'hip', px: 0 }), stretch: ['lowback', 'hips'] },

    { id: 'bruecke', prev: 'savasana', de: 'Schulterbrücke', sa: 'Setu Bandhasana', tags: ['boden', 'rueckbeuge'],
      effect: 'Kräftigt Gesäß und Rücken, öffnet Hüftbeuger und Brust',
      how: ['In Rückenlage die Füße hüftbreit aufstellen, Fersen nah am Gesäß.', 'Mit dem Ausatmen das Becken Wirbel für Wirbel heben.', 'Knie bleiben über den Fersen, Füße parallel.', 'Nacken lang, nicht den Kopf drehen.'],
      mistakes: ['Knie fallen nach außen', 'Nacken überlastet'], easy: 'Becken nur wenig heben, Block unter das Kreuzbein.',
      say: 'Leg dich auf den Rücken, die Füße aufgestellt. Mit dem Einatmen drücke die Füße in den Boden und hebe das Becken.',
      tips: [[2, 'Drücke die Füße in die Matte. Das Gesäß ist aktiv, aber nicht hart.'], [4, 'Die Brust öffnet sich, der Nacken bleibt lang.']],
      pose: P(236, { l: [80, 175], a: [97, 92], hd: 283, touch: ['feet', 'back', 'head'], pin: 'foot', px: 0 }), stretch: ['hipflexors', 'chest'] },

    { id: 'beine-wand', prev: 'savasana', wall: 9, de: 'Beine hoch', sa: 'Viparita Karani', tags: ['boden', 'ruhe'],
      effect: 'Entspannt Beine und Rücken, beruhigt das Nervensystem',
      how: ['Mit dem Gesäß nah an die Wand legen, Beine an der Wand nach oben.', 'Arme locker neben dem Körper, Handflächen nach oben.', 'Augen schließen, ruhig und tief atmen.'],
      mistakes: ['Zu weit weg von der Wand'], easy: 'Beine auf einem Stuhl oder Sofa ablegen.',
      say: 'Leg dich auf den Rücken und strecke die Beine nach oben. Du darfst sie an eine Wand legen. Lass alles los.',
      tips: [[3, 'Lass das Gewicht der Beine abgeben. Dein Atem fließt ruhig.']],
      pose: P(270, { l: [0, 0], f: 330, g: 330, a: [90, 90], hd: 277, az: [15, 18], touch: ['head', 'hip'], pin: 'hip', px: 0 }), stretch: ['hamstrings'] },

    { id: 'savasana', prev: 'knie-brust', de: 'Endentspannung', sa: 'Savasana', tags: ['boden', 'ruhe'],
      effect: 'Tiefenentspannung, Nachspüren',
      how: ['Auf den Rücken legen, Beine hüftbreit, Füße fallen nach außen.', 'Arme neben dem Körper, Handflächen nach oben.', 'Augen schließen, alle Muskeln loslassen.', 'Atem fließt natürlich.'],
      mistakes: ['Zu früh aufstehen'], easy: 'Rolle unter den Knien.',
      say: 'Leg dich flach auf den Rücken. Die Beine sind locker, die Handflächen zeigen nach oben. Lass den Atem frei fließen und lass jeden Muskel los.',
      tips: [[4, 'Lass den Boden dich tragen.']],
      pose: P(270, { l: [92, 92], f: 100, g: 100, a: [96, 96], hd: 277, az: [17, 22], lz: [8, 12], fo: 4, touch: ['head', 'hip'], pin: 'hip', px: 0 }), view2: 'top', stretch: [] },

    /* ---------------------------- Ausfallschritt ---------------------------- */
    { id: 'ausfall', prev: 'berg', de: 'Tiefer Ausfallschritt', sa: 'Anjaneyasana', tags: ['stehen', 'hueften'],
      effect: 'Öffnet Hüftbeuger und Oberschenkel, stärkt Beine',
      how: ['Vorderes Knie über dem Knöchel, hinteres Knie am Boden.', 'Becken sinkt nach vorn unten, Rücken bleibt aufrecht.', 'Arme nach oben strecken, Schultern locker.', 'Blick geradeaus.'],
      mistakes: ['Vorderes Knie zu weit vor dem Fuß', 'Hohlkreuz'], easy: 'Hände auf das vordere Knie legen.',
      say: 'Mit dem Einatmen die Arme heben und das Becken sanft nach vorn unten sinken lassen. Das vordere Knie bleibt über dem Knöchel.',
      tips: [[2, 'Das Becken sinkt langsam nach unten. Der Oberkörper bleibt aufrecht.'], [4, 'Spüre die Dehnung an der Vorderseite der Hüfte.']],
      kneeHint: 'Leg eine gefaltete Decke unter das hintere Knie.',
      pose: P(0, { a: [4, 4], l: [90, 180], r: [201, 267], g: 258, hd: -5, az: [10, 9], touch: ['feet', 'knees'], pin: 'foot', px: 0 }), view2: 'front', stretch: ['hipflexor'] }
  ];

  const byId = {};
  POSES.forEach(p => { byId[p.id] = p; p.resolved = App.YPose.resolve(p.pose); });
  return { POSES: POSES, byId: byId };
})();
