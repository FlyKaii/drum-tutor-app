// Rudiment Coach: technique lessons. Content is static, trusted HTML written for this app.
(function (DV) {
  const C = (DV.coach = DV.coach || {});

  C.LESSONS = [
    {
      id: 'grip', icon: '✋', title: 'Grip & set-up',
      summary: 'Where to hold the stick, how tight, and how to sit.',
      html: `
<p>Good rudiments start with a relaxed, repeatable grip. Almost all modern players use <b>matched grip</b> (both hands the same).</p>
<h4>The fulcrum</h4>
<ul>
  <li>Pinch the stick between the <b>pad of the thumb</b> and the <b>first joint of the index finger</b> (some players use the middle finger), roughly a third of the way up from the butt end.</li>
  <li>The fulcrum is a <b>pivot, not a clamp</b>: the stick should be able to rock freely. The back fingers wrap loosely and guide it.</li>
  <li>Find the balance point: drop the stick onto the pad holding only the fulcrum. Slide your grip until it bounces back most freely. That's your spot.</li>
</ul>
<h4>Three hand positions</h4>
<ul>
  <li><b>German</b>: palms facing down. Mostly wrist, good for power and loud accents.</li>
  <li><b>French</b>: thumbs on top, palms facing each other. Mostly fingers, good for speed and soft, fast playing.</li>
  <li><b>American</b>: in between (about 45°). The all-rounder most drummers use most of the time.</li>
</ul>
<p>Switch between them depending on the music. A good default is American, sticks forming a relaxed “V” of about 90°.</p>
<h4>Sitting at the kit</h4>
<ul>
  <li>Throne high enough that your thighs slope slightly down towards the knees.</li>
  <li>Snare (or practice pad) around belt height, so the sticks can hit it with your forearms roughly level and elbows relaxed at your sides.</li>
  <li>Shoulders down, back straight but not stiff. Breathe!</li>
</ul>`,
    },
    {
      id: 'strokes', icon: '🪄', title: 'The four strokes',
      summary: 'Full, Down, Tap and Up: the building blocks of every accent pattern.',
      demo: true,
      html: `
<p>Every note you play starts at one height and ends at another. Moeller-style teaching breaks this down into four basic strokes.
Learn these and every accent pattern becomes simple.</p>
<table class="co-table">
  <tr><th>Stroke</th><th>Starts</th><th>Ends</th><th>Use it for</th></tr>
  <tr><td><b>Full</b></td><td>high</td><td>high</td><td>repeated accents: let the stick rebound right back up</td></tr>
  <tr><td><b>Down</b></td><td>high</td><td>low</td><td>an accent followed by quiet notes: hit, then <i>stop the stick low</i></td></tr>
  <tr><td><b>Tap</b></td><td>low</td><td>low</td><td>quiet notes between accents</td></tr>
  <tr><td><b>Up</b></td><td>low</td><td>high</td><td>the quiet note before an accent: play it, then <i>lift</i> as you rebound</td></tr>
</table>
<p>The coach labels every note with its stroke (the letters under the sticking), and the stick animation shows the motion.
Try the demo below: <b>Down → Tap → Tap → Up</b> on one hand is the classic accent exercise.</p>
<p class="co-tip">The most common accent mistake is a tap that's too loud right after an accent. The cure is a better <b>Down stroke</b>: freeze the stick close to the pad straight after the accent.</p>`,
    },
    {
      id: 'rebound', icon: '🏀', title: 'Rebound & the free stroke',
      summary: 'Let the stick do the work.',
      html: `
<p>A drumstick wants to bounce. The <b>free stroke</b> (or legato stroke) uses that: throw the stick down, let it hit, and let it come back up to where it started without forcing it.</p>
<ul>
  <li>Think <b>“throw and catch”</b>, or bouncing a basketball: your hand follows the stick, it doesn't drive it into the head.</li>
  <li>Don't “bury” the stick (hold it into the head). It chokes the sound and wastes energy.</li>
  <li>Drill: 8 slow free strokes per hand at the same height, then 8 on the other hand. Listen for identical sound and watch for identical height.</li>
</ul>
<p>Mesh heads like the TD-17's bounce more than an acoustic drum or a firm practice pad. Practise on a less bouncy surface sometimes too, so your hands do the work rather than the head.</p>`,
    },
    {
      id: 'heights', icon: '📏', title: 'Stick heights = dynamics',
      summary: 'Consistent heights give consistent volume.',
      html: `
<p>Volume comes from <b>stick height</b>, not from squeezing harder. Set heights and you get even dynamics automatically.</p>
<table class="co-table">
  <tr><th>Note</th><th>Height (guide)</th></tr>
  <tr><td>Accent</td><td>about 9–12″ (high)</td></tr>
  <tr><td>Tap / unaccented note</td><td>about 2–3″ (low)</td></tr>
  <tr><td>Ghost note</td><td>about 1″</td></tr>
  <tr><td>Grace note (flams, drags)</td><td>about 1–2″</td></tr>
</table>
<p>The coach reads the MIDI velocity of every hit, and checks that your accents stand out from your taps and that your taps are even.
After each pass, look at the <b>Accents</b> and <b>Evenness</b> readings.</p>
<p class="co-tip">Practise every rudiment at three volumes: very soft (everything low), medium, and loud (everything raised in proportion). Keep the <i>difference</i> between accents and taps.</p>`,
    },
    {
      id: 'doubles', icon: '✌️', title: 'Doubles & diddles',
      summary: 'Two even strokes per hand, at any speed.',
      html: `
<p>A <b>double stroke</b> (diddle) is two notes on one hand. The goal is that the second note sounds exactly like the first.</p>
<ul>
  <li><b>Slow</b>: two separate wrist strokes, same height.</li>
  <li><b>Medium</b>: one wrist motion that plays the first note, and the rebound gives you the second. Let the fingers help bring the stick back for it (often called a “pull”).</li>
  <li><b>Fast</b>: a small wrist “drop”, with the second note pulled in by the back fingers.</li>
</ul>
<h4>Drills</h4>
<ul>
  <li><b>Accent the second note</b>: RR&gt; LL&gt;. It feels odd, but it's the fastest way to strengthen a weak second stroke.</li>
  <li><b>Open–close–open</b>: start slow, accelerate to your top speed, then slow back down without a bump. Use the <b>Ramp</b> tempo mode.</li>
  <li>Play doubles on two drums (R floor tom, L snare) and listen for gaps between the hands.</li>
</ul>
<p class="co-tip">The coach compares the velocity and spacing of both notes of every double, and tells you if the second note is weak or crushed.</p>`,
    },
    {
      id: 'buzz', icon: '〰️', title: 'Buzz rolls',
      summary: 'Multiple bounces for a smooth, sustained roll.',
      html: `
<p>The <b>multiple bounce</b> (buzz or press) roll lets each stroke bounce several times, so the notes blend into a continuous sound.</p>
<ul>
  <li>Press slightly into the head with a little more pressure at the fulcrum, so the stick buzzes rather than bouncing once.</li>
  <li>Aim for the <b>same buzz length</b> on each hand, with each buzz just reaching the start of the next one so there are no gaps.</li>
  <li>The hands still play a steady pulse (16ths or triplets, depending on tempo). Buzz rolls are measured too.</li>
  <li>Don't choke the stick: a death grip stops the bounces.</li>
</ul>
<p>Mesh pads send a buzz as several quick MIDI hits. The coach counts each stroke by its first bounce and ignores the rest of the buzz.</p>`,
    },
    {
      id: 'flams', icon: '🔥', title: 'Flams',
      summary: 'A tight grace note into a full primary stroke.',
      html: `
<p>A flam is two notes so close together that they sound like one fat note: a quiet <b>grace note</b> just before a loud <b>primary</b> from the other hand.</p>
<ul>
  <li><b>Set-up</b>: grace stick 1–2″ above the pad, primary stick high (9–12″).</li>
  <li><b>Drop both at once</b>. The low stick lands first because it has less distance to travel. Don't try to time two separate notes.</li>
  <li><b>Swap heights</b> for alternating flams: the primary hand stops low (Down stroke) to become the next grace; the grace hand lifts (Up stroke) to become the next primary.</li>
  <li><b>Flat flam</b>: both land together. <b>Open flam</b>: grace too early, so you hear two notes. Aim for tight: roughly 15–45 ms apart.</li>
</ul>
<p class="co-tip">To check your flams properly, use <b>two pads</b> (Setup → Hands). Grace and primary then come from different pads, so the coach can measure the gap between them in milliseconds.
On one pad, some modules drop the second note of a very tight flam. If grace notes go missing, lower the snare's <i>mask time</i> in the TD-17 trigger settings.</p>`,
    },
    {
      id: 'drags', icon: '🌊', title: 'Drags (ruffs)',
      summary: 'Two soft grace notes from one bounce.',
      html: `
<p>A drag puts <b>two grace notes</b> before a primary note. They come from one hand as a soft, quick double.</p>
<ul>
  <li>Play the grace notes as <b>one low “drop” that bounces twice</b>, not as two wrist strokes.</li>
  <li>Keep them low (1–2″) and tight to the main note.</li>
  <li>Too open, and the drag sounds like a triplet. Too pressed, and it turns into a buzz.</li>
  <li>Practise drag taps and ratamacues slowly with the click until the drag sounds the same in both hands.</li>
</ul>`,
    },
    {
      id: 'method', icon: '🧠', title: 'How to practise',
      summary: 'The coach method: slow, accurate, measured, regular.',
      html: `
<ol>
  <li><b>Learn it slowly in Step mode</b>: the coach waits for each correct note, so you learn the sticking before worrying about time.</li>
  <li><b>Play along with the click</b> at a tempo where you score <b>90%+</b>. Accuracy first: speed comes from accurate repetition.</li>
  <li><b>Climb the speed ladder</b>: the coach adds a few BPM after each clean pass and backs off when it falls apart.</li>
  <li><b>Visit the edge, then come back</b>: briefly push past your clean tempo, then return 10–20 BPM below it and play relaxed.</li>
  <li><b>Lead with both hands</b>: every rudiment, both ways (Lead: L).</li>
  <li><b>Test your inner clock</b> with the <b>gap click</b>: the click drops out for a bar or two, and the coach checks whether you held the tempo.</li>
  <li><b>Apply it</b>: play every rudiment around the kit, in a groove and as a fill (the Applications row). This is what makes rudiments musical.</li>
  <li><b>Little and often</b>: 15–30 focused minutes a day beats one long session a week. The Routines tab builds a plan for you, and Progress tracks your best clean tempo for each rudiment.</li>
</ol>
<p class="co-tip">Keep your feet busy too: quarter notes on the bass drum or hi-hat pedal while you practise hand rudiments build independence. The coach ignores feet when you're on “The rudiment”.</p>`,
    },
    {
      id: 'relax', icon: '🧘', title: 'Relaxation & health',
      summary: 'Tension is the enemy of speed.',
      html: `
<ul>
  <li>Check in every few minutes: shoulders down, jaw loose, breathing normally.</li>
  <li>If your forearms burn, you're gripping too hard. Loosen the back fingers and let rebound help.</li>
  <li>Warm up with slow singles and doubles before fast work.</li>
  <li>Stop if anything hurts, especially sharp pain in the wrists or thumbs. Rest is part of practice.</li>
  <li>Protect your hearing: headphones at a sensible volume on the e-kit, and earplugs on acoustic drums.</li>
</ul>`,
    },
    {
      id: 'td17', icon: '🎛️', title: 'Getting the most from your TD-17',
      summary: 'Set the module up for accurate practice.',
      html: `
<ul>
  <li><b>Sensitivity</b>: in the module's trigger settings, make sure soft taps (1–2″) still register while full accents don't all max out at velocity 127. The coach needs that range to judge your dynamics.</li>
  <li><b>Double triggers</b>: if single strokes show up as two hits, raise <i>retrigger cancel</i> or <i>mask time</i> a little. If tight flams or doubles lose notes, lower the mask time.</li>
  <li><b>Two-pad practice</b>: put each hand on its own pad (e.g. R = floor tom, L = snare) and set them in Setup → Hands. The coach can then check your sticking and measure flams precisely.</li>
  <li><b>Latency</b>: run Setup → Calibrate once, so the timing grades match what you hear.</li>
  <li>The TD-17 has its own <b>Coach</b> functions (Time Check, Quiet Count and warm-ups). They pair well with this app.</li>
  <li>Head tension on mesh pads changes rebound. Tighter heads are bouncier; looser heads make your hands work harder (good practice!).</li>
</ul>`,
    },
  ];

  // Single-hand stroke demos for the "four strokes" lesson (shown on the stick animation).
  C.STROKE_DEMOS = [
    { id: 'full', label: 'Full strokes', seq: 'R> - R> - L> - L> -', sub: 2 },
    { id: 'dtu', label: 'Down · Tap · Tap · Up', seq: 'R> R R R L> L L L', sub: 4 },
    { id: 'tap', label: 'Taps', seq: 'R L R L R L R L', sub: 4 },
    { id: 'accent', label: 'Accent moves (paradiddle)', seq: 'R> L R R L> R L L', sub: 4 },
  ];
})(window.DV);
