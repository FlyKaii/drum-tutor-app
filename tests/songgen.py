"""Realistic test songs with ground truth, built from recorded one-shots.

Each song gives: mix, drum stem, backing stem (sample-exact), drum note list, beat/downbeat
times, section list. Used to measure separation SDR and transcription accuracy.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field

import numpy as np
import librosa
import scipy.signal as sps

from fetch_samples import OUT as SAMPLES, fetch

SR = 44100
NOTE_NAMES = {"C": 0, "Cs": 1, "D": 2, "Ds": 3, "E": 4, "F": 5, "Fs": 6, "G": 7, "Gs": 8, "A": 9, "As": 10, "B": 11}


def midi_of(name):
    for k in sorted(NOTE_NAMES, key=len, reverse=True):
        if name.startswith(k) and name[len(k):].lstrip("-").isdigit():
            return 12 * (int(name[len(k):]) + 1) + NOTE_NAMES[k]
    raise ValueError(name)


_cache = {}


def load(path):
    if path not in _cache:
        y, _ = librosa.load(path, sr=SR, mono=True)
        y, _ = librosa.effects.trim(y, top_db=50)
        # remove the leading silence/latency so the hit is at sample 0
        on = np.argmax(np.abs(y) > np.abs(y).max() * 0.05)
        y = y[max(0, on - 32):]
        _cache[path] = y / (np.abs(y).max() + 1e-9)
    return _cache[path]


def kit(name):
    d = os.path.join(SAMPLES, "kits")
    wes = lambda s: load(os.path.join(d, "wes", s + ".wav"))
    if name == "wes":
        k = {s: wes(s) for s in ("kick", "snare", "hihat")}
        k.update(tom1=wes("tom"), tom2=librosa.effects.pitch_shift(wes("tom"), sr=SR, n_steps=-3),
                 floor=librosa.effects.pitch_shift(wes("tom"), sr=SR, n_steps=-7))
    else:
        g = lambda s: load(os.path.join(d, name, s + ".mp3"))
        k = {"kick": g("kick"), "snare": g("snare"), "hihat": g("hihat"), "tom1": g("tom1"), "tom2": g("tom2"), "floor": g("tom3")}
    k["ride"] = wes("ride")
    k["open"] = wes("openhat")
    if "crash" not in _cache:
        # long washy crash made from a stretched open hat
        oh = wes("openhat")
        c = librosa.effects.time_stretch(np.concatenate([oh, np.zeros(SR // 4)]), rate=0.3)
        c = sps.sosfilt(sps.butter(2, 3000, "hp", fs=SR, output="sos"), c)
        c = c * np.exp(-np.arange(len(c)) / SR / 0.9)
        _cache["crash"] = c / np.abs(c).max()
    k["crash"] = _cache["crash"]
    return k


def instrument_note(inst, midi, dur):
    d = os.path.join(SAMPLES, "inst", inst)
    files = [f[:-4] for f in os.listdir(d)]
    best = min(files, key=lambda f: abs(midi_of(f) - midi))
    y = load(os.path.join(d, best + ".mp3"))
    ratio = 2 ** ((midi - midi_of(best)) / 12)
    if abs(ratio - 1) > 1e-3:  # resample-style pitch shift
        idx = np.arange(0, len(y) - 1, ratio)
        y = np.interp(idx, np.arange(len(y)), y)
    n = int(dur * SR)
    y = y[:n].copy()
    fade = min(len(y), int(0.03 * SR))
    y[-fade:] *= np.linspace(1, 0, fade)
    return y


def add(buf, sig, t, gain=1.0):
    i = int(round(t * SR))
    if i >= len(buf) or i + len(sig) <= 0:
        return
    s = sig[: len(buf) - i] * gain
    buf[i: i + len(s)] += s


def room(y, decay=0.35, wet=0.12, seed=0):
    rng = np.random.default_rng(seed)
    n = int(decay * 2 * SR)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR / (decay / 3))
    ir = sps.sosfilt(sps.butter(2, 6000, "lp", fs=SR, output="sos"), ir)
    ir /= np.sqrt((ir ** 2).sum())
    return y + wet * sps.fftconvolve(y, ir)[: len(y)]


@dataclass
class Song:
    name: str
    bpm: float
    mix: np.ndarray = None
    drums: np.ndarray = None
    backing: np.ndarray = None
    notes: list = field(default_factory=list)      # (t, inst)
    beats: list = field(default_factory=list)
    downbeats: list = field(default_factory=list)
    sections: list = field(default_factory=list)   # (name, start, end)
    fills: list = field(default_factory=list)      # bar start time of fill bars


# --------------------------------------------------------------------------- patterns
# a pattern is a list of (beat_position, inst, velocity) within one 4/4 bar
def P_rock(cym="hihat", open_last=False):
    p = [(e / 2, cym, 0.9 if e % 2 == 0 else 0.6) for e in range(8)]
    if open_last:
        p[-1] = (3.5, "open", 0.8)
    return p + [(0, "kick", 1), (2, "kick", 1), (2.5, "kick", 0.8), (1, "snare", 1), (3, "snare", 1)]


def P_funk():
    p = [(s / 4, "hihat", 0.85 if s % 4 == 0 else (0.6 if s % 2 == 0 else 0.4)) for s in range(16)]
    return p + [(0, "kick", 1), (0.75, "kick", 0.8), (2.5, "kick", 0.9), (1, "snare", 1), (3, "snare", 1),
                (1.75, "snare", 0.25), (2.25, "snare", 0.25)]


def P_half(cym="ride"):
    p = [(e / 2, cym, 0.8 if e % 2 == 0 else 0.55) for e in range(8)]
    return p + [(0, "kick", 1), (1.5, "kick", 0.8), (2, "snare", 1)]


def P_four(cym="hihat"):
    p = [(b + 0.5, "open" if cym == "open" else "hihat", 0.8) for b in range(4)]
    return p + [(b, "kick", 1) for b in range(4)] + [(1, "snare", 0.9), (3, "snare", 0.9)]


def P_punk():
    p = [(e / 2, "hihat" if e % 2 == 0 else "hihat", 0.85) for e in range(8)]
    return p + [(e / 2, "kick", 0.9) for e in (0, 2, 4, 6)] + [(e / 2, "snare", 1) for e in (1, 3, 5, 7)]


def P_fill(kind=0):
    seqs = [
        ["snare"] * 4 + ["tom1"] * 2 + ["tom2"] * 2 + ["floor"] * 4 + ["snare"] * 4,
        ["tom1", "tom1", "tom2", "tom2", "floor", "floor", "kick", "floor"],
    ]
    s = seqs[kind % 2]
    step = 4 / len(s) if kind % 2 == 0 else 0.25
    start = 0 if kind % 2 == 0 else 2
    out = [(start + i * step, x, 0.8 + 0.2 * i / len(s)) for i, x in enumerate(s)]
    if kind % 2:
        out += [(0, "hihat", 0.9), (0.5, "hihat", 0.6), (1, "hihat", 0.9), (1.5, "hihat", 0.6), (0, "kick", 1), (1, "snare", 1)]
    return out


# --------------------------------------------------------------------------- arrangement
STYLES = {
    # name: bpm, kit, structure [(section, bars, pattern-fn, crash_on_first, fill_last)], backing instruments
    "rock": (118, "acoustic-kit", [("Intro", 4, lambda: P_rock(), True, False), ("Verse", 8, lambda: P_rock(open_last=True), True, True),
                                   ("Chorus", 8, lambda: P_rock("ride"), True, True), ("Verse", 8, lambda: P_rock(open_last=True), True, True),
                                   ("Chorus", 8, lambda: P_rock("ride"), True, False)], ("bass-electric", "guitar-electric")),
    "funk": (96, "wes", [("Intro", 4, P_funk, False, False), ("Verse", 8, P_funk, True, True), ("Chorus", 8, lambda: P_rock("ride"), True, True),
                         ("Verse", 8, P_funk, True, False)], ("bass-electric", "piano")),
    "ballad": (72, "acoustic-kit", [("Verse", 8, lambda: P_half("hihat"), False, True), ("Chorus", 8, P_half, True, True), ("Outro", 4, P_half, True, False)],
               ("bass-electric", "organ")),
    "electro": (126, "LINN", [("Intro", 8, lambda: P_four(), False, False), ("Drop", 16, lambda: P_four("open"), True, True), ("Outro", 8, lambda: P_four(), True, False)],
                ("bass-electric", "piano")),
    "punk": (176, "CR78", [("Verse", 8, P_punk, True, True), ("Chorus", 8, lambda: P_rock("ride"), True, True), ("Verse", 8, P_punk, True, False)],
             ("bass-electric", "guitar-electric")),
}
PROGRESSIONS = [[0, 5, 7, 3], [0, 8, 3, 10], [9, 5, 0, 7]]  # semitone offsets of chord roots


def make_song(style, seed=0, humanize=0.008, drift=0.0, drum_gain=1.0):
    fetch(quiet=True)
    bpm, kitname, structure, instruments = STYLES[style]
    rng = np.random.default_rng(seed)
    K = kit(kitname)
    nbars = sum(s[1] for s in structure)
    beat = 60 / bpm
    lead = 0.7
    # beat times with optional slow tempo drift (like a live band)
    beat_times = [lead]
    for i in range(nbars * 4 + 4):
        b = beat * (1 + drift * np.sin(i / 23.0))
        beat_times.append(beat_times[-1] + b)
    beat_times = np.array(beat_times)
    T = lambda bar, pos: np.interp(bar * 4 + pos, np.arange(len(beat_times)), beat_times)
    dur = T(nbars, 0) + 2.5
    n = int(dur * SR)
    drums = np.zeros(n)
    backing = np.zeros(n)
    song = Song(name=style, bpm=bpm)

    levels = {"kick": 1.0, "snare": 0.85, "hihat": 0.35, "open": 0.35, "ride": 0.35, "crash": 0.5, "tom1": 0.8, "tom2": 0.8, "floor": 0.85}
    bar = 0
    prog = PROGRESSIONS[seed % len(PROGRESSIONS)]
    root_bass = 40 if style != "ballad" else 38  # E2 / D2
    for sec_i, (sname, bars, pat, crash1, fill_last) in enumerate(structure):
        song.sections.append((sname, T(bar, 0) if bar else 0.0, T(bar + bars, 0)))
        for k in range(bars):
            b = bar + k
            hits = pat()
            if fill_last and k == bars - 1:
                hits = P_fill(sec_i)
                song.fills.append(T(b, 0))
            if crash1 and k == 0:
                hits = [h for h in hits if not (h[0] == 0 and h[1] in ("hihat", "ride", "open"))] + [(0, "crash", 1.0)]
            for pos, inst, vel in hits:
                t = T(b, pos) + rng.normal(0, humanize)
                v = vel * rng.uniform(0.85, 1.0)
                add(drums, K[inst], t, levels[inst] * v)
                song.notes.append((round(float(t), 4), {"open": "hihat"}.get(inst, inst)))
            # backing: bass on 8ths, chord stabs / pads
            root = root_bass + prog[b % 4]
            if bars and instruments[0]:
                for e in range(8):
                    if style == "ballad" and e % 2:
                        continue
                    add(backing, instrument_note(instruments[0], root + (12 if e == 6 and style == "funk" else 0), beat * (0.95 if style != "ballad" else 1.9)), T(b, e / 2), 0.55)
            chord = [root + 12, root + 19, root + 24] if style != "ballad" else [root + 24, root + 28, root + 31]
            inst2 = instruments[1]
            if inst2 in ("organ", "piano") and style in ("ballad", "electro"):
                for m in chord:
                    add(backing, instrument_note(inst2, m, beat * 3.8), T(b, 0), 0.22)
            elif inst2 == "piano":
                for pos in (0, 1.5, 2.5):
                    for m in chord:
                        add(backing, instrument_note(inst2, m, beat * 0.9), T(b, pos), 0.2)
            else:
                for e in range(8):
                    for m in chord[:2]:
                        add(backing, instrument_note(inst2, m, beat * 0.5), T(b, e / 2), 0.18)
        bar += bars

    drums = room(drums, 0.4, 0.15, seed) * drum_gain
    backing = room(backing, 0.6, 0.1, seed + 1)
    peak = max(np.abs(drums + backing).max(), 1e-9) / 0.89
    song.drums, song.backing = drums / peak, backing / peak
    song.mix = song.drums + song.backing
    song.beats = [float(x) for x in beat_times[: nbars * 4 + 1]]
    song.downbeats = [float(T(b, 0)) for b in range(nbars)]
    song.notes.sort()
    return song


def write(song, out_dir):
    import soundfile as sf
    os.makedirs(out_dir, exist_ok=True)
    for k in ("mix", "drums", "backing"):
        sf.write(os.path.join(out_dir, k + ".wav"), np.stack([getattr(song, k)] * 2, 1), SR)


if __name__ == "__main__":
    import sys
    out = sys.argv[1] if len(sys.argv) > 1 else "/tmp/songs"
    for st in STYLES:
        s = make_song(st)
        write(s, os.path.join(out, st))
        print(st, f"{len(s.mix) / SR:.1f}s", len(s.notes), "notes")
