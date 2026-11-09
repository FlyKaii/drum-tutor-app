# DrumTutor

Paste a YouTube link and get an interactive drum lesson: the drums are isolated and transcribed,
the song is split into parts, and a 3D drummer plays it in front of you while a note highway
scrolls underneath.

## Install

### Windows

Run **`DrumTutor-Setup-1.1.0.exe`**. You don't need admin rights or anything else installed: the
installer includes its own Python, ffmpeg and the AI separation models.

- Start DrumTutor from the Start menu or the desktop. It opens in your browser.
- **DrumTutor (allow phone on Wi-Fi)** lets a phone on the same network open
  `http://<pc-ip>:8765`. Windows may ask whether to allow network access.
- **Quit** in the app's top bar, or **Stop DrumTutor** in the Start menu, shuts it down.
- Songs and edits are saved in `%LOCALAPPDATA%\DrumTutor`. Uninstalling keeps them unless you tick
  the box to delete them.
- The installer isn't code-signed, so Windows SmartScreen may show "Windows protected your PC".
  Click *More info → Run anyway*.

### Mac or Linux

You need Python 3.10 or newer.

```bash
./run.sh
```

Then open <http://localhost:8000>. On first use it downloads the AI models (about 50 MB).

### Docker

```bash
docker build -t drumtutor . && docker run -p 8000:8000 -v drumtutor-data:/data drumtutor
```

## How a song is processed

1. **Download** with yt-dlp, or take an uploaded audio/video file.
2. **Separate the stems** (`backend/separation.py`) into a drum stem and a song-without-drums stem.
   The two always add back up to the original mix exactly, and the MP3s the player uses stay
   sample-aligned (this is tested). Engines, best first:
   - **Demucs**, if you install it yourself (`WITH_DEMUCS=1 ./run.sh`; adds about 1 GB of PyTorch).
   - **MDX-Net**, the KUIELab drum models run on ONNX. This is the default and what ships on Windows.
   - **HPSS**, a tuned harmonic/percussive split used only if nothing else can run.
3. **Beat grid**: the beat tracker runs on the mix plus the drum stem. The tempo is corrected
   when it locks to half or double time (judged from where the snares fall), then re-tracked and
   nudged onto the transcribed kick and snare hits so it follows tempo drift.
4. **Transcribe**: each hit's spectrum is split into kick/tom, snare and cymbal parts using
   learned templates (NNLS), so hits that happen together are each detected. Kick vs tom is
   decided by pitch, toms are split into high/mid/floor, and crashes and open hats are judged
   against the rest of the song. Kick resonance re-triggers are suppressed.
5. **Sticking**: R or L for each hand note, RF for kick, LF for hi-hat foot.
6. **Parts and fills**: a novelty curve over bar-by-bar harmony, timbre and drum pattern, with extra
   weight where a fill ends or a crash lands on a downbeat. Parts are named Intro, Verse, Chorus,
   Bridge or Outro.

## How well it works

All numbers come from the test songs in `tests/songgen.py`: five styles (rock, funk, half-time
ballad, electro, punk) built from real recorded drum kits, electric bass, guitar, piano and organ,
with slight human timing and room reverb. Because they're built from known parts, every number is
checked against the exact truth.

**Stem separation** (`tests/bench_separation.py`, SDR in dB, higher is better):

| Engine | Drum stem | Backing stem | Time per minute of audio |
|---|---|---|---|
| v1 (librosa HPSS defaults) | 4.1 | 4.6 | 12 s |
| HPSS, tuned | 8.6 | 9.1 | 12 s |
| **MDX-Net, balanced (default)** | **11.8** | **12.3** | 21 s |
| MDX-Net, best (`DRUMTUTOR_QUALITY=best`) | 11.9 | 12.4 | 75 s |

**Analysis** on the AI stems (`tests/eval_transcription.py --cv`, F1 score where 1.0 is perfect).
Each song is scored with templates learned only from the other four songs, so these are not
results on training data.

