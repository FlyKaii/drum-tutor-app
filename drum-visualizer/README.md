# DrumVis: reactive wall visuals for your e-kit

DrumVis is a full-screen visualizer that reacts to your **Roland TD-17** (or any MIDI drum kit) as you play.
Put it on a projector or TV and every hit drives the picture. Each drum has its own colour and its own effect.

![The nine scenes](preview.jpg)

No install and no build step. It's plain HTML and JavaScript and runs in **Chrome or Edge**, which support Web MIDI.

## Quick start

1. Connect the TD-17 to your computer with a USB cable (the module's USB COMPUTER port).
   If the computer doesn't detect it, install the TD-17 USB driver from Roland's support site.
2. Open `index.html` in Chrome or Edge, and allow MIDI access when the browser asks.
   - If the browser won't give MIDI access to a local file, serve the folder instead:
     ```
     cd drum-visualizer
     python3 -m http.server 8000
     ```
     then open <http://localhost:8000>.
3. The start screen should show your TD-17 as connected. Click **Start fullscreen** and play.

You can try it without the kit: press **D** for a built-in demo groove, or play the keyboard drums (listed below).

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

Every scene also follows how hard and how often you're playing. Ghost notes give small reactions and accents give big ones.
Grabbing a cymbal to choke it (TD-17 aftertouch) cuts its effect short in the scenes that use cymbal trails.

## Controls

| Key | Action |
|-----|--------|
| `1`–`9` | Jump to a scene |
| `←` / `→` | Previous / next scene |
| `A` | Auto-cycle (off → ~20 s → ~45 s → ~90 s). Waits for your next **crash** before switching, so changes land on the beat. |
| `C` | Shift the whole colour palette |
| `B` | Blackout (fade to black and back) |
| `D` | Demo groove on/off |
| `F` | Fullscreen |
| `M` / `Esc` | Menu and settings |
| `H` | Pin the status bar (by default it hides when the mouse is still) |

**Keyboard drums** for testing: `Space` kick · `S` snare · `X` cross-stick · `Z` rim · `Q`/`W` hi-hat closed/open ·
`P` hi-hat pedal · `E` `R` `T` toms · `Y` `U` crashes · `I` ride · `O` ride bell · `L` aux.

## Settings (press M)

- **Auto-cycle and shuffle.** Leave it running through a whole set.
- **Colour shift.** Rotates every pad's colour.
- **Render quality.** Drop to 75% or 50% if an older laptop struggles at projector resolution.
- **Intensity / soft-hit boost.** Tune how strongly the visuals react to your dynamics.
- **MIDI input and channel.** By default it listens to every input on every channel. The TD-17 sends on channel 10.
- **Pad mapping.** The defaults are the TD-17 factory note numbers. If you've changed notes on the module, or use a different kit,
  click **Learn** next to a pad and hit that pad on your kit. The status bar shows the note number and velocity of every incoming
  hit, which helps with troubleshooting.

Settings and mappings are saved in the browser, so they persist between sessions.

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

- Use **Start fullscreen** on the computer that drives the projector. Move the window to that display first if you have more than one screen.
- The page asks the OS to keep the screen awake while it's running.
- Dark rooms look best. On a washed-out projector, try Synthwave, Equalizer or Lava Lamp, which have more solid colour.

## Adding your own scene

Each scene is one file in `js/scenes/` that calls `DV.registerScene({ id, name, desc, create() { … } })`.
`create()` returns an object with `resize(W, H)`, `enter()`, `hit(event, state)`, `update(dt, state)` and `draw(ctx, state)`,
and optionally `choke(event)`. Add a `<script>` tag for it in `index.html` and it shows up in the menu automatically.
A hit event looks like `{ pad: 'snare', group: 'snare', zone: 'rim', vel: 0..1 }`.
