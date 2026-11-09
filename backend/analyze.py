"""
Song -> drum tutorial pipeline.

  1. get audio        (yt-dlp for YouTube links, or an uploaded file)
  2. separate drums   (Demucs if installed, otherwise HPSS fallback)
  3. beat / bar grid  (librosa beat tracker + downbeat phase estimate)
  4. transcribe drums (band-energy onset classifier -> kick/snare/hihat/toms/cymbals)
  5. sticking         (L/R hand assignment, RF/LF feet)
  6. sections + fills (bar-synchronous self-similarity segmentation)

Output: <out_dir>/chart.json plus mix.m4a / drums.m4a / backing.m4a for the player.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile

import numpy as np
import librosa
import soundfile as sf

AN_SR = 44100
HOP = 441  # 10 ms frames
N_FFT = 2048

HAND_INSTS = {"hihat", "ride", "crash", "snare", "tom1", "tom2", "floor"}
CYMBALS = {"hihat", "ride", "crash"}
# left-to-right position on the kit (drummer's view), used for sticking decisions
KIT_X = {"hihat": -0.6, "crash": -0.5, "snare": -0.28, "tom1": -0.15, "tom2": 0.17, "floor": 0.5, "ride": 0.7}


def _noop(*_a, **_k):
    pass


def ffmpeg_exe() -> str:
    """System ffmpeg if present, otherwise the one bundled with imageio-ffmpeg (Windows package)."""
    env = os.environ.get("DRUMTUTOR_FFMPEG")
    if env and os.path.exists(env):
        return env
    found = shutil.which("ffmpeg")
    if found:
        return found
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as e:  # noqa: BLE001
        raise RuntimeError("ffmpeg not found. Install ffmpeg or `pip install imageio-ffmpeg`.") from e


def _run(cmd):
    kw = {}
    if os.name == "nt":  # no console window flashing on Windows
        kw["creationflags"] = 0x08000000
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, **kw)


# --------------------------------------------------------------------------- 1. audio in
def download_youtube(url: str, out_dir: str, progress=_noop):
    import yt_dlp

    def hook(d):
        if d.get("status") == "downloading":
            tot = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
            if tot:
                progress("Downloading audio", 0.02 + 0.1 * d.get("downloaded_bytes", 0) / tot)

    opts = {
        "format": "bestaudio/best",
        "outtmpl": os.path.join(out_dir, "source.%(ext)s"),
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "progress_hooks": [hook],
        "ffmpeg_location": ffmpeg_exe(),
    }
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=True)
    return {
        "title": info.get("title") or "Untitled",
        "artist": info.get("artist") or info.get("uploader") or "",
        "source_url": url,
        "thumbnail": info.get("thumbnail"),
    }, ydl.prepare_filename(info)


def to_wav(src: str, out_dir: str) -> str:
    dst = os.path.join(out_dir, "source.wav")
    _run([ffmpeg_exe(), "-y", "-loglevel", "error", "-i", src, "-vn", "-ac", "2", "-ar", str(AN_SR), dst])
    return dst


# --------------------------------------------------------------------------- 2. separation
from separation import separate, available_engines, have_demucs as _have_demucs  # noqa: E402,F401


def encode_for_web(wav: str, dst: str):
    _run([ffmpeg_exe(), "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "192k", dst])


# --------------------------------------------------------------------------- 3. beat grid
def _extend_grid(beats, duration):
    ibi = float(np.median(np.diff(beats)))
    pre = np.arange(beats[0] - ibi, -ibi * 0.5, -ibi)[::-1]
    post = np.arange(beats[-1] + ibi, duration + ibi, ibi)
    return np.concatenate([pre, beats, post])


def beat_grid(y_mix: np.ndarray, sr: int, duration: float, y_drums: np.ndarray | None = None):
    """Beat tracking on the mix's onset envelope plus (if given) the drum stem's: the drum stem keeps
    the tracker locked on the kit, the mix keeps it from latching onto busy cymbal subdivisions."""
    hop = 512
    oe = librosa.onset.onset_strength(y=y_mix, sr=sr, hop_length=hop, aggregate=np.median)
    oe = oe / (oe.max() + 1e-9)
    if y_drums is not None:
        od = librosa.onset.onset_strength(y=y_drums, sr=sr, hop_length=hop, aggregate=np.median)
        n = min(len(oe), len(od))
        oe = oe[:n] + od[:n] / (od.max() + 1e-9)
    tempo, beats = librosa.beat.beat_track(onset_envelope=oe, sr=sr, hop_length=hop, units="time", trim=False)
    tempo = float(np.atleast_1d(tempo)[0])
    beats = np.asarray(beats, dtype=float)
    if len(beats) < 4:
        beats = np.arange(0, duration, 60.0 / (tempo or 120.0))
    beats = _extend_grid(beats, duration)
    return 60.0 / float(np.median(np.diff(beats))), beats


def _snare_profile(beats, notes):
    """Velocity-weighted snare mass at each beat (and half-beat) position of the grid."""
    on = np.zeros(len(beats))
    half = 0.0
    total = 0.0
    for n in notes:
        if n["i"] != "snare":
            continue
        w = n.get("v", 0.8) ** 2  # ghost notes count for little
        k = int(np.searchsorted(beats, n["t"]) - 1)
        if k < 0 or k >= len(beats) - 1:
            continue
        L = beats[k + 1] - beats[k]
        ph = (n["t"] - beats[k]) / L
        total += w
        if ph < 0.15 or ph > 0.85:
            on[k if ph < 0.5 else k + 1] += w
        elif 0.35 < ph < 0.65:
            half += w
    return on, half, total


def fix_tempo_octave(beats, notes, duration):
    """Trackers often lock to half or double time. Look at where snares fall on the grid:
    backbeat (2 of every 4 beats) = right; mostly between beats = tempo is double;
    once every 8 beats = tempo is half."""
    if len(beats) < 16:
        return beats
    bpm = 60 / float(np.median(np.diff(beats)))
    on, half, total = _snare_profile(beats, notes)
    if total < 4:
        return beats
    # snares mostly between beats (on the "and", or on 16th "e"/"a") -> grid is half the real tempo
    strong = np.array(sorted(n["t"] for n in notes if n["i"] == "snare" and n.get("v", 1) >= 0.5))
    io = np.diff(strong)
    io = io[io > 0.1]
    fast_snares = len(io) >= 8 and np.median(io) / (60 / bpm) <= 0.6
    if bpm < 115 and (half > 1.2 * on.sum() or on.sum() < 0.3 * total or fast_snares):
        mids = (beats[:-1] + beats[1:]) / 2
        return np.sort(np.concatenate([beats, mids]))
    m8 = np.array([on[r::8].sum() for r in range(8)])
    m4 = m8[:4] + m8[4:]
    top8 = np.sort(m8)[::-1] / (m8.sum() + 1e-9)
    top4 = np.sort(m4)[::-1] / (m4.sum() + 1e-9)
    once_per_8 = top8[0] > 0.6
    once_per_4 = top4[0] > 0.7
    if bpm >= 120 and (once_per_8 or (once_per_4 and bpm >= 150)):
        # keep the half of the grid the snares land on
        return beats[int(np.argmax(m8)) % 2::2]
    return beats


def retrack_from_hits(beats, notes, duration):
    """Second beat-tracking pass driven by the transcribed kick/snare hits (clean impulses), with the
    tempo from the first pass as the prior. Locks the grid onto the drummer when the mix-based tracker
    drifted (common with busy off-beat hats)."""
    sr, hop = 100, 1
    n = int(duration * sr) + 2
    env = np.zeros(n)
    for x in notes:
        if x["i"] in ("kick", "snare"):
            k = int(round(x["t"] * sr))
            if 0 <= k < n:
                env[k] += x.get("v", 0.8)
    if env.sum() < 8:
        return beats
    env = np.convolve(env, np.hanning(5), mode="same")
    bpm0 = 60 / float(np.median(np.diff(beats)))
    tempo, b = librosa.beat.beat_track(onset_envelope=env, sr=sr, hop_length=hop, start_bpm=bpm0, tightness=400,
                                       units="time", trim=False)
    b = np.asarray(b, float)
    if len(b) < 8 or abs(60 / np.median(np.diff(b)) / bpm0 - 1) > 0.08:  # refuse octave jumps here
        return beats
    return _extend_grid(b, duration)


def snap_beats(beats, notes):
    """Nudge each beat onto the kick/snare hit it belongs to (if any), smoothing the corrections,
    so the grid follows a drummer who speeds up or slows down."""
    hits = np.array(sorted(n.get("rt", n["t"]) for n in notes if n["i"] in ("kick", "snare")))
    if len(hits) < 8 or len(beats) < 8:
        return beats
    for frac in (0.25, 0.1):  # coarse pass catches drift, fine pass tidies up
        beats = _snap_pass(beats, hits, frac)
    return beats


def _snap_pass(beats, hits, frac):
    ibi = np.diff(beats)
    off = np.full(len(beats), np.nan)
    for k, b in enumerate(beats):
        w = frac * (ibi[min(k, len(ibi) - 1)])
        j = np.searchsorted(hits, b)
        cands = [hits[i] for i in (j - 1, j) if 0 <= i < len(hits) and abs(hits[i] - b) <= w]
        if cands:
            off[k] = min(cands, key=lambda h: abs(h - b)) - b
    have = ~np.isnan(off)
    if have.sum() < 4:
        return beats
    idx = np.arange(len(beats))
    off = np.interp(idx, idx[have], off[have])
    from scipy.ndimage import median_filter
    off = median_filter(off, size=9, mode="nearest")
    out = beats + off
    return np.maximum.accumulate(out)


def choose_downbeat_phase(beats, notes, beats_per_bar=4, y=None, sr=22050):
    """Pick which beat (mod 4) is the '1': kicks/crashes on 1, snares on 2 and 4, chord changes on 1."""
    if len(beats) < 8:
        return 0
    harm = np.zeros(beats_per_bar)
    if y is not None:
        ch = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=512)
        bf = np.clip(librosa.time_to_frames(beats, sr=sr, hop_length=512), 0, ch.shape[1] - 1)
        segs = [ch[:, bf[i]:max(bf[i] + 1, bf[i + 1])].mean(1) for i in range(len(bf) - 1)]
        for i in range(1, len(segs)):
            a, b = segs[i - 1], segs[i]
            nov = 1 - np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9)
            for p in range(beats_per_bar):
                if (i - p) % beats_per_bar == 0:
                    harm[p] += nov
        harm = harm / (harm.sum() + 1e-9)
    idx_of = lambda t: int(np.argmin(np.abs(beats - t)))
    score = np.zeros(beats_per_bar)
    for n in notes:
        bi = idx_of(n["t"])
        if abs(beats[bi] - n["t"]) > 0.07:
            continue
        for p in range(beats_per_bar):
            pos = (bi - p) % beats_per_bar
            if n["i"] == "kick" and pos == 0:
                score[p] += 1.0
            elif n["i"] == "crash" and pos == 0:
                score[p] += 2.0
            elif n["i"] == "snare":
                score[p] += 1.0 if pos in (1, 3) else (-0.5 if pos == 0 else 0)
    score = score / (np.abs(score).sum() + 1e-9)
    # kick/snare patterns can't tell beat 1 from beat 3; chord changes usually can
    return int(np.argmax(score + 1.5 * harm))


# --------------------------------------------------------------------------- 4. transcription
BANDS = {
    "sub": (30, 110),
    "lowmid": (110, 350),
    "mid": (350, 2000),
    "himid": (2000, 6000),
    "high": (7000, 16000),
}


def _band_db(S_pow, freqs):
    out = {}
    for name, (lo, hi) in BANDS.items():
        m = (freqs >= lo) & (freqs < hi)
        out[name] = 10 * np.log10(S_pow[m].sum(0) + 1e-10)
    return out


def transcribe_v1(y_dr: np.ndarray, sr: int, progress=_noop):
    # short window for timing, long window for spectral features
    S = np.abs(librosa.stft(y_dr, n_fft=N_FFT, hop_length=HOP)) ** 2
    St = np.abs(librosa.stft(y_dr, n_fft=1024, hop_length=HOP)) ** 2
    freqs = librosa.fft_frequencies(sr=sr, n_fft=N_FFT)
    freqs_t = librosa.fft_frequencies(sr=sr, n_fft=1024)
    nfr = S.shape[1]
    E = _band_db(S, freqs)
    Et = _band_db(St, freqs_t)
    env = librosa.onset.onset_strength(S=librosa.power_to_db(St), sr=sr, hop_length=HOP, aggregate=np.median)
    # per-band flux, so quiet hats under a loud kick still produce peaks
    flux = {}
    for k, e in Et.items():
        f = np.maximum(0, e - np.concatenate([np.full(2, e[0]), e[:-2]]))
        flux[k] = f / (np.percentile(f, 99.5) + 1e-9)
    env = env / (np.percentile(env, 99.5) + 1e-9)
    combo = np.maximum.reduce([env, flux["sub"], flux["lowmid"] * 0.8, flux["himid"], flux["high"] * 0.9])
    onsets = librosa.util.peak_pick(combo, pre_max=3, post_max=3, pre_avg=8, post_avg=8, delta=0.1, wait=5)
    global_peak = max(E[k].max() for k in E)
    if len(onsets) == 0:
        return []

    def band_sum(vec, lo, hi):
        m = (freqs >= lo) & (freqs < hi)
        return float(vec[m].sum())

    low_m = (freqs >= 30) & (freqs < 400)
    feats = []
    for f in onsets:
        before = S[:, max(0, f - 8): max(1, f - 3)].mean(1)
        after = S[:, f: min(nfr, f + 3)].max(1)
        d = np.maximum(0, after - before)  # what got louder at this onset
        D = {k: band_sum(d, lo, hi) for k, (lo, hi) in BANDS.items()}
        D["low"] = D["sub"] + D["lowmid"]
        # pitch centroid from the body (30-80 ms after the hit), past the beater/stick attack
        body = np.maximum(0, S[low_m, min(nfr - 1, f + 3): min(nfr, f + 8)].mean(1) - before[low_m])
        dl = body if body.sum() > 0 else d[low_m]
        cen = float((freqs[low_m] * dl).sum() / (dl.sum() + 1e-12))
        level = max(E[k][f: f + 4].max() for k in BANDS)
        feats.append((f, D, cen, level))

    keys = list(BANDS) + ["low"]
    scale = {k: np.percentile([x[1][k] for x in feats], 90) + 1e-12 for k in keys}

    def decay_time(band, f, drop=12.0):
        e = E[band]
        pk = e[f: f + 4].max()
        seg = e[f: f + 200]
        below = np.where(seg < pk - drop)[0]
        return (below[0] if len(below) else len(seg)) * HOP / sr

    raw = []
    for f, D, cen, level in feats:
        if level < global_peak - 50:
            continue
        t = f * HOP / sr
        z = {k: D[k] / scale[k] for k in keys}
        hits = []
        is_snare = z["himid"] > 0.3 and z["mid"] > 0.15 and D["himid"] > D["high"] * 0.35
        tot = sum(D[k] for k in BANDS) + 1e-12
        low_dominant = D["low"] / tot > 0.6 and z["low"] > 0.02
        if z["low"] > 0.25 or low_dominant:
            with_cymbal = z["high"] > 0.25 and not is_snare
            if cen < 100 or with_cymbal or cen < 125 and z["sub"] > z["lowmid"]:
                hits.append(("kick", min(z["low"], 1.5)))
            elif not is_snare:
                hits.append(("tom", min(z["low"], 1.5), cen))
            elif cen < 140 and z["sub"] > 0.4:
                hits.append(("kick", min(z["sub"], 1.5)))
        if is_snare:
            hits.append(("snare", min(z["himid"], 1.5)))
        hat_ok = z["high"] > 0.25 and (not is_snare or D["high"] > D["himid"] * 2.5)
        if hat_ok:
            dec = decay_time("high", f)
            if dec > 0.6 and z["high"] > 0.8:
                hits.append(("crash", min(z["high"], 1.5)))
            else:
                hits.append(("hihat", min(z["high"], 1.5), dec > 0.22))
        for h in hits:
            raw.append({"t": t, "h": h})

    # split toms into tom1 / tom2 / floor by pitch
    pitches = np.array([raw[i]["h"][2] for i in range(len(raw)) if raw[i]["h"][0] == "tom"])
    if len(pitches):
        q1, q2 = (np.percentile(pitches, [33, 66]) if len(pitches) >= 6 else (pitches.min() - 1, pitches.max() + 1))
    notes = []
    for n in raw:
        name, strength = n["h"][0], n["h"][1]
        note = {"t": round(n["t"], 4), "i": name, "v": float(np.clip(0.25 + 0.6 * strength, 0.15, 1.0))}
        if name == "tom":
            p = n["h"][2]
            note["i"] = "floor" if p <= q1 else ("tom2" if p <= q2 else "tom1")
        if name == "hihat" and n["h"][2]:
            note["o"] = 1  # open hi-hat
        notes.append(note)
    return notes


# ---- template (NNLS) transcriber -------------------------------------------------------------
N_BANDS = 16
BAND_EDGES = np.geomspace(30, 16000, N_BANDS + 1)
CLASSES = ["kick", "snare", "cym", "tom"]
# Rise-spectrum templates (share of hit energy per log band, 30 Hz-16 kHz), learned from isolated
# hits in tests/learn_templates.py (MDX-separated stems, 5 kits). Adapted per song at run time.
DEFAULT_TEMPLATES = np.array([
    [0.1116, 0.2936, 0.2578, 0.2065, 0.0893, 0.0081, 0.0012, 0.0007, 0.0005, 0.0020, 0.0043, 0.0077, 0.0065, 0.0064, 0.0029, 0.0009],  # kick
    [0.0012, 0.0023, 0.0028, 0.0106, 0.0399, 0.0917, 0.1520, 0.0797, 0.0808, 0.0802, 0.0617, 0.1601, 0.1481, 0.0652, 0.0179, 0.0060],  # snare
    [0.0001, 0.0002, 0.0001, 0.0004, 0.0020, 0.0008, 0.0015, 0.0016, 0.0013, 0.0027, 0.0058, 0.0159, 0.0552, 0.0988, 0.3740, 0.4395],  # cymbals
    [0.0021, 0.0076, 0.0381, 0.2261, 0.3133, 0.1101, 0.0491, 0.0341, 0.0216, 0.0248, 0.0309, 0.0426, 0.0614, 0.0290, 0.0083, 0.0007],  # toms
])
_masks = {}


def drum_spectrogram(y):
    return np.abs(librosa.stft(y, n_fft=N_FFT, hop_length=HOP)) ** 2


def _band_masks(nbins):
    if nbins not in _masks:
        f = librosa.fft_frequencies(sr=AN_SR, n_fft=(nbins - 1) * 2)
        _masks[nbins] = [(f >= BAND_EDGES[k]) & (f < BAND_EDGES[k + 1]) for k in range(N_BANDS)]
    return _masks[nbins]


def rise_bands(S, f):
    """Energy that appeared at frame f, per log band."""
    nfr = S.shape[1]
    before = S[:, max(0, f - 8): max(1, f - 3)].mean(1)
    after = S[:, min(nfr - 1, f): min(nfr, f + 3)].max(1)
    d = np.maximum(0, after - before)
    return np.array([d[m].sum() for m in _band_masks(S.shape[0])])


def detect_onsets(y_dr, sr):
    """Onset frames (HOP grid) from a short-window spectrogram: broadband + per-band flux so a quiet
    hi-hat under a loud kick still gets its own peak."""
    St = np.abs(librosa.stft(y_dr, n_fft=1024, hop_length=HOP)) ** 2
    Et = _band_db(St, librosa.fft_frequencies(sr=sr, n_fft=1024))
    env = librosa.onset.onset_strength(S=librosa.power_to_db(St), sr=sr, hop_length=HOP, aggregate=np.median)
    flux = {}
    for k, e in Et.items():
        f = np.maximum(0, e - np.concatenate([np.full(2, e[0]), e[:-2]]))
        flux[k] = f / (np.percentile(f, 99.5) + 1e-9)
    env = env / (np.percentile(env, 99.5) + 1e-9)
    combo = np.maximum.reduce([env, flux["sub"], flux["lowmid"] * 0.8, flux["himid"], flux["high"]])
    return librosa.util.peak_pick(combo, pre_max=3, post_max=3, pre_avg=8, post_avg=8, delta=0.08, wait=4)


def _nnls_all(T, V):
    from scipy.optimize import nnls
    return np.array([nnls(T.T, v)[0] for v in V])


TX = {"share": {"kick": 0.12, "snare": 0.10, "cym": 0.06, "tom": 0.15},
      "rel": {"kick": 0.10, "snare": 0.10, "cym": 0.06, "tom": 0.12},
      "cym_hi_share": 0.4, "snare_mid_weight": 0.35, "adapt": 2, "no_adapt": ("kick", "tom", "snare")}
HI_BANDS = BAND_EDGES[:-1] >= 5000
MID_BANDS = (BAND_EDGES[:-1] >= 700) & (BAND_EDGES[:-1] < 8000)


def transcribe(y_dr: np.ndarray, sr: int, progress=_noop, templates=None):
    S = drum_spectrogram(y_dr)
    nfr = S.shape[1]
    freqs = librosa.fft_frequencies(sr=sr, n_fft=N_FFT)
    E = _band_db(S, freqs)
    level = np.max(np.stack([E[k] for k in E]), 0)
    onsets = [f for f in detect_onsets(y_dr, sr) if level[min(nfr - 1, f + 1)] > level.max() - 50]
    if not onsets:
        return []
    V = np.array([rise_bands(S, f) for f in onsets])
    T = np.array(templates if templates is not None else DEFAULT_TEMPLATES, dtype=float)
    A_ = _nnls_all(T, V)
    # adapt templates to this kit: re-estimate each from hits it clearly explains alone
    for _ in range(TX.get("adapt", 2)):
        share = A_ / (A_.sum(1, keepdims=True) + 1e-12)
        newT = T.copy()
        for c in range(len(CLASSES)):
            if CLASSES[c] in TX.get("no_adapt", ("kick", "tom")):
                continue
            sel = share[:, c] > 0.85
            if sel.sum() >= 6:
                vn = V[sel] / V[sel].sum(1, keepdims=True)
                newT[c] = 0.5 * T[c] + 0.5 * np.median(vn, 0)
        T = newT / newT.sum(1, keepdims=True)
        A_ = _nnls_all(T, V)
    share = A_ / (A_.sum(1, keepdims=True) + 1e-12)
    scale = np.array([np.percentile(A_[:, c][A_[:, c] > 0], 90) if (A_[:, c] > 0).any() else 1 for c in range(len(CLASSES))])

    low_m = (freqs >= 50) & (freqs < 400)
    ki, ti, ci = CLASSES.index("kick"), CLASSES.index("tom"), CLASSES.index("cym")
    low_scale = np.percentile((A_[:, ki] + A_[:, ti])[(A_[:, ki] + A_[:, ti]) > 0], 90) if ((A_[:, ki] + A_[:, ti]) > 0).any() else 1
    raw = []
    last_low = (-1.0, 0.0)  # (time, strength) of the previous low drum
    for k, f in enumerate(onsets):
        t = f * HOP / sr
        # kick and toms overlap spectrally: detect "a low drum", then tell them apart by body pitch
        low = A_[k, ki] + A_[k, ti]
        low_share = share[k, ki] + share[k, ti]
        # a boomy kick/tom resonates and re-triggers ~100 ms later; real double hits are about as strong
        retrigger = t - last_low[0] < 0.15 and low < 0.6 * last_low[1]
        if low_share >= TX["share"]["kick"] and low / low_scale >= TX["rel"]["kick"] and not retrigger:
            last_low = (t, low)
            before = S[low_m, max(0, f - 8): max(1, f - 3)].mean(1)
            body = np.maximum(0, S[low_m, min(nfr - 1, f + 3): min(nfr, f + 8)].mean(1) - before)
            if body.sum() <= 0:
                body = np.maximum(0, S[low_m, f: f + 3].max(1) - before)
            pitch = float((freqs[low_m] * body).sum() / (body.sum() + 1e-12))
            with_cym = share[k, ci] >= TX["share"]["cym"]
            is_kick = pitch < 100 or (with_cym and pitch < 160) or A_[k, ki] > 2 * A_[k, ti]
            note = {"t": round(t, 4), "i": "kick" if is_kick else "tom", "v": float(np.clip(0.2 + 0.6 * low / low_scale, 0.15, 1.0))}
            if not is_kick:
                note["pitch"] = pitch
            raw.append(note)
        for name in ("snare", "cym"):
            c = CLASSES.index(name)
            rel = A_[k, c] / scale[c]
            if name == "cym":
                # judge cymbals only where they live (>5 kHz): a quiet hat under a loud kick is
                # a small share of the total energy but most of the high-frequency energy
                hi_parts = A_[k] * T[:, HI_BANDS].sum(1)
                sh = hi_parts[c] / (hi_parts.sum() + 1e-12)
                if sh < TX["cym_hi_share"] or rel < TX["rel"][name]:
                    continue
            else:
                # snare under a simultaneous kick: judge it where it lives (0.7-8 kHz)
                mid_parts = A_[k] * T[:, MID_BANDS].sum(1)
                sh = max(share[k, c], mid_parts[c] / (mid_parts.sum() + 1e-12) * TX["snare_mid_weight"])
                if sh < TX["share"][name] or rel < TX["rel"][name]:
                    continue
            note = {"t": round(t, 4), "i": name, "v": float(np.clip(0.2 + 0.6 * rel, 0.15, 1.0))}
            if name == "cym":
                note["_f"], note["_a"] = int(f), float(A_[k, c])
            raw.append(note)
    _name_toms(raw)
    _name_cymbals(raw, S, freqs, sr)
    return raw


def _name_toms(notes):
    toms = [n for n in notes if n["i"] == "tom"]
    if not toms:
        return
    p = np.array([n["pitch"] for n in toms])
    q1, q2 = (np.percentile(p, [33, 66]) if len(p) >= 6 else (p.min() - 1, p.max() + 1))
    for n in toms:
        n["i"] = "floor" if n["pitch"] <= q1 else ("tom2" if n["pitch"] <= q2 else "tom1")
        del n["pitch"]


def _cym_features(S, freqs, f, f_next, sr):
    """Brightness (rise centroid above 2 kHz) and decay speed (dB/s above 4 kHz until the next hit)."""
    nfr = S.shape[1]
    before = S[:, max(0, f - 8): max(1, f - 3)].mean(1)
    d = np.maximum(0, S[:, f: min(nfr, f + 3)].max(1) - before)
    m = freqs >= 2000
    cen = float((freqs[m] * d[m]).sum() / (d[m].sum() + 1e-12))
    hb = 10 * np.log10(S[freqs >= 4000].sum(0) + 1e-10)
    pk_i = f + int(np.argmax(hb[f: min(nfr, f + 3)]))
    end = min(nfr - 1, max(pk_i + 4, min(f_next - 1, pk_i + 40)))
    slope = (hb[end] - hb[pk_i]) / ((end - pk_i) * HOP / sr)
    return cen, slope


def _name_cymbals(notes, S, freqs, sr):
    """Name generic cymbal hits: crash (accents that ring) and open/closed hi-hat, judged
    relative to the rest of the song (absolute thresholds don't transfer between kits)."""
    cym = sorted([n for n in notes if n["i"] == "cym"], key=lambda n: n["t"])
    for n in cym:
        n["i"] = "hihat"
    if len(cym) < 4:
        for n in cym:
            n.pop("_f", None); n.pop("_a", None)
        return
    fr = [n["_f"] for n in cym]
    feats = np.array([_cym_features(S, freqs, fr[k], fr[k + 1] if k + 1 < len(fr) else fr[k] + 60, sr) for k in range(len(cym))])
    amp = np.array([n["_a"] for n in cym])
    times = np.array([n["t"] for n in cym])

    # crash = an accent: much louder than the cymbals around it, and it rings
    for k, n in enumerate(cym):
        near = amp[(np.abs(times - times[k]) < 2.0) & (np.arange(len(cym)) != k)]
        if len(near) >= 2 and amp[k] > TX.get("crash_accent", 3.0) * np.median(near) and feats[k, 1] > -80:
            n["i"] = "crash"

    # Ride vs hi-hat is NOT decided automatically: on the test songs no timbre rule told them apart
    # reliably across kits (it cost more hi-hat accuracy than it gained). The editor's bulk
    # "Hi-hat -> Ride" tool fixes a whole part in one click.
    # open hi-hat: a hat that rings much longer than the song's typical hat
    hats = [k for k, n in enumerate(cym) if n["i"] == "hihat"]
    if len(hats) >= 8:
        typical = np.median(feats[hats, 1])
        for k in hats:
            if feats[k, 1] > typical * 0.35 and typical < -60:
                cym[k]["o"] = 1
    for n in cym:
        n.pop("_f", None); n.pop("_a", None)


def fill_hat_gaps(notes):
    """A snare often masks the hi-hat played with it. If hats run evenly on both sides, add the hidden one."""
    hats = np.array(sorted(n["t"] for n in notes if n["i"] == "hihat"))
    if len(hats) < 4:
        return notes
    have = set(round(t, 2) for t in hats)
    added = []
    for n in notes:
        if n["i"] not in ("snare", "kick") or round(n["t"], 2) in have:
            continue
        i = np.searchsorted(hats, n["t"])
        if i == 0 or i >= len(hats):
            continue
        d1, d2 = n["t"] - hats[i - 1], hats[i] - n["t"]
        if 0.08 < d1 < 0.7 and abs(d1 - d2) < 0.03 and abs(n["t"] - hats[i - 1] - (hats[i - 1] - (hats[i - 2] if i >= 2 else -9))) < 0.03:
            added.append({"t": n["t"], "i": "hihat", "v": 0.5, "rt": n.get("rt", n["t"]), "inferred": 1})
            have.add(round(n["t"], 2))
    return sorted(notes + added, key=lambda n: (n["t"], n["i"]))


def quantize(notes, beats):
    """Snap to the 16th (or triplet-8th) grid built from the beat track. Keeps raw time as 'rt'."""
    if len(beats) < 2:
        return notes
    out = []
    for n in notes:
        t = n["t"]
        bi = int(np.searchsorted(beats, t) - 1)
        bi = min(max(bi, 0), len(beats) - 2)
        b0, b1 = beats[bi], beats[bi + 1]
        L = b1 - b0
        g16 = b0 + np.round((t - b0) / L * 4) / 4 * L
        g12 = b0 + np.round((t - b0) / L * 3) / 3 * L
        d16, d12 = abs(t - g16), abs(t - g12)
        q = g12 if d12 < d16 * 0.5 else g16
        if abs(q - t) > 0.06:  # too far from any grid line -> leave it
            q = t
        m = dict(n)
        m["rt"] = round(t, 4)
        m["t"] = round(float(q), 4)
        out.append(m)
    # dedupe same instrument at the same quantized time
    out.sort(key=lambda n: (n["t"], n["i"]))
    ded = []
    for n in out:
        if ded and ded[-1]["i"] == n["i"] and abs(ded[-1]["t"] - n["t"]) < 0.03:
            ded[-1]["v"] = max(ded[-1]["v"], n["v"])
            continue
        ded.append(n)
    return ded


# --------------------------------------------------------------------------- 5. sticking
def assign_sticking(notes):
    for n in notes:
        if n["i"] == "kick":
            n["h"] = "RF"
        elif n["i"] == "hhpedal":
            n["h"] = "LF"

    hand = [n for n in notes if n["i"] in HAND_INSTS]
    groups = []
    for n in hand:
        if groups and abs(groups[-1][0]["t"] - n["t"]) < 0.015:
            groups[-1].append(n)
        else:
            groups.append([n])

    cym_times = np.array([g[0]["t"] for g in groups if any(x["i"] in CYMBALS for x in g)])

    def cymbal_groove_active(t):
        if not len(cym_times):
            return False
        i = np.searchsorted(cym_times, t)
        before = cym_times[i - 1] if i > 0 else -99
        after = cym_times[i] if i < len(cym_times) else 99
        return (t - before) < 0.6 and (after - t) < 0.6

    last_hand, last_t, last_cym_hand, last_cym_t = None, -99.0, None, -99.0
    for g in groups:
        t = g[0]["t"]
        if len(g) > 2:  # three hands? keep two loudest, drop rest
            g.sort(key=lambda x: -x["v"])
            for extra in g[2:]:
                extra["drop"] = True
            g = g[:2]
        if len(g) == 2:
            a, b = sorted(g, key=lambda x: KIT_X.get(x["i"], 0))
            cyms = [x for x in g if x["i"] in CYMBALS]
            if len(cyms) == 1 and cyms[0]["i"] in ("hihat",):
                cyms[0]["h"] = "R"
                (b if cyms[0] is a else a)["h"] = "L"
            else:
                a["h"], b["h"] = "L", "R"
            last_hand, last_t = "R", t
            continue
        n = g[0]
        gap = t - last_t
        if n["i"] in CYMBALS:
            # fast single-cymbal runs (16th hats at speed) alternate hands
            if n["i"] == "hihat" and t - last_cym_t < 0.14 and last_cym_hand == "R":
                n["h"] = "L"
            else:
                n["h"] = "R"
            last_cym_hand, last_cym_t = n["h"], t
        elif n["i"] == "snare" and cymbal_groove_active(t):
            n["h"] = "L"
        else:
            # fills / drum-only runs: alternate, lead with the right after a pause
            if gap > 0.32 or last_hand is None:
                n["h"] = "R"
            else:
                n["h"] = "L" if last_hand == "R" else "R"
        last_hand, last_t = n["h"], t
    return [n for n in notes if not n.pop("drop", False)]


# --------------------------------------------------------------------------- 6. sections & fills
def bars_from(beats, phase, beats_per_bar=4):
    down = beats[phase::beats_per_bar]
    return down


def find_sections(y_mix, sr, downbeats, notes, duration):
    if len(downbeats) < 6:
        return [{"name": "Song", "start": 0.0, "end": duration, "label": "A"}]
    hop = 512
    chroma = librosa.feature.chroma_cqt(y=y_mix, sr=sr, hop_length=hop)
    mfcc = librosa.feature.mfcc(y=y_mix, sr=sr, hop_length=hop, n_mfcc=13)
    rms = librosa.feature.rms(y=y_mix, hop_length=hop)
    # bar boundaries: song start, every downbeat, song end
    edges = np.unique(np.concatenate([[0.0], downbeats[(downbeats > 0.05) & (downbeats < duration - 0.05)], [duration]]))
    fr = np.clip(librosa.time_to_frames(edges, sr=sr, hop_length=hop), 0, chroma.shape[1])
    nb = len(edges) - 1
    agg = lambda X, fn: np.stack([fn(X[:, fr[i]:max(fr[i] + 1, fr[i + 1])], axis=1) for i in range(nb)], 1)
    C, M, R = agg(chroma, np.median), agg(mfcc, np.mean), agg(rms, np.mean)
    bar_t = edges[:-1]
    nt = np.array([n["t"] for n in notes]) if notes else np.zeros(0)
    dens = np.array([((nt >= edges[i]) & (nt < edges[i + 1])).sum() for i in range(nb)], dtype=float)
    Mz = (M - M.mean(1, keepdims=True)) / (M.std(1, keepdims=True) + 1e-9)
    # drum pattern per bar: hits per instrument on a 16-step grid (what a drummer hears as "the part changed")
    insts = ["kick", "snare", "hihat", "ride", "crash", "tom1", "tom2", "floor"]
    pat = np.zeros((len(insts) * 4, nb))
    for n in notes:
        bi = int(np.searchsorted(edges, n["t"], side="right") - 1)
        if 0 <= bi < nb and n["i"] in insts:
            L = edges[bi + 1] - edges[bi]
            q = int(np.clip((n["t"] - edges[bi]) / L * 4, 0, 3))  # which beat
            pat[insts.index(n["i"]) * 4 + q, bi] += 1
    pat = pat / (pat.max(axis=0, keepdims=True) + 1e-9)
    # standardized bar features: every dimension counts by how much it *changes* across the song
    raw = np.vstack([C, M, pat * 2, dens[None], R])
    Fz = (raw - raw.mean(1, keepdims=True)) / (raw.std(1, keepdims=True) + 1e-6)
    Fz = np.nan_to_num(Fz)
    w = np.concatenate([np.full(C.shape[0], 0.6), np.full(M.shape[0], 0.5), np.full(pat.shape[0], 1.0), [1.5], [1.0]])
    Fz = Fz * w[:, None]

    # Foote novelty: checkerboard kernel over the bar self-similarity matrix
    X = Fz / (np.linalg.norm(Fz, axis=0, keepdims=True) + 1e-9)
    SSM = X.T @ X
    L = 4
    g = np.outer(np.r_[np.ones(L), -np.ones(L)], np.r_[np.ones(L), -np.ones(L)]) * np.outer(np.hanning(2 * L + 2)[1:-1], np.hanning(2 * L + 2)[1:-1])
    P = np.pad(SSM, L, mode="edge")
    nov = np.array([(P[i: i + 2 * L, i: i + 2 * L] * g).sum() for i in range(nb)])
    nov = np.maximum(nov, 0)
    nov = nov / (nov.max() + 1e-9)
    # drummer cues: a fill ends the bar before a new part; a crash marks the new part's "1"
    fill_bars = {f["bar"] for f in find_fills(notes, edges[:-1], duration)}  # bar index = edges index
    for i in range(1, nb):
        bonus = 0.0
        if (i - 1) in fill_bars:
            bonus += 0.35
        if any(n["i"] == "crash" and abs(n["t"] - edges[i]) < 0.08 for n in notes):
            bonus += 0.25
        nov[i] += bonus
    # peaks, at least 4 bars apart
    cand = [i for i in range(2, nb - 1) if nov[i] >= nov[max(0, i - 2): i + 3].max() and nov[i] > TX.get("sec_thresh", 0.35)]
    bounds = [0]
    for i in sorted(cand, key=lambda i: -nov[i]):
        if all(abs(i - b) >= 4 for b in bounds) and nb - i >= 2:
            bounds.append(i)
    # snap to 4-bar phrases when within one bar
    first = 1 if (len(edges) > 1 and edges[1] - edges[0] < 0.6 * (edges[2] - edges[1] if len(edges) > 2 else 1)) else 0
    snapped = set()
    for b in bounds:
        r = first + int(round((b - first) / 4) * 4)
        snapped.add(r if b and abs(r - b) <= 1 and 0 < r < nb else b)
    bounds = sorted(snapped)

    segs = []
    for i, b in enumerate(bounds):
        e = bounds[i + 1] if i + 1 < len(bounds) else nb
        segs.append({"b0": b, "b1": e, "vec": Fz[:, b:e].mean(1),
                     "energy": float(R[0, b:e].mean()), "dens": float(dens[b:e].mean())})

    # label: same letter when the parts' average standardized features are close
    labels, protos = [], []
    tau = TX.get("sec_same", 0.45) * np.sqrt(Fz.shape[0])
    for sg in segs:
        dists = [np.linalg.norm(sg["vec"] - p) for p in protos]
        if dists and min(dists) < tau:
            labels.append(int(np.argmin(dists)))
        else:
            protos.append(sg["vec"])
            labels.append(len(protos) - 1)
    for sg, l in zip(segs, labels):
        sg["label"] = chr(65 + l)

    # merge neighbours that ended up with the same label
    merged_segs, merged_labels = [], []
    for sgm, l in zip(segs, labels):
        if merged_labels and merged_labels[-1] == l:
            merged_segs[-1]["b1"] = sgm["b1"]
            continue
        merged_segs.append(dict(sgm)); merged_labels.append(l)
    segs, labels = merged_segs, merged_labels
    for sgm in segs:
        sgm["dens"] = float(dens[sgm["b0"]:sgm["b1"]].mean())
        sgm["energy"] = float(R[0, sgm["b0"]:sgm["b1"]].mean())

    # name sections
    from collections import Counter
    cnt = Counter(labels)
    energy_by = {l: np.mean([s["energy"] for s, ll in zip(segs, labels) if ll == l]) for l in cnt}
    repeated = [l for l in cnt if cnt[l] >= 2]
    chorus = max(repeated, key=lambda l: energy_by[l]) if repeated else None
    verse = None
    others = [l for l in repeated if l != chorus]
    if others:
        verse = max(others, key=lambda l: cnt[l])
    counters = Counter()
    out = []
    for i, (s, l) in enumerate(zip(segs, labels)):
        if s["dens"] < 0.5:
            base = "Intro" if i == 0 else ("Outro" if i == len(segs) - 1 else "Break (no drums)")
        elif i == 0 and l not in (chorus, verse):
            base = "Intro"
        elif i == len(segs) - 1 and l not in (chorus,):
            base = "Outro"
        elif l == chorus:
            base = "Chorus"
        elif l == verse:
            base = "Verse"
        elif cnt[l] == 1:
            base = "Bridge" if s["b1"] - s["b0"] <= 12 else "Main groove"
        else:
            base = "Part " + s["label"]
        counters[base] += 1
        out.append({"base": base, "label": s["label"],
                    "start": float(bar_t[s["b0"]]) if s["b0"] > 0 else 0.0,
                    "end": float(bar_t[s["b1"]]) if s["b1"] < nb else duration,
                    "bar0": s["b0"], "bar1": s["b1"]})
    totals = Counter(o["base"] for o in out)
    seen = Counter()
    for o in out:
        seen[o["base"]] += 1
        o["name"] = o["base"] + (f" {seen[o['base']]}" if totals[o["base"]] > 1 else "")
        del o["base"]
    return out


def find_fills(notes, downbeats, duration):
    """A bar whose last 1-2 beats are drum-heavy with no time-keeping cymbal = fill."""
    fills = []
    if len(downbeats) < 2:
        return fills
    for i in range(len(downbeats)):
        b0 = downbeats[i]
        b1 = downbeats[i + 1] if i + 1 < len(downbeats) else duration
        L = b1 - b0
        if L <= 0:
            continue
        w0 = b0 + L * 0.5
        seg = [n for n in notes if w0 - 0.01 <= n["t"] < b1 - 0.01]
        drums = [n for n in seg if n["i"] in ("snare", "tom1", "tom2", "floor")]
        cyms = [n for n in seg if n["i"] in ("hihat", "ride")]
        toms = [n for n in drums if n["i"] != "snare"]
        if len(drums) >= 4 and (len(cyms) <= 1 or len(toms) >= 2):
            start = min(n["t"] for n in drums)
            fills.append({"start": round(float(start), 3), "end": round(float(b1), 3), "bar": i})
    return fills


# --------------------------------------------------------------------------- driver
def chart_from_audio(y_mix, y_dr, progress=_noop):
    """Core analysis. y_mix: mono mix @22050, y_dr: mono drum stem @44100 -> chart fields."""
    duration = len(y_mix) / 22050
    progress("Tracking the beat", 0.55)
    y_dr22 = librosa.resample(y_dr, orig_sr=AN_SR, target_sr=22050)
    _, beats = beat_grid(y_mix, 22050, duration, y_dr22)

    progress("Transcribing drum hits", 0.65)
    notes = transcribe(y_dr, AN_SR, progress)
    beats = fix_tempo_octave(beats, notes, duration)
    beats = retrack_from_hits(beats, notes, duration)
    beats = snap_beats(beats, [dict(n, rt=n["t"]) for n in notes])
    bpm = 60.0 / float(np.median(np.diff(beats)))
    notes = quantize(notes, beats)
    notes = fill_hat_gaps(notes)

    progress("Finding bars & sticking", 0.78)
    phase = choose_downbeat_phase(beats, notes, y=y_mix)
    downbeats = bars_from(beats, phase)
    notes = assign_sticking(notes)

    progress("Finding song sections", 0.85)
    sections = find_sections(y_mix, 22050, downbeats, notes, duration)
    fills = find_fills(notes, downbeats, duration)
    return {
        "bpm": round(bpm, 1),
        "beats_per_bar": 4,
        "beats": [round(float(b), 4) for b in beats],
        "downbeats": [round(float(b), 4) for b in downbeats],
        "sections": sections,
        "fills": fills,
        "notes": notes,
    }


def analyze(audio_path: str, out_dir: str, meta: dict | None = None, progress=_noop, encode=True):
    os.makedirs(out_dir, exist_ok=True)
    meta = dict(meta or {})
    progress("Preparing audio", 0.12)
    src = to_wav(audio_path, out_dir) if not audio_path.endswith("source.wav") else audio_path

    drums_wav, backing_wav, method = separate(src, out_dir, lambda m, p: progress(m, 0.15 + 0.33 * p),
                                              os.environ.get("DRUMTUTOR_ENGINE", "auto"))

    progress("Loading stems", 0.5)
    y_mix, _ = librosa.load(src, sr=22050, mono=True)
    y_dr, _ = librosa.load(drums_wav, sr=AN_SR, mono=True)
    duration = len(y_mix) / 22050

    res = chart_from_audio(y_mix, y_dr, progress)

    if encode:
        progress("Encoding audio for the player", 0.93)
        encode_for_web(src, os.path.join(out_dir, "mix.mp3"))
        encode_for_web(drums_wav, os.path.join(out_dir, "drums.mp3"))
        encode_for_web(backing_wav, os.path.join(out_dir, "backing.mp3"))

    chart = {
        "version": 1,
        "title": meta.get("title", "Untitled"),
        "artist": meta.get("artist", ""),
        "source_url": meta.get("source_url"),
        "thumbnail": meta.get("thumbnail"),
        "duration": round(duration, 3),
        **res,
        "separation": method,
        "audio": {"mix": "mix.mp3", "drums": "drums.mp3", "backing": "backing.mp3"} if encode else {},
    }
    with open(os.path.join(out_dir, "chart.json"), "w") as f:
        json.dump(chart, f)
    for tmp in ("drums.wav", "backing.wav"):
        try:
            os.remove(os.path.join(out_dir, tmp))
        except OSError:
            pass
    progress("Done", 1.0)
    return chart


if __name__ == "__main__":
    import argparse

    ap = argparse.ArgumentParser(description="Turn a song into a drum chart")
    ap.add_argument("input", help="YouTube URL or audio file")
    ap.add_argument("out_dir")
    a = ap.parse_args()
    pr = lambda msg, p: print(f"[{p * 100:5.1f}%] {msg}", flush=True)
    os.makedirs(a.out_dir, exist_ok=True)
    if a.input.startswith("http"):
        meta, wav = download_youtube(a.input, a.out_dir, pr)
    else:
        meta, wav = {"title": os.path.splitext(os.path.basename(a.input))[0]}, a.input
    c = analyze(wav, a.out_dir, meta, pr)
    print(f"{len(c['notes'])} notes, {c['bpm']} BPM, sections: {[s['name'] for s in c['sections']]}")
