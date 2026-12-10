# DrumVis: reactive wall visuals for your e-kit

DrumVis is a full-screen visualizer that reacts to your **Roland TD-17** (or any MIDI drum kit) as you play.
Put it on a projector or TV and every hit drives the picture. Each drum has its own colour and its own effect.

![The scenes](preview.jpg)

![Rock Fest ’95, Pixel Quest and Hellscape](flyworlds-preview.jpg)

It comes in two forms that run the same visuals:

- **Windows app (recommended for projecting).** It has its own window with no browser bars, MIDI access is automatic,
  it opens on your projector when one is connected, and it stops the display from sleeping.
- **Web page.** Open `index.html` in Chrome or Edge. Nothing to install.

## Windows app

### Get it

- **Portable:** `DrumVis-Portable-1.6.0.exe` is a single file. Double-click to run, no install.
- **Installer:** `DrumVis-Setup-1.6.0.exe` adds a Start menu and desktop shortcut.

Both are built automatically by GitHub Actions (`.github/workflows/drumvis-windows.yml`) on every change to this folder.
Download them from the repository's **Actions** tab: open the latest *Build DrumVis for Windows* run and get the **DrumVis-Windows** artifact.

The app isn't code-signed, so the first time you run it Windows SmartScreen may say *"Windows protected your PC"*.
Click **More info → Run anyway**.

### Using it