| Kick | Snare | Hi-hat | Crash | Toms | Beats | Bar starts | Parts | Fills |
|---|---|---|---|---|---|---|---|---|
| 0.93 | 0.78 | 0.50 | 0.45 | 0.56 | 0.97 | 0.96 | 0.63 | 0.93 |

Known limits:

- **Ride vs hi-hat is not detected automatically.** No timbre rule told them apart reliably across
  kits, so all cymbal time-keeping comes out as hi-hat. In Edit, *Replace Hi-hat with Ride* fixes a
  whole part in one click.
- **Drum-machine snares stacked on a kick** are often read as kick only.
- The beat grid assumes 4/4.
- The test songs aren't real records. Expect a good starting chart on real songs, then fix it in
  Edit; edits are saved per song.
- YouTube sometimes blocks downloads. Update yt-dlp (`.venv/bin/pip install -U yt-dlp`) or upload the
  audio file instead. Only download content you have the right to use; this tool is meant for
  personal practice.

## Practice features

| | |
|---|---|
| **Parts** | Song parts with bar ranges. ▶ plays from that part, ⟲ loops it. Fills get their own list, and "Fill coming in N beats" appears before each one. |
| **Looping** | Loop a part, loop 1/2/4/8 bars from here, set A and B, or drag across the bottom timeline. Loops snap to bars. |
| **Speed** | 25–150% with pitch kept. The tempo trainer speeds up by X% every N loops until it reaches your target. |
| **Count-in** | 1 or 2 bars before playing, optionally before every loop repeat. |
| **Metronome** | Follows the song's real tempo. Quarters, 8ths or 16ths. |
| **What you hear** | Full song, drums only, song without drums (to play along), or nothing. A synth can also play the chart notes. |
| **3D drummer** | Arms and legs follow the hits, with L/R/RF/LF labels and target rings on the next drum. Six camera views, a see-through body option and a left-handed mirror. |
| **Note highway** | Drag to scrub, Ctrl+scroll to zoom, hide lanes. Ghost notes are drawn smaller and open hats get an "o". |
| **Stepping** | `,` and `.` step note by note and say what's played and with which hand. ← and → move by bar, [ and ] by part. |
| **E-kit (MIDI)** | Plug in an electronic kit (Chrome or Edge) to get Perfect/Early/Late on every hit and a percentage per loop. |
| **Editing** | Add or remove notes, flip hands, mark open hats or ghost notes, replace one instrument with another in a range, redo sticking, nudge timing, split or rename parts, undo, save, export or import JSON. |
| **Sync** | A visual/audio offset slider, for Bluetooth latency. |

Press `?` in the app to see every keyboard shortcut.

## Development

```bash
pip install -r requirements.txt pytest httpx
python -m pytest                         # everything (about 2 min; downloads test samples once)
python -m pytest -m "not slow and not ui" # quick checks only
python tests/bench_separation.py 40      # stem benchmark
python tests/eval_transcription.py --cv  # transcription / beats / parts scores
```

The suite covers stem SDR floors, drums + backing reconstructing the mix, MP3 sample alignment,
engine fallback, accuracy floors and chart integrity (no double-booked hands, contiguous parts), the
full HTTP cycle (upload, analyze, edit, revert, delete) and a Playwright browser test (playback,
loops, tempo trainer, editing, stem switching, phone layout).

### Building the Windows installer

```bash
python packaging/windows/build.py   # -> dist/DrumTutor-Setup-<version>.exe
```

The build runs on Linux (needs `nsis` and `mingw-w64`) or on Windows (needs NSIS). It downloads the
official Windows CPython from NuGet and Windows builds of every dependency from PyPI, adds the app
and models, compiles the small `DrumTutor.exe` launcher, and packs a 64-bit, per-user NSIS
installer.

The build was checked under Wine:
- install, Start-menu and desktop shortcuts, and the Apps & Features entry
- launching and analyzing a song
- the browser UI test against the Windows build
- stopping the app, and an uninstall that removes everything

Wine 9.0 lacks one C-runtime function that numpy needs, so the test used Microsoft's
`ucrtbase.dll` in the Wine prefix. Real Windows 10 and 11 already include it.
