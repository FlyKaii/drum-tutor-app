// Rudiment Coach: data for the 40 PAS International Drum Rudiments, a tiny pattern language,
// stroke-type analysis (Full / Down / Tap / Up) and the "applications" that turn each
// rudiment into kit exercises (grooves, fills, orchestrations, hand–foot patterns...).
//
// Pattern language — one token per grid slot, `sub` slots per quarter-note beat:
//   R / L      a stroke with the right / left hand        -   a rest
//   R>         accented stroke                             Rz  buzz (multiple-bounce) stroke
//   lR         flam: left-hand grace note into a right-hand primary
//   llR        drag: two left-hand grace notes (a soft double) into a right-hand primary
(function (DV) {
  const C = (DV.coach = DV.coach || {});

  C.FAMILIES = [
    { id: 'roll', name: 'Roll rudiments', short: 'Roll', color: '#3fe0ff',
      blurb: 'Rolls are built from single strokes, double strokes (two per hand) or multiple bounces. The measured rolls (5 to 17 strokes) are double-stroke rolls that resolve to an accented release note.' },
    { id: 'diddle', name: 'Diddle rudiments', short: 'Diddle', color: '#3dff8a',
      blurb: 'A diddle is two strokes on one hand at the speed of the notes around it. Paradiddles mix singles and doubles, so the lead hand switches, which makes them perfect for grooves and orchestrating around the kit.' },
    { id: 'flam', name: 'Flam rudiments', short: 'Flam', color: '#ffb13d',
      blurb: 'A flam is a quiet grace note played just before a louder primary note by the other hand. The secret is stick height: grace low, primary high, both dropped at the same time.' },
    { id: 'drag', name: 'Drag rudiments', short: 'Drag', color: '#ff7ad0',
      blurb: 'A drag (or ruff) is two quiet grace notes — one soft double bounce — just before a primary note. Drag rudiments build fine stick control and the classic rudimental sound.' },
  ];

  // Shared coaching for families of rudiments
  const MEASURED = {
    tips: [
      'Play the doubles as relaxed, even diddles: the wrist plays the first stroke, the fingers add the second.',
      'The release note is an accented single. Lift for it on the last double (an Up stroke), then stop the stick low after it (a Down stroke).',
      'Rolls are measured: the doubles sit on the grid shown under the notes. They are not "as fast as possible".',
      'Practise slow–fast–slow ("open–close–open") with the Ramp tempo mode to build a smooth roll.',
    ],
    mistakes: [
      'Rushing the doubles so the release arrives early.',
      'A weak release note: it should be the loudest note of the roll.',
      'The second note of each double fading away.',
    ],
  };

  const R = (n, id, name, fam, sub, seq, bpm, about, tips, mistakes, extra) =>
    Object.assign({ n, id, name, fam, sub, seq, bpm, about, tips, mistakes }, extra || {});

  C.RUDIMENTS = [
    // ---------- Roll rudiments ----------
    R(1, 'single-stroke-roll', 'Single Stroke Roll', 'roll', 4, 'R L R L R L R L', [70, 140],
      'Alternating single strokes: the foundation of speed, fills and almost every other rudiment.',
      ['Match the hands: both sticks rise to the same height and should sound identical.',
        'Let the stick rebound. Throw it down and let it come back up; don’t push it into the pad.',
        'Slow tempos: full wrist strokes. Faster: let the fingers help and keep the shoulders and forearms loose.',
        'Lead with your weaker hand too (Lead: L).'],
      ['The weaker hand plays quieter or lower than the strong hand.', 'Tensing up as the tempo rises: tension caps your speed.', 'Rushing as you get excited.'],
      { linear: true, regrid: true, use: 'Fills, fast hi-hat and ride patterns, single-stroke runs around the toms.' }),
    R(2, 'single-stroke-four', 'Single Stroke Four', 'roll', 6, 'R L R L> - - L R L R> - -', [60, 120],
      'Four alternating singles: a quick triplet that lands on an accent. A go-to short fill.',
      ['Think “tri-pl-et AND”: three quiet notes leading into the accent.', 'Keep the lead-in notes low, then lift for the accent.', 'The accent switches hands every time.'],
      ['Crushing the triplet into the accent (rushing).', 'Lead-in notes too loud, so the accent disappears.'],
      { linear: true, use: 'Short fills and pickups into a crash, e.g. on the last beat of a bar.' }),
    R(3, 'single-stroke-seven', 'Single Stroke Seven', 'roll', 6, 'R L R L R L R> - - - - - L R L R L R L> - - - - -', [60, 110],
      'Six fast singles that land on an accented seventh note: a classic roll into a hit.',
      ['Count the six notes as one beat of 16th-note triplets (“1-la-li-&-la-li”), then land the accent on the next beat.', 'Start the run softly and keep it even so the accent stands out.'],
      ['Speeding up through the run.', 'Landing the accent early.'],
      { noGroove: true, linear: true, use: 'One-beat fills into a crash, and soft snare swells.' }),
    R(4, 'multiple-bounce-roll', 'Multiple Bounce Roll', 'roll', 4, 'Rz Lz Rz Lz Rz Lz Rz Lz', [50, 100],
      'The buzz (press) roll: each stroke presses into the head and bounces several times, making a smooth sustained sound.',
      ['Let each stroke buzz: add a little pressure at the fulcrum so the stick bounces three or more times.', 'Aim for an even “carpet” of sound with no gaps between the hands.',
        'Make the buzz the same length in each hand.', 'On a mesh pad a buzz registers as a few quick hits. That’s fine: the coach grades each stroke by its first bounce.'],
      ['Choking the stick (too much grip), so it only bounces once.', 'Gaps between the buzzes.', 'One hand buzzing longer than the other.'],
      { noGroove: true, use: 'Orchestral and marching rolls, soft swells, jazz brush-style textures.' }),
    R(5, 'triple-stroke-roll', 'Triple Stroke Roll', 'roll', 6, 'R R R L L L', [50, 100],
      'Three strokes per hand. Builds finger control and powers French-style fills.',
      ['The first stroke comes from the wrist; catch the next two with the fingers.', 'Keep all three notes equal: the third one likes to fade.', 'Start as three wrist strokes, then let rebound and the fingers take over as it speeds up.'],
      ['A weak or late third stroke.', 'Accidentally accenting the first note of each group.'],
      { linear: true, regrid: true, use: 'Triplet fills, fast hi-hat figures, drum-corps style passages.' }),
    R(6, 'double-stroke-roll', 'Double Stroke Open Roll', 'roll', 4, 'R R L L R R L L', [60, 120],
      'Two strokes per hand (a diddle). Used everywhere from smooth rolls to blazing fills, and the basis of rudiments 7–15.',
      ['Make the second stroke as strong as the first. Slow: two wrist strokes. Faster: the second is a “pull” from the fingers.',
        'Practise “open–close–open”: slow, speed up gradually, then slow down again (Ramp tempo mode).',
        'Listen for four even notes per beat, not “BIG-small BIG-small”.', 'Try accenting the second note (RR> LL>) to strengthen it.'],
      ['A weak second stroke: the most common double-stroke flaw.', 'Doubles crushed together instead of evenly spaced.', 'Squeezing the stick: rebound needs a loose fulcrum.'],
      { linear: true, regrid: true, use: 'Snare rolls, fast tom fills, double-stroke hi-hat grooves.' }),
    R(7, 'five-stroke-roll', 'Five Stroke Roll', 'roll', 8, 'R R L L R> - - - L L R R L> - - -', [50, 100],
      'Two doubles that resolve to an accented single: the most common short roll.',
      ['The doubles are soft and even; the release is the accent.', 'Think of the doubles as one swell into the accent.', 'It alternates: R-lead, then L-lead.', ...MEASURED.tips.slice(2)],
      MEASURED.mistakes, { use: 'Short rolls into a backbeat, marching cadences, jazz comping figures.' }),
    R(8, 'six-stroke-roll', 'Six Stroke Roll', 'roll', 8, 'R> - L L R R L> -', [50, 100],
      'Accent, two doubles, accent. A favourite fill around the kit.',
      ['Both accents are singles: a Down stroke after the first accent, an Up stroke into the second.', 'Keep the doubles low and quiet between the accents.',
        'Then try it as even sextuplets around the toms (Applications → Re-grouped).'],
      ['Doubles too loud, so the accents disappear.', 'Rushing the doubles.'],
      { regrid: true, use: 'Sextuplet fills around the toms, gospel/fusion chops, groove fills.' }),
    R(9, 'seven-stroke-roll', 'Seven Stroke Roll', 'roll', 6, 'R R L L R R L> - - - - - L L R R L L R> - - - - -', [50, 100],
      'Three doubles that resolve to an accent. Here the doubles are 16th-note triplets landing on the next beat.',
      MEASURED.tips, MEASURED.mistakes, { noGroove: true, use: 'One-beat rolls into a hit; marching and orchestral snare parts.' }),
    R(10, 'nine-stroke-roll', 'Nine Stroke Roll', 'roll', 8, 'R R L L R R L L R> - - - - - - - L L R R L L R R L> - - - - - - -', [50, 100],
      'Four doubles that resolve to an accented release on the next beat.',
      MEASURED.tips, MEASURED.mistakes, { noGroove: true, use: 'One-beat rolls into a downbeat.' }),
    R(11, 'ten-stroke-roll', 'Ten Stroke Roll', 'roll', 8, 'R R L L R R L L R> - - - L> - - -', [50, 100],
      'Four doubles followed by two accented singles.',
      ['The two release notes are both accents: give them the same height.', ...MEASURED.tips.slice(0, 3)], MEASURED.mistakes,
      { noGroove: true, use: 'Rolls that end with a two-note “kick” figure.' }),
    R(12, 'eleven-stroke-roll', 'Eleven Stroke Roll', 'roll', 8, 'R> - - - - - R R L L R R L L R R L> - - - - - L L R R L L R R L L', [50, 100],
      'Five doubles that resolve to an accent. Shown accent-first: each roll starts on the “&” and lands on the next accented beat.',
      MEASURED.tips, MEASURED.mistakes, { noGroove: true, use: 'Longer rolls that land on the downbeat of a phrase.' }),
    R(13, 'thirteen-stroke-roll', 'Thirteen Stroke Roll', 'roll', 8, 'R> - - - L L R R L L R R L L R R L> - - - R R L L R R L L R R L L', [50, 100],
      'Six doubles that resolve to an accent. Shown accent-first: each roll leads into the next accented beat.',
      MEASURED.tips, MEASURED.mistakes, { noGroove: true, use: 'Marching and orchestral snare rolls.' }),
    R(14, 'fifteen-stroke-roll', 'Fifteen Stroke Roll', 'roll', 8, 'R> - R R L L R R L L R R L L R R L> - L L R R L L R R L L R R L L', [50, 100],
      'Seven doubles that resolve to an accent. Shown accent-first: each roll leads into the next accented beat.',
      MEASURED.tips, MEASURED.mistakes, { noGroove: true, use: 'Long, controlled rolls into a phrase ending.' }),
    R(15, 'seventeen-stroke-roll', 'Seventeen Stroke Roll', 'roll', 8, 'R R L L R R L L R R L L R R L L R> - - - - - - - L L R R L L R R L L R R L L R R L> - - - - - - -', [50, 100],
      'Eight doubles (two full beats) resolving to an accent on the third beat.',
      MEASURED.tips, MEASURED.mistakes, { noGroove: true, use: 'Two-beat rolls into a big downbeat.' }),

    // ---------- Diddle rudiments ----------
    R(16, 'single-paradiddle', 'Single Paradiddle', 'diddle', 4, 'R> L R R L> R L L', [60, 120],
      'Two singles and a double (“pa-ra-did-dle”), so the lead hand switches every group. Probably the most useful rudiment for grooves and fills.',
      ['Accent the first note of each group with a Down stroke; the second note of the double before it is an Up stroke.', 'Keep the double (RR / LL) even, not crushed like a flam.',
        'Say it while you play: “PA-ra-did-dle, PA-ra-did-dle”.', 'Then move it around: right hand on the hi-hat, left on the snare (Applications → Groove).'],
      ['The accent bleeds into the next note (no Down stroke).', 'A crushed double.', 'Losing track of which hand leads the second half.'],
      { linear: true, regrid: true, use: 'Paradiddle grooves (hats/snare), ride patterns, tom fills, linear patterns with the kick.' }),
    R(17, 'double-paradiddle', 'Double Paradiddle', 'diddle', 6, 'R> L R L R R L> R L R L L', [60, 110],
      'Four singles and a double. It fits naturally into triplets and 6/8.',
      ['One group per beat in 16th-note triplets: accent the first note of each group.', 'The double ends each group: keep it even and quiet.', 'Great in 6/8 and 12/8 grooves.'],
      ['Accenting the double by accident.', 'Rushing the four singles.'],
      { linear: true, regrid: true, use: '6/8 and 12/8 grooves, triplet fills, shuffles.' }),
    R(18, 'triple-paradiddle', 'Triple Paradiddle', 'diddle', 4, 'R> L R L R L R R L> R L R L R L L', [60, 110],
      'Six singles and a double: a two-beat phrase in 16th notes.',
      ['Accent only the first note of each group: everything else stays low.', 'Count “1 e & a 2 e & a” so the double lands on the last two 16ths.'],
      ['Losing the place in the long run of singles.', 'Letting the taps creep louder.'],
      { linear: true, regrid: true, use: 'Two-beat fills, hi-hat/snare grooves with displaced accents.' }),
    R(19, 'paradiddle-diddle', 'Single Paradiddle-Diddle', 'diddle', 6, 'R> L R R L L R> L R R L L', [60, 120],
      'Single, single, double, double. It doesn’t alternate, which makes it a powerful sextuplet fill.',
      ['One group per beat (16th-note triplets).', 'Both doubles should sound like the singles: even and relaxed.', 'Lead with your left too (Lead: L).'],
      ['Weak second strokes in the doubles.', 'Rushing the doubles at the end of each group.'],
      { linear: true, regrid: true, use: 'Sextuplet fills between toms, fast hi-hat/snare grooves, kick–hand combos.' }),

    // ---------- Flam rudiments ----------
    R(20, 'flam', 'Flam', 'flam', 1, 'lR rL', [50, 100],
      'A soft grace note just before a full primary stroke from the other hand. The thick flam sound is one of the core textures in drumming.',
      ['Set-up: grace stick about 1–2″ above the pad, primary stick about 9–12″ (high).', 'Drop both sticks at the same time: the different heights make them land slightly apart.',
        'After each flam the hands swap heights: the primary stops low (Down stroke) and becomes the next grace; the grace hand rises (Up stroke) to play the next primary.',
        'Aim for a tight flam: roughly 15–45 ms between the grace and the primary. The coach measures it for you.'],
      ['Flat flam: both sticks land together.', 'Open flam: the grace is too early and sounds like two notes.', 'Grace note too loud.'],
      { use: 'Thickening backbeats and accents, marching parts, big flam hits on toms.' }),
    R(21, 'flam-accent', 'Flam Accent', 'flam', 3, 'lR> L R rL> R L', [50, 110],
      'A flam followed by two singles, in triplets. The flam moves to the other hand every beat.',
      ['The flam hand plays a Down stroke; the note before each flam (the third triplet) is an Up stroke.', 'Keep the two taps low and even.', 'Count “1-trip-let, 2-trip-let” with the flam on each number.'],
      ['Taps too loud, so the flams don’t stand out.', 'Flat flams when the hands don’t switch heights in time.'],
      { regrid: true, use: 'Shuffles and 12/8 grooves, triplet fills, jazz comping.' }),
    R(22, 'flam-tap', 'Flam Tap', 'flam', 4, 'lR> R rL> L', [50, 110],
      'A flam followed by a tap on the same hand.',
      ['Flam = Down stroke, the tap after it = Tap, and the grace note lifts into the next flam (Up stroke).', 'Think “drop-and-tap” with each hand.', 'At speed, the tap is a free rebound from the flam stroke.'],
      ['The tap played as loud as the flam.', 'Open flams at speed.'],
      { regrid: true, use: 'Fills, marching snare, flam grooves between hi-hat and snare.' }),
    R(23, 'flamacue', 'Flamacue', 'flam', 4, 'lR L> R L lR - - -', [50, 100],
      'Four 16th notes and a downbeat: flams on the first note and the ending, with the accent on the second note.',
      ['The accent is on the second note, not the flam. That’s what makes it tricky!', 'Down stroke on the accent, then low taps into the final flam.'],
      ['Accenting the first flam instead of the second note.', 'A weak or flat final flam.'],
      { use: 'Fills that land on the next downbeat, rudimental solos.' }),
    R(24, 'flam-paradiddle', 'Flam Paradiddle', 'flam', 4, 'lR> L R R rL> R L L', [50, 110],
      'A paradiddle with a flam on each accent (sometimes called the “flamadiddle”).',
      ['The diddle hand is the next grace hand, so keep the double low.', 'Flam = Down stroke, the second stroke of the double = Up stroke for the next flam.'],
      ['Flams going flat on the switch.', 'The double getting crushed.'],
      { linear: false, regrid: true, use: 'Hi-hat/snare grooves with flam accents, tom fills.' }),
    R(25, 'single-flammed-mill', 'Single Flammed Mill', 'flam', 4, 'lR> R L R rL> L R L', [50, 100],
      'A flam, then an inverted paradiddle (the double comes first).',
      ['The flam and the tap after it are on the same hand: Down stroke on the flam, then a low tap.', 'Keep the two singles after the double low and even.'],
      ['Losing the inverted sticking (RRLR).', 'Grace notes getting louder at speed.'],
      { regrid: true, use: 'Fills and grooves with the accent leading.' }),
    R(26, 'flam-paradiddle-diddle', 'Flam Paradiddle-Diddle', 'flam', 6, 'lR> L R R L L rL> R L L R R', [50, 100],
      'A paradiddle-diddle with a flam on the first note of each group.',
      ['One group per beat in sextuplets.', 'The last double is the next grace hand: keep it low and relaxed.'],
      ['Weak doubles.', 'Flat flams on the change of hand.'],
      { regrid: true, use: 'Sextuplet fills and rudimental solos.' }),
    R(27, 'pataflafla', 'Pataflafla', 'flam', 4, 'lR> L R rL>', [50, 100],
      'Four 16th notes with flams on the first and fourth notes.',
      ['Two flams back to back (the fourth note and the next first note) make it hard: switch heights fast.', 'Keep the two inner taps low.'],
      ['Flat flams on the back-to-back pair.', 'Taps too loud.'],
      { regrid: true, use: 'Busy 16th-note fills and drum-corps style passages.' }),
    R(28, 'swiss-army-triplet', 'Swiss Army Triplet', 'flam', 3, 'lR> R L', [50, 110],
      'Flam, tap with the same hand, then a single with the other hand, in triplets. It sounds like a flam accent but doesn’t alternate.',
      ['Same-hand flam and tap: Down stroke on the flam, low tap.', 'Lead with the left too (Lead: L).'],
      ['Grace notes too loud.', 'Rushing the triplet.'],
      { regrid: true, use: 'Fast triplet fills and shuffles; a flam-accent sound that’s easier to play fast.' }),
    R(29, 'inverted-flam-tap', 'Inverted Flam Tap', 'flam', 4, 'lR> L rL> R', [50, 100],
      'Like a flam tap, but the tap is played by the hand that just played the grace note.',
      ['Grace note, then straight into a tap with the same hand: a quick low double.', 'The primary hand stays high for the next flam.'],
      ['Grace and tap merging into one note.', 'Open flams.'],
      { regrid: true, use: 'Hi-hat/snare grooves and fills with a busy, driving texture.' }),
    R(30, 'flam-drag', 'Flam Drag', 'flam', 6, 'lR> - L L R - rL> - R R L -', [50, 100],
      'A flam, then a quick double (the “drag”) and a tap, in a triplet feel.',
      ['The double is a soft, quick bounce from the hand that just played the grace.', 'Flam = Down stroke; stay low for the double.'],
      ['The double getting too loud.', 'Losing the triplet feel.'],
      { use: 'Triplet fills and rudimental solos.' }),

    // ---------- Drag rudiments ----------
    R(31, 'drag', 'Drag', 'drag', 1, 'llR rrL', [50, 100],
      'Two soft grace notes (one quick double bounce) just before a primary stroke from the other hand.',
      ['The grace notes are one low “drop” that bounces twice, not two separate wrist strokes.', 'Grace hand about 1–2″ above the pad, primary hand high.', 'Keep the drag tight to the primary note.'],
      ['Grace notes too loud or too spread out (sounds like a triplet).', 'Grace notes buzzing (more than two bounces).'],
      { use: 'Thickening accents, marching snare, jazz snare comping.' }),
    R(32, 'single-drag-tap', 'Single Drag Tap', 'drag', 2, 'llR L> rrL R>', [50, 100],
      'A drag followed by an accented tap with the other hand.',
      ['The dragged note is quiet; the tap after it is the accent.', 'The drag hand stays low; the accent hand is already high.'],
      ['Accenting the dragged note instead of the tap.', 'Open, loose drags.'],
      { use: 'Marching cadences and swing-feel fills.' }),
    R(33, 'double-drag-tap', 'Double Drag Tap', 'drag', 3, 'llR llR L> rrL rrL R>', [50, 100],
      'Two drags on the same hand, then an accented tap, in triplets.',
      ['Two drag “drops” on one hand, then lift the other hand for the accent.', 'Keep the drags consistent: both should sound the same.'],
      ['The second drag getting weaker.', 'Rushing into the accent.'],
      { use: 'Triplet fills and rudimental solos.' }),
    R(34, 'lesson-25', 'Lesson 25', 'drag', 4, 'llR L R> - rrL R L> -', [50, 100],
      'A drag, a single, then an accented note. Named after the lesson it came from in early rudimental books.',
      ['Two quick 16ths into an accented 8th: “drag-a-TAP”.', 'Keep the drag low and tight.'],
      ['Weak final accent.', 'Drag grace notes too loud.'],
      { use: 'Marching figures and short fills.' }),
    R(35, 'single-dragadiddle', 'Single Dragadiddle', 'drag', 8, 'R> R L - R - R - L> L R - L - L -', [50, 100],
      'A paradiddle whose first note is a quick double (a drag on the beat).',
      ['The first two notes are a fast, even double on the beat: drop and let it bounce.', 'Then a normal paradiddle shape: single, double.'],
      ['The quick double sounding like a flam (crushed).', 'Rushing the rest of the paradiddle.'],
      { use: 'Paradiddle grooves with an extra “kick” on the beat, tom fills.' }),
    R(36, 'drag-paradiddle-1', 'Drag Paradiddle #1', 'drag', 4, 'R> - - - llR> L R R L> - - - rrL> R L L', [50, 100],
      'An accented single, then a paradiddle with a drag on its first note.',
      ['The single and the dragged note are on the same hand: play the single, then drop into the drag.', 'Keep the paradiddle double even.'],
      ['Drag grace notes too loud.', 'Losing the alternation on the second half.'],
      { use: 'Rudimental solos and fills.' }),
    R(37, 'drag-paradiddle-2', 'Drag Paradiddle #2', 'drag', 4, 'R> - llR - llR> L R R L> - rrL - rrL> R L L', [50, 100],
      'An accented single, a drag, then a paradiddle with a drag on its first note.',
      ['Two drags in a row on the same hand: keep them identical.', 'Relax the grace hand: it plays four grace notes in a short space.'],
      ['Inconsistent drags.', 'Rushing the paradiddle.'],
      { use: 'Rudimental solos and fills.' }),
    R(38, 'single-ratamacue', 'Single Ratamacue', 'drag', 6, 'llR L R L> - - rrL R L R> - -', [50, 100],
      'A drag on the first of a triplet, then an accented note: “ra-ta-ma-CUE”.',
      ['The accent is the last note: everything before it stays low.', 'The triplet should be even: don’t crush it into the accent.'],
      ['Accenting the dragged note.', 'Rushing the triplet.'],
      { use: 'Marching and rudimental solos, triplet fills into an accent.' }),
    R(39, 'double-ratamacue', 'Double Ratamacue', 'drag', 6, 'llR - - llR L R L> - - rrL - - rrL R L R> - -', [50, 100],
      'An extra drag before a single ratamacue.',
      ['Both drags are on the same hand: keep them matching.', 'Save the height for the final accent.'],
      ['The first drag louder than the second.', 'Rushing into the triplet.'],
      { use: 'Rudimental solos and fills.' }),
    R(40, 'triple-ratamacue', 'Triple Ratamacue', 'drag', 6, 'llR - - llR - - llR L R L> - - rrL - - rrL - - rrL R L R> - -', [50, 100],
      'Two extra drags before a single ratamacue.',
      ['Three identical drags, then the triplet and the accent.', 'Relaxed grace hand: it plays six grace notes in a row.'],
      ['Drags getting louder or more open.', 'Losing the pulse in the long phrase.'],
      { use: 'Rudimental solos.' }),
  ];
  C.RUD = {};
  C.RUDIMENTS.forEach((r) => (C.RUD[r.id] = r));

  // ---------- Pattern parsing ----------
  const TOK = /^([rl]{0,2})([RL])(z?)(>?)$/;
  C.parse = function (seq, sub) {
    const toks = seq.trim().split(/\s+/);
    const notes = [];
    toks.forEach((tk, i) => {
      if (tk === '-') return;
      const m = TOK.exec(tk);
      if (!m) throw new Error('Bad rudiment token: ' + tk);
      const main = { kind: 'main', t: i / sub, sub, hand: m[2], accent: !!m[4], buzz: !!m[3], orn: null, voice: null };
      if (m[1]) {
        main.orn = m[1].length === 1 ? 'flam' : 'drag';
        for (let k = 0; k < m[1].length; k++) {
          notes.push({ kind: 'grace', t: i / sub, sub, hand: m[1][k].toUpperCase(), gi: m[1].length - k, orn: main.orn, parent: main, voice: null });
        }
      }
      notes.push(main);
    });
    return { notes, slots: toks.length, sub, beats: toks.length / sub };
  };

  // Copy a set of notes, keeping grace → primary links intact.
  function cloneNotes(notes, map) {
    const m = new Map();
    const out = notes.map((n) => { const c = Object.assign({}, n); m.set(n, c); return c; });
    out.forEach((c) => { if (c.parent) c.parent = m.get(c.parent) || c.parent; });
    if (map) out.forEach((c) => map(c));
    return out;
  }
  const isHand = (n) => n.hand === 'R' || n.hand === 'L';
  const order = (n) => n.t - (n.kind === 'grace' ? n.gi * 1e-3 : 0);

  // Everything the coach needs to know about a finished exercise.
  function finish(ex) {
    const notes = ex.notes;
    notes.sort((a, b) => order(a) - order(b));
    notes.forEach((n, i) => (n.idx = i));
    const H = (n) => (n.kind === 'grace' ? 0 : n.accent ? 2 : 1);

    // Stroke types per hand: where the stick starts (this note's height) and where it must
    // end up (the next note of the same hand). high→high Full, high→low Down, low→low Tap, low→high Up.
    for (const h of ['R', 'L']) {
      const arr = notes.filter((n) => n.hand === h);
      arr.forEach((n, k) => {
        const nx = arr[(k + 1) % arr.length], pv = arr[(k - 1 + arr.length) % arr.length];
        n.afterAccent = arr.length > 1 && n.kind === 'main' && !n.accent && pv.kind === 'main' && !!pv.accent;
        n.h0 = H(n); n.h1 = H(nx);
        const hi0 = n.h0 === 2, hi1 = n.h1 === 2;
        n.stroke = n.kind === 'grace' ? (hi1 ? 'U' : 'T') : hi0 ? (hi1 ? 'F' : 'D') : hi1 ? 'U' : 'T';
      });
    }

    // Doubles (diddles): consecutive primary notes on the same hand.
    const mains = notes.filter((n) => n.kind === 'main' && isHand(n));
    const rudMains = mains.filter((n) => !n.time); // the groove bar of a fill is not part of the rudiment
    rudMains.forEach((n, k) => {
      const p = rudMains[k - 1];
      if (!p || p.hand !== n.hand || n.t - p.t > Math.min(0.51, 2 / (n.sub || 4) + 1e-6)) return;
      // Another limb playing in between (e.g. the grace notes of a drag) means it's two singles, not a diddle.
      if (notes.some((o) => o.hand !== n.hand && !o.time && o.t > p.t + 1e-6 && o.t <= n.t + 1e-6 && (o.kind === 'grace' || o.t < n.t - 1e-6))) return;
      if (!p.dbl) p.dbl = 1; n.dbl = (p.dbl || 1) + 1; n.dblPrev = p;
    });

    // Gap (in beats) to the nearest other note the same limbs play: sets how wide timing windows can be.
    const cls = (n) => (isHand(n) ? 'h' : 'f');
    const all = notes.filter((n) => n.kind === 'main');
    for (const n of all) {
      let g = ex.beats;
      for (const o of all) {
        if (o === n || cls(o) !== cls(n)) continue;
        let d = Math.abs(o.t - n.t);
        if (d < 1e-6) continue;
        d = Math.min(d, ex.beats - d);
        if (d < g) g = d;
      }
      n.gapB = g;
    }
    ex.nMain = all.length;
    ex.hasAccents = mains.some((n) => n.accent) && mains.some((n) => !n.accent);
    ex.hasFlams = notes.some((n) => n.orn === 'flam');
    ex.hasDrags = notes.some((n) => n.orn === 'drag');
    ex.hasDoubles = mains.some((n) => n.dbl);
    ex.hasFeet = notes.some((n) => !isHand(n));
    ex.voices = [...new Set(notes.map((n) => n.voice).filter(Boolean))];
    return ex;
  }

  const flipHand = (h) => (h === 'R' ? 'L' : h === 'L' ? 'R' : h);

  function baseExercise(rud, flip) {
    const p = C.parse(rud.seq, rud.sub);
    if (flip) p.notes.forEach((n) => (n.hand = flipHand(n.hand)));
    return finish({ id: 'base', name: 'The rudiment', kit: false, rid: rud.id, beats: p.beats, slots: p.slots, sub: p.sub, notes: p.notes,
      desc: 'Play the rudiment on one pad, or set up two pads in Setup so the coach can check which hand you used.' });
  }

  // Repeat a pattern n times along the timeline.
  function repeatNotes(notes, beats, n) {
    const out = [];
    for (let k = 0; k < n; k++) out.push(...cloneNotes(notes, (c) => (c.t += k * beats)));
    return out;
  }
  const kitEx = (base, id, name, desc, notes, beats) =>
    finish({ id, name, kit: true, rid: base.rid, beats, sub: base.sub, notes, desc });

  // ---------- Applications: ways to use each rudiment on the kit ----------
  const APPS = [
    { id: 'split', name: 'Two drums', icon: '🥁',
      desc: 'Right hand on the floor tom, left hand on the snare. Splitting the hands across two drums makes unevenness obvious, and it’s an instant tom groove or fill texture.',
      make(base) {
        const notes = cloneNotes(base.notes, (n) => (n.voice = n.hand === 'R' ? 'tom3' : 'snare'));
        return kitEx(base, this.id, this.name, this.desc, notes, base.beats);
      } },
    { id: 'toms', name: 'Accents on toms', icon: '🎵',
      desc: 'Accents travel around the toms (high → mid → floor) while the taps stay quietly on the snare. This is how a rudiment turns into a melodic fill.',
      make(base) {
        const reps = base.beats < 4 && 4 % base.beats === 0 ? 4 / base.beats : 1;
        const notes = repeatNotes(base.notes, base.beats, reps);
        const acc = notes.filter((n) => n.kind === 'main' && n.accent).sort((a, b) => a.t - b.t);
        if (acc.length < 2) return null;
        const TOMS = ['tom1', 'tom2', 'tom3'];
        notes.forEach((n) => (n.voice = 'snare'));
        acc.forEach((n, i) => (n.voice = TOMS[i % 3]));
        notes.forEach((n) => { if (n.parent) n.voice = n.parent.voice; });
        return kitEx(base, this.id, this.name, this.desc, notes, base.beats * reps);
      } },
    { id: 'groove', name: 'Groove', icon: '🕺',
      desc: 'Right hand on the hi-hat, left hand on the snare, bass drum on 1 and 3. Whatever lands on beats 2 and 4 becomes a snare backbeat; other left-hand notes are ghost notes.',
      make(base, rud) {
        if (rud.noGroove || base.notes.some((n) => n.buzz)) return null;
        if (!(base.beats <= 4 ? 4 % base.beats === 0 : base.beats === 8)) return null;
        const reps = base.beats < 4 ? 4 / base.beats : 1, beats = base.beats * reps;
        const notes = repeatNotes(base.notes, base.beats, reps);
        for (const n of notes) {
          if (n.kind !== 'main') continue;
          const onBack = Math.abs(n.t - Math.round(n.t)) < 1e-6 && Math.round(n.t) % 2 === 1;
          if (onBack) { n.voice = 'snare'; n.accent = true; }
          else if (n.hand === 'R') n.voice = 'hihat';
          else { n.voice = 'snare'; n.accent = false; }
        }
        notes.forEach((n) => { if (n.parent) n.voice = 'snare'; });
        for (let b = 0; b < beats; b += 2) notes.push({ kind: 'main', t: b, sub: 1, hand: 'K', voice: 'kick', accent: false });
        return kitEx(base, this.id, this.name, this.desc, notes, beats);
      } },
    { id: 'fill', name: 'Fill', icon: '💥',
      desc: 'One bar of beat, then one bar of fill: the rudiment travels snare → high tom → mid tom → floor tom, and lands on crash + bass drum. Practise getting back into the groove cleanly!',
      make(base) {
        if (![1, 2, 4].includes(base.beats)) return null;
        const notes = [];
        for (let i = 0; i < 8; i++) notes.push({ kind: 'main', t: i / 2, sub: 2, hand: 'R', voice: i === 0 ? 'crash1' : 'hihat', accent: i === 0 || i % 2 === 0, time: true });
        notes.push({ kind: 'main', t: 1, sub: 1, hand: 'L', voice: 'snare', accent: true, time: true }, { kind: 'main', t: 3, sub: 1, hand: 'L', voice: 'snare', accent: true, time: true });
        notes.push({ kind: 'main', t: 0, sub: 1, hand: 'K', voice: 'kick', time: true }, { kind: 'main', t: 2, sub: 1, hand: 'K', voice: 'kick', time: true });
        const VO = ['snare', 'tom1', 'tom2', 'tom3'];
        const fill = repeatNotes(base.notes, base.beats, 4 / base.beats);
        fill.forEach((n) => { const beat = Math.floor((n.parent ? n.parent.t : n.t) + 1e-6); n.voice = VO[beat % 4]; n.t += 4; });
        notes.push(...fill);
        return kitEx(base, this.id, this.name, this.desc, notes, 8);
      } },
    { id: 'crash', name: 'Crash + kick accents', icon: '✨',
      desc: 'Every accent becomes Crash 1 and bass drum together; the taps stay on the snare. Great for band “hits” and for training accents across your limbs.',
      make(base) {
        const notes = cloneNotes(base.notes, (n) => (n.voice = 'snare'));
        const acc = notes.filter((n) => n.kind === 'main' && n.accent);
        if (!acc.length) return null;
        acc.forEach((n) => { n.voice = 'crash1'; notes.push({ kind: 'main', t: n.t, sub: n.sub, hand: 'K', voice: 'kick' }); });
        notes.forEach((n) => { if (n.parent) n.voice = 'snare'; });
        return kitEx(base, this.id, this.name, this.desc, notes, base.beats);
      } },
    { id: 'linear', name: 'Hands & feet', icon: '🦶',
      desc: 'Left-hand taps move to the bass drum, so no two limbs ever play together (a linear pattern). Builds hand–foot coordination and makes a punchy fill.',
      make(base, rud) {
        if (!rud.linear) return null;
        const notes = cloneNotes(base.notes, (n) => (n.voice = 'snare'));
        const lead = notes.find((n) => n.kind === 'main');
        const weak = lead && lead.hand === 'L' ? 'R' : 'L';
        let k = 0;
        notes.forEach((n) => { if (n.kind === 'main' && n.hand === weak && !n.accent && !n.orn) { n.hand = 'K'; n.voice = 'kick'; k++; } });
        if (k < 2) return null;
        return kitEx(base, this.id, this.name, this.desc, notes, base.beats);
      } },
    { id: 'regrid', name: 'New subdivision', icon: '🔁',
      desc: 'The same sticking over a different subdivision. The accents land in new places against the beat: a classic way to get more out of one rudiment, and the root of many polyrhythmic fills.',
      make(base, rud) {
        if (!rud.regrid) return null;
        const mains = base.notes.filter((n) => n.kind === 'main');
        const N = mains.length;
        const binary = [2, 4, 8].includes(base.sub);
        const gcd = (a, b) => (b ? gcd(b, a % b) : a);
        let pick = null;
        for (const s of binary ? [6, 3] : [4, 8]) {
          const L = (N * s) / gcd(N, s);
          if (L <= 32 && L / s <= 8) { pick = { s, L }; break; }
        }
        if (!pick) return null;
        const notes = [];
        for (let k = 0; k < pick.L; k++) {
          const src = mains[k % N];
          const t = k / pick.s;
          const group = base.notes.filter((n) => n === src || n.parent === src);
          notes.push(...cloneNotes(group, (c) => { c.t = t; c.sub = pick.s; c.voice = null; }));
        }
        const NAMES = { 3: '8th-note triplets', 6: '16th-note triplets', 4: '16th notes', 8: '32nd notes' };
        const ex = finish({ id: this.id, name: 'As ' + NAMES[pick.s], kit: false, rid: base.rid, beats: pick.L / pick.s, sub: pick.s, notes,
          desc: this.desc + ` Here it’s played as ${NAMES[pick.s]}.` });
        return ex;
      } },
  ];
  C.APPS = APPS;

  // The base rudiment plus every application that makes sense for it.
  C.exercisesFor = function (rud, flip) {
    const base = baseExercise(rud, flip);
    const out = [base];
    for (const a of APPS) {
      let ex = null;
      try { ex = a.make(base, rud); } catch (e) { console.warn('coach app', a.id, rud.id, e); }
      if (ex) { ex.icon = a.icon; out.push(ex); }
    }
    return out;
  };

  // A plain exercise from a pattern string (used by the technique lessons and the calibration).
  C.patternExercise = function (seq, sub, id, name) {
    const p = C.parse(seq, sub);
    return finish({ id: id || 'pattern', name: name || 'Pattern', kit: false, rid: null, beats: p.beats, slots: p.slots, sub, notes: p.notes, desc: '' });
  };

  C.STROKES = {
    F: { name: 'Full', desc: 'Starts high, ends high: let it rebound all the way back up.' },
    D: { name: 'Down', desc: 'Starts high, ends low: hit, then stop the stick close to the pad.' },
    T: { name: 'Tap', desc: 'Starts low, ends low: a small, relaxed stroke.' },
    U: { name: 'Up', desc: 'Starts low, ends high: play a soft note, then lift right after it.' },
  };

  // How many notes per second a tempo means for an exercise.
  C.notesPerSec = (ex, bpm) => (ex.nMain / ex.beats) * (bpm / 60);

  // Pad voices used in kit exercises (display order top → bottom of the staff).
  C.VOICES = {
    crash1: { name: 'Crash', pos: -2, x: true },
    hihat: { name: 'Hi-hat', pos: -1, x: true },
    ride: { name: 'Ride', pos: 0, x: true },
    tom1: { name: 'Tom 1', pos: 1 },
    tom2: { name: 'Tom 2', pos: 2 },
    snare: { name: 'Snare', pos: 3 },
    tom3: { name: 'Floor tom', pos: 5 },
    kick: { name: 'Kick', pos: 7 },
    hhpedal: { name: 'HH pedal', pos: 9, x: true },
  };
})(window.DV);