1. Connect the TD-17 to the PC by USB (the module's USB COMPUTER port). If Windows doesn't detect it, install the TD-17 USB driver from Roland's support site.
2. Launch DrumVis. With a projector connected, the window opens on the projector rather than the laptop screen.
3. Click **Start fullscreen** and play.

Extra keys in the app: **F11** toggles fullscreen, and **F9** moves the window to the next display and makes it fullscreen there.
The app remembers its window position for next time.

> On Windows only one program at a time can use a MIDI device. If DrumVis shows "MIDI: unavailable",
> close any DAW or Roland app that has the TD-17 open, then restart DrumVis.

### Building it yourself

Requires [Node.js](https://nodejs.org) 20 or newer:

```
cd drum-visualizer
npm install
npm start        # run the app
npm run dist     # build dist/DrumVis-Setup-1.6.0.exe and dist/DrumVis-Portable-1.6.0.exe
```

## Web version

1. Connect the kit as above.
2. Open `index.html` in Chrome or Edge, and allow MIDI access when asked.
   - If the browser won't give MIDI access to a local file, serve the folder instead:
     ```
     cd drum-visualizer
     python3 -m http.server 8000
     ```
     then open <http://localhost:8000>.
3. Click **Start fullscreen** and play.

You can try either version without the kit: press **D** for a built-in demo groove, or play the keyboard drums (listed below).

## Scenes

| # | Scene | What reacts |
|---|-------|-------------|
| 1 | **Neon Rings** | The kit drawn in light. Each pad blooms where it sits on your kit. |
| 2 | **Hyperspace** | Starfield. Kick = warp boost, snare = colour shift, toms = comet bursts, cymbals = nebulae, ride = barrel roll. |
| 3 | **Equalizer** | Mirrored LED spectrum. Kick in the middle, toms and snare next, cymbals on the outer edges. |
| 4 | **Fireworks** | Crashes launch shells (edge hits make "willow" shells), toms burst in rings, snare crackles, kick lights the fountain. |
| 5 | **Kaleidoscope** | Every hit drops a shape into an 8-fold mirror. Energy speeds up the spin. |
| 6 | **Synthwave** | Retro sun and neon grid. Kick drives the grid, each tom raises its own mountain range, cymbals shoot stars. |
| 7 | **Tunnel** | Fly through rings of light. Hits light up rings that rush past you; crashes reshape the tunnel. |
| 8 | **Lava Lamp** | One molten blob per drum. Hits swell and shove them, and they merge together. |
| 9 | **Orbit Scope** | A circular oscilloscope inside a feedback loop. Each drum has its own waveform. |
| 10 | **Inferno** | A live flame simulation fed by your playing. Idle is a low campfire; kick makes it roar, snare throws fireballs, toms shoot jets from the floor, hats kick up embers, and crashes turn it into magic fire in the cymbal's colour. |
| 11 | **Anime Impact** | Dusk city with falling sakura. Kick = focus lines and ドン!, snare = speed lines and バン!, toms = impact stars, crash = an inverted impact frame and a petal gust, hi-hats flicker the city's windows, ride bell = sparkles and キン!. |
| 12 | **Area 51** | A 3D grey alien stands at the Area 51 fence at night, under a flickering sodium street lamp, with a UFO hovering over the desert. Every drum pulls a different funny face: kick = shocked "O" mouth, snare = blowing a raspberry, rim = wink, cross-stick = unimpressed, toms = puffed cheeks / kissy face / big grin, hi-hat = eyebrow bounce or a slow blink, hi-hat pedal = head nod, crashes = full scream, ride = skeptical squint, ride bell = glowing eyes, aux = derp. The UFO's LEDs cycle colour and its tractor beam rises and falls with **music playing on your PC** (see [Music input](#music-input)). Needs a graphics card with WebGL (any PC from the last ten years). |
| 13 | **Aero Dream** | A glossy early-2000s "Frutiger Aero" world: rolling green hills, shiny turquoise water, soap bubbles, puffy clouds and glowing light ribbons, with the camera flying through it on an endless loop. A glass ring waveform floats in the middle of the screen. Kick = the ring pumps, a halo shoots out, the water ripples and the flight speeds up; snare and toms = waves race around the ring and spray bubbles; hi-hats = fine shimmer and twinkling sparkles; crashes = the ring goes wild, the light ribbons blaze, a lens flare and a chunky glossy 2000s sticker ("WICKED!", "MEGA!"…); ride bell = the centre orb lights up; aux = the ring twists in 3D. The tube flashes each pad's colour, and with music input on the ring breathes with the bass. Needs WebGL. |
| 14 | **Dance Floor** | A goofy, lanky 3D dancer (loud holiday shirt, belly out, droopy mustache, sandals) on a smoky purple-and-blue stage with a glossy floor. Every pad is a dance move. Kick = he jumps (fast kicks become little hops); the busy pads get quick moves so they keep up: snare = body roll, rim = shoulder shimmy, closed hi-hat = MJ-style tiptoe, open hi-hat = a smug tiptoe hold, hi-hat pedal = head nod, ride = shoulder bounce. The rest are set pieces: cross-stick = disco point, ride bell = point and wink, tom 1 = the sprinkler, tom 2 = funky chicken, floor tom = belly wiggle, crash 1 = spin with jazz hands, crash 2 = an attempt at the splits, aux = the floss. Needs WebGL. |
| 15 | **Rock Fest ’95** | Fly over a 90s open-air rock festival at night, filmed on a camcorder (VHS date stamp, tracking glitches). The camera swoops low over the crowds, through lighting-truss gates and over the stage roofs. A chrome ring of VU meters around a speaker cone floats in the middle and plays along like Aero Dream's ring: kick = the cone pumps, a halo shoots out and the flight speeds up; snare and toms = waves race round the ring; crashes = fireworks, a VHS glitch and a ransom-note word ("ROCK ON!", "ENCORE!"). **The festival plays along too:** every person in the crowd, stage beam, PA speaker cone, pyro jet, searchlight, string light and Ferris-wheel bulb listens to a random drum, so different parts of the crowd jump and fist-pump to different drums and crashes set off a random handful of everything at once. Needs WebGL. |
| 16 | **Pixel Quest** | A 16-bit video-game world in chunky pixels: fly over floating voxel islands above a sea of clouds, through checkpoint hoops (+1000) and along trails of spinning coins that you collect as you pass (+100). A rainbow ring of blocks with a spinning gem in the middle plays along, and a game HUD keeps your score, coins, hi-score, stage and a combo counter that climbs while you keep playing. **The world plays along too:** every island ripples outwards when its drum hits, jelly-cube critters hop, floating blocks bump and pop out coins, coins jump and spin, trees shake, clouds puff, hoops flash and treasure chests fly open and spray gems on crashes. Crashes also bring pixel fireworks and words like "PERFECT!" and "LEVEL UP!". Needs WebGL. |
| 17 | **Hellscape** | Fly down a river of lava through a burning canyon, under giant ribcage arches, past demon idols carved into the cliffs and up over the smoking plateaus. A molten ring with obsidian thorns floats in the middle with a demon's eye: its slit pupil dilates on the kick, it glances towards each drum you hit and it blinks when you close the hi-hat. **The underworld plays along too:** patches of lava and the cracks in the rock glow in each drum's colour, ribs and obsidian spires light their veins, braziers flare, lava geysers erupt, idols open their jaws and breathe fire, and lost souls flare up. Crashes bring lightning and fiery words ("HELLFIRE!", "INFERNO!"); the kick shakes the screen. Needs WebGL. |

Every scene also follows how hard and how often you're playing. Ghost notes give small reactions and accents give big ones.
Grabbing a cymbal to choke it (TD-17 aftertouch) cuts its effect short in the scenes that use cymbal trails.

## Rudiment Coach

Press **K** (or the **🥁 Rudiment Coach** button on the start screen, or **Coach** in the control bar) to open a practice area
that is separate from the visuals. It teaches all **40 PAS International Drum Rudiments** and grades you as you
play along on the TD-17. Press **Esc** (twice, if something is playing) to go back to the visuals.

**On another monitor:** click **⧉ Pop out** in the coach's top bar to move the coach into its own window. Drag it to
your second screen (or press **F9** in the Windows app to send it to the next display, **F11** for fullscreen) while the
visuals carry on in the main window. Both windows hear the kit. In the Windows app the coach window opens on a
different display from the visuals and remembers where you put it. **⤓ Dock** puts the coach back in the main window,
and pressing **K** in the main window brings the coach window to the front. Your progress and settings are shared.

![The Rudiment Coach](coach-preview.jpg)

**Practice tab**

- **All 40 rudiments**, grouped into rolls, diddles, flams and drags. Search by name or number. Each one has proper
  notation (accents, flams, drags, buzz strokes, tuplets), the sticking, the counting (1 e & a / 1 trip let) and the
  **stroke type of every note**: Full, Down, Tap or Up. Its info panel has *how to play it*, *common mistakes* and
  *where you'll use it*.
- **Ways to apply it on the kit.** Every rudiment comes with up to eight exercises:
  the rudiment on its own, split across two drums, accents moved to the toms, a groove (right hand on the hi-hat,
  left on the snare, backbeat on 2 and 4), a one-bar fill that travels around the toms after a bar of time,
  accents on crash + bass drum, a linear hands-and-feet version, and the rudiment re-grouped into a new subdivision
  (for example a paradiddle as 16th-note triplets).
- **Play along.** After a count-in, every note scrolls towards the playhead in its own lane (left hand, right hand, or
  one lane per drum for the kit exercises). Each hit is graded *perfect / good / early / late / miss*, with its
  timing in milliseconds and a running accuracy ring and streak.
- **Coach feedback** after every pass (about two bars). It tells you, in plain words, the one or two things to fix
  first: rushing or dragging, uneven timing, one hand later than the other, wrong hand, wrong drum, accents that
  don't stand out, loud notes after an accent (use a Down stroke), weak or crushed doubles, flat or open flams,
  loud grace notes, and pad double-triggers.
- **Listen** plays the exercise for you, panned left/right by hand. **Step mode** waits for each correct note, so you
  can learn the sticking with no tempo at all.
- **Tempo tools:** tap tempo, a **speed ladder** (+N BPM after every clean pass, down a step after a bad one), and a
  **slow–fast–slow ramp**. Click on quarters, 8ths, triplets, 16ths or just 2 & 4, plus a **gap click** that drops out for
  a bar or more to test your inner clock. **Lead R / Lead L** flips the sticking.
- **Stick heights animation** shows both sticks moving through the exercise at the right heights (accent ~12″,
  tap ~3″, grace ~1″).
- **Hands-free start/stop:** hit Crash 2 (or the pad you pick in Setup) to start or stop without putting the sticks down.

**Technique tab:** short lessons on grip and set-up, the four strokes (with an animated demo), rebound and the free
stroke, stick heights, doubles, buzz rolls, flams, drags, how to practise (slow, accurate, relaxed, regular) and how to
set the TD-17 up for practice.

**Routines tab:** timed practice plans (*Daily mix, Foundations, Speed builder, Roll / Flam / Drag workout,
Make it music*) of 10–30 minutes. Each rudiment starts automatically and switches lead hand halfway.

**Progress tab:** practice streak, minutes per day for the last 14 days, and your best *clean* tempo (a pass at 90%+
accuracy) for every rudiment against its goal tempo. Everything is stored on this computer only.

**Setup tab (do this first):**

1. **Calibrate.** Hit any pad along with 24 clicks. The coach measures the delay between hearing the click and your
   hit arriving (audio output + MIDI) and corrects the grading for it.
2. **Hands.** MIDI can't tell which stick hit a pad. Choose *Two pads: one per hand* (for example right hand on the
   floor tom, left on the snare; or press *Learn R pad* / *Learn L pad* and hit the pads) and the coach checks your
   sticking and measures flam spacing precisely. With *Any pad* it grades timing and dynamics only.
3. **Grading:** Relaxed, Normal or Strict timing windows.

Coach keys: `Space` play / stop, `L` listen, `W` step mode, `↑`/`↓` tempo ±5 (`Shift` ±1), `T` tap tempo,
`←`/`→` rudiment, `[`/`]` exercise, `H` lead hand, `G` guide sound, `Esc` stop / back to the visuals (in the pop-out window `Esc` only stops).
With no kit connected, `F` and `J` play left and right strokes (`Shift` for an accent) and `N` plays the bass drum.

Tips for the TD-17 when practising: turn the module's metronome off (the coach has its own click), and if single
strokes trigger twice, raise the pad's *Retrigger Cancel* or *Mask Time* setting.

## Controls

| Key | Action |
|-----|--------|
| `1`–`9`, `0`, `-`, `=`, `[`, `]`, `;`, `'`, `\` | Jump to a scene (`0` = Inferno, `-` = Anime Impact, `=` = Area 51, `[` = Aero Dream, `]` = Dance Floor, `;` = Rock Fest ’95, `'` = Pixel Quest, `\` = Hellscape) |
| `←` / `→` | Previous / next scene |
| `A` | Auto-cycle (off → ~20 s → ~45 s → ~90 s). Waits for your next **crash** before switching, so changes land on the beat. |
| `C` | Shift the whole colour palette |
| `B` | Blackout (fade to black and back) |
| `D` | Demo groove on/off |
| `F` | Fullscreen |
| `M` / `Esc` | Menu and settings |
| `H` | Pin the control bar (by default it hides when the mouse is still) |
| `K` | Open the Rudiment Coach |

### Mouse

Everything can be done with the mouse:

- **Move the mouse** to bring up the control bar at the bottom: previous/next scene, a scene picker (click the scene name),
  auto-cycle, colours, demo groove, blackout, pin the bar, fullscreen and settings. Hover any button to see its keyboard shortcut.
- **Scroll** over the visuals to change scene.
- **Right-click** the visuals to open settings, and **double-click** to toggle fullscreen.
- **Click a pad name** in the status row to trigger that drum.

### TD-17 kit dial

Turning the kit dial on the TD-17 changes scene. The module sends a MIDI Program Change for each kit step, and DrumVis
turns that into next/previous scene. In settings (**TD-17 kit dial**) you can choose instead to have
**kit number = scene number** (kit 1 → scene 1, kit 17 → scene 17), or to ignore the dial.

- The dial changes the kit **sound** too. To keep one sound while you flip through scenes, copy your favourite kit into a few
  neighbouring user kit slots on the module.
- If turning the dial does nothing, check the status row: it shows `kit dial → program N` whenever a program change arrives.
  If nothing appears, look in the module's MIDI settings (SETUP → MIDI) for the option that transmits program changes, and switch it on.

### Keyboard drums

For testing: `Space` kick · `S` snare · `X` cross-stick · `Z` rim · `Q`/`W` hi-hat closed/open ·
`P` hi-hat pedal · `E` `R` `T` toms · `Y` `U` crashes · `I` ride · `O` ride bell · `L` aux.

## Settings (press M)

- **Auto-cycle and shuffle.** Leave it running through a whole set.
- **Colour shift.** Rotates every pad's colour.
- **Render quality.** Drop to 75% or 50% if an older laptop struggles at projector resolution.
- **Intensity / soft-hit boost.** Tune how strongly the visuals react to your dynamics.
- **Music input.** Lets the Area 51 UFO and the rings in Aero Dream, Rock Fest ’95, Pixel Quest and Hellscape react to music. See below.
- **MIDI input and channel.** By default it listens to every input on every channel. The TD-17 sends on channel 10.
- **Pad mapping.** The defaults are the TD-17 factory note numbers. If you've changed notes on the module, or use a different kit,
  click **Learn** next to a pad and hit that pad on your kit. The status bar shows the note number and velocity of every incoming
  hit, which helps with troubleshooting.

Settings and mappings are saved in the browser, so they persist between sessions.

## Music input

The UFO in **Area 51** listens to the sound going into or out of your PC: its LED ring spins faster and brighter with the music,
flashes on the beat, and its tractor beam stretches down to the ground on loud bass and pulls back up in quiet parts.
Press **M** and choose what to listen to under **Music input → Listen to**:

- **This PC's sound.** Whatever is playing on the computer: Spotify, YouTube, a backing track.
  - In the **Windows app** this just works. Nothing is recorded or sent anywhere; the sound is only measured.
  - In **Chrome or Edge**, the browser asks you to share your screen. Pick **Entire screen**, tick **Share system audio**,
    and click **Share**. (The picture is thrown away; only the sound is used.) The browser asks again each time you start.
- **A microphone or line-in.** Every audio input on the PC is listed. A mic hears the room (drums included). Over USB the TD-17 can also
  appear as an audio input carrying the kit's sound, which makes the UFO react to your own playing.

Use **Music sensitivity** if the beam barely moves (slide right) or is always fully down (slide left). The bar under it shows the level,
and a small ♪ meter appears in the status bar while music input is on. The setting is remembered, and listening starts again when you click Start.

## Default TD-17 note map

| Pad | Notes |
|-----|-------|
| Kick | 36 |
| Snare | 38 head · 40 rim · 37 cross-stick |
| Tom 1 / Tom 2 / Floor tom | 48/50 · 45/47 · 43/58 (head/rim) |
| Hi-hat | 46 open bow · 26 open edge · 42 closed bow · 22 closed edge · 44 pedal |
| Crash 1 / Crash 2 | 49/55 · 57/52 (bow/edge) |
| Ride | 51 bow · 59 edge · 53 bell |
| Aux | 27 / 28 |

The hi-hat pedal position (CC4) and cymbal chokes (polyphonic aftertouch) are read as well.

## Projector tips

- In the Windows app, **F9** sends the window to the projector. In a browser, drag the window to the projector display before clicking **Start fullscreen**.
- Both versions keep the screen awake while running.
- Area 51, Aero Dream, Dance Floor, Rock Fest ’95, Pixel Quest and Hellscape are 3D. If they stutter on an older laptop, set **Render quality** to 75% or 50%.
- Dark rooms look best. On a washed-out projector, try Synthwave, Equalizer or Lava Lamp, which have more solid colour.

## Credits

The Rudiment Coach follows the Percussive Arts Society's 40 International Drum Rudiments. Its teaching notes
draw on the standard Moeller-style four-stroke approach (Full, Down, Tap, Up) and common teaching practice for flams,
drags, doubles and buzz rolls. All sounds are synthesised, and every exercise is generated from the stickings in
`js/coach/rudiments.js`.

The 3D scenes (Area 51, Aero Dream, Dance Floor, Rock Fest ’95, Pixel Quest and Hellscape) use [three.js](https://threejs.org) r159 (MIT licence, see `js/vendor/three.LICENSE`). Everything else, including the alien, the Aero world, the dancer, the festival, the pixel world, the pixel font and the underworld, is made in code. The three fly-through worlds share `js/scenes/flykit.js` (flight path, ring waveform and the drum-reactive prop shaders).

## Adding your own scene

Each scene is one file in `js/scenes/` that calls `DV.registerScene({ id, name, desc, create() { … } })`.
`create()` returns an object with `resize(W, H)`, `enter()`, `hit(event, state)`, `update(dt, state)` and `draw(ctx, state)`,
and optionally `choke(event)`. Add a `<script>` tag for it in `index.html` and it shows up in the menu automatically.
A hit event looks like `{ pad: 'snare', group: 'snare', zone: 'rim', vel: 0..1 }`.
