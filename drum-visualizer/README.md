# DrumVis: reactive wall visuals for your e-kit

DrumVis is a full-screen visualizer that reacts to your **Roland TD-17** (or any MIDI drum kit) as you play.
Put it on a projector or TV and every hit drives the picture. Each drum has its own colour and its own effect.

![The scenes](preview.jpg)

It comes in two forms that run the same visuals:

- **Windows app (recommended for projecting).** It has its own window with no browser bars, MIDI access is automatic,
  it opens on your projector when one is connected, and it stops the display from sleeping.
- **Web page.** Open `index.html` in Chrome or Edge. Nothing to install.

## Windows app

### Get it

- **Portable:** `DrumVis-Portable-1.4.0.exe` is a single file. Double-click to run, no install.
- **Installer:** `DrumVis-Setup-1.4.0.exe` adds a Start menu and desktop shortcut.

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
npm run dist     # build dist/DrumVis-Setup-1.4.0.exe and dist/DrumVis-Portable-1.4.0.exe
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

Every scene also follows how hard and how often you're playing. Ghost notes give small reactions and accents give big ones.
Grabbing a cymbal to choke it (TD-17 aftertouch) cuts its effect short in the scenes that use cymbal trails.

## Controls

| Key | Action |
|-----|--------|
| `1`–`9`, `0`, `-`, `=`, `[`, `]` | Jump to a scene (`0` = Inferno, `-` = Anime Impact, `=` = Area 51, `[` = Aero Dream, `]` = Dance Floor) |
| `←` / `→` | Previous / next scene |
| `A` | Auto-cycle (off → ~20 s → ~45 s → ~90 s). Waits for your next **crash** before switching, so changes land on the beat. |
| `C` | Shift the whole colour palette |
| `B` | Blackout (fade to black and back) |
| `D` | Demo groove on/off |
| `F` | Fullscreen |
| `M` / `Esc` | Menu and settings |
| `H` | Pin the control bar (by default it hides when the mouse is still) |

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
**kit number = scene number** (kit 1 → scene 1, kit 14 → scene 14), or to ignore the dial.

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
- **Music input.** Lets the Area 51 UFO and the Aero Dream ring react to music. See below.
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
- Area 51, Aero Dream and Dance Floor are 3D. If they stutter on an older laptop, set **Render quality** to 75% or 50%.
- Dark rooms look best. On a washed-out projector, try Synthwave, Equalizer or Lava Lamp, which have more solid colour.

## Credits

The Area 51, Aero Dream and Dance Floor scenes use [three.js](https://threejs.org) r159 (MIT licence, see `js/vendor/three.LICENSE`). Everything else, including the alien, the Aero world and the dancer, is drawn in code.

## Adding your own scene

Each scene is one file in `js/scenes/` that calls `DV.registerScene({ id, name, desc, create() { … } })`.
`create()` returns an object with `resize(W, H)`, `enter()`, `hit(event, state)`, `update(dt, state)` and `draw(ctx, state)`,
and optionally `choke(event)`. Add a `<script>` tag for it in `index.html` and it shows up in the menu automatically.
A hit event looks like `{ pad: 'snare', group: 'snare', zone: 'rim', vel: 0..1 }`.
