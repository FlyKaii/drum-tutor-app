"""Drum / backing stem separation.

Engines, best first:
  demucs  - Demucs v4 (htdemucs_ft by default) if the `demucs` package + PyTorch are installed.
  mdx     - KUIELab MDX-Net drum models (ONNX, runs on onnxruntime: light, no PyTorch needed).
            Sign-flip denoising; "best" quality adds a shifted pass and a 2-model ensemble.
  hpss    - librosa harmonic/percussive separation, used only if nothing else is available.

All engines write sample-aligned stereo stems with drums + backing == mix (to rounding), so
switching stems in the player never shifts time.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request

import numpy as np
import librosa
import soundfile as sf

SR = 44100
MODEL_DIR = os.environ.get("DRUMTUTOR_MODELS", os.path.join(os.path.dirname(os.path.abspath(__file__)), "models"))
MDX_URL = "https://github.com/TRvlvr/model_repo/releases/download/all_public_uvr_models/{}.onnx"
# name: (n_fft, dim_f, dim_t)
MDX_MODELS = {"kuielab_a_drums": (4096, 2048, 512), "kuielab_b_drums": (4096, 2048, 128)}
HOP = 1024


def _noop(*_a, **_k):
    pass


# --------------------------------------------------------------------------- availability
def have_demucs() -> bool:
    if os.environ.get("DRUMTUTOR_NO_DEMUCS") == "1":
        return False
    try:
        import demucs  # noqa: F401
        import torch  # noqa: F401
        return True
    except Exception:
        return False


def have_onnx() -> bool:
    try:
        import onnxruntime  # noqa: F401
        return True
    except Exception:
        return False


def model_path(name: str, download: bool = True) -> str | None:
    p = os.path.join(MODEL_DIR, name + ".onnx")
    if os.path.exists(p) and os.path.getsize(p) > 1_000_000:
        return p
    if not download:
        return None
    os.makedirs(MODEL_DIR, exist_ok=True)
    tmp = p + ".part"
    req = urllib.request.Request(MDX_URL.format(name), headers={"User-Agent": "DrumTutor"})
    with urllib.request.urlopen(req, timeout=120) as r, open(tmp, "wb") as f:
        shutil.copyfileobj(r, f)
    os.replace(tmp, p)
    return p


def available_engines():
    out = []
    if have_demucs():
        out.append("demucs")
    if have_onnx():
        out.append("mdx")
    out.append("hpss")
    return out


# --------------------------------------------------------------------------- MDX-Net (ONNX)
class MDXDrums:
    """KUIELab MDX-Net drums model. Input/output: stereo complex spectrogram, 4 x dim_f x dim_t."""

    _sessions = {}

    def __init__(self, name: str):
        import onnxruntime as ort

        self.n_fft, self.dim_f, self.dim_t = MDX_MODELS[name]
        if name not in MDXDrums._sessions:
            so = ort.SessionOptions()
            so.intra_op_num_threads = max(1, (os.cpu_count() or 2) - 1)
            MDXDrums._sessions[name] = ort.InferenceSession(model_path(name), so, providers=["CPUExecutionProvider"])
        self.sess = MDXDrums._sessions[name]
        self.chunk = HOP * (self.dim_t - 1)
        self.trim = self.n_fft // 2
        self.gen = self.chunk - 2 * self.trim
        self.window = np.hanning(self.n_fft + 1)[:-1].astype(np.float32)  # periodic hann (== torch.hann_window)

    def _stft(self, x):  # x: [2, chunk] -> [4, dim_f, dim_t]
        S = librosa.stft(x, n_fft=self.n_fft, hop_length=HOP, window=self.window, center=True, pad_mode="reflect")
        S = S[:, : self.dim_f, : self.dim_t]
        return np.concatenate([np.stack([S[c].real, S[c].imag]) for c in range(2)]).astype(np.float32)

    def _istft(self, X):  # [4, dim_f, dim_t] -> [2, chunk]
        nb = self.n_fft // 2 + 1
        full = np.zeros((2, nb, self.dim_t), dtype=np.complex64)
        full[0, : self.dim_f] = X[0] + 1j * X[1]
        full[1, : self.dim_f] = X[2] + 1j * X[3]
        return librosa.istft(full, hop_length=HOP, window=self.window, center=True, length=self.chunk)

    def run(self, mix, progress=_noop, p0=0.0, p1=1.0, denoise=True):
        """mix: [2, n] float32 @44.1k -> drums [2, n]."""
        n = mix.shape[1]
        pad = self.gen - n % self.gen
        mp = np.concatenate([np.zeros((2, self.trim)), mix, np.zeros((2, pad)), np.zeros((2, self.trim))], 1).astype(np.float32)
        out = []
        starts = list(range(0, n + pad, self.gen))
        for k, i in enumerate(starts):
            wave = mp[:, i: i + self.chunk]
            spec = self._stft(wave)[None]
            if denoise:  # model(x) and -model(-x): averaging cancels model noise that isn't sign-equivariant
                both = np.concatenate([spec, -spec])
                res = self.sess.run(None, {"input": both})[0]
                est = (res[0] - res[1]) * 0.5
            else:
                est = self.sess.run(None, {"input": spec})[0][0]
            w = self._istft(est)
            out.append(w[:, self.trim: -self.trim])
            progress(p0 + (p1 - p0) * (k + 1) / len(starts))
        return np.concatenate(out, 1)[:, :n]


QUALITY = {
    # benchmark means over 5 test songs (drum SDR):  fast 11.75 dB, balanced 11.79, best ~11.9
    "fast": [("kuielab_b_drums", 1.0, False, 1)],
    "balanced": [("kuielab_b_drums", 1.0, True, 1)],
    "best": [("kuielab_b_drums", 0.7, True, 2), ("kuielab_a_drums", 0.3, True, 1)],
}


def separate_mdx(mix, progress=_noop, quality=None):
    """Weighted ensemble of MDX-Net drum models. Each entry: (model, weight, denoise, shifts)."""
    plan = QUALITY[quality or os.environ.get("DRUMTUTOR_QUALITY", "balanced")]
    total = sum(sh for *_, sh in plan)
    done, d = 0, np.zeros_like(mix)
    for name, w, dn, shifts in plan:
        m = MDXDrums(name)
        acc = np.zeros_like(mix)
        for k in range(shifts):  # time-shifted passes move chunk seams; average them out
            off = int(m.gen * k / shifts)
            x = np.concatenate([np.zeros((2, off), np.float32), mix], 1) if off else mix
            acc += m.run(x, progress, done / total, (done + 1) / total, denoise=dn)[:, off:]
            done += 1
        d += w * acc / shifts
    progress(1.0)
    return d


# --------------------------------------------------------------------------- HPSS fallback
def separate_hpss(mix, progress=_noop):
    """Harmonic/percussive separation, tuned on the test-song benchmark (tests/bench_separation.py):
    a long 8192-pt window resolves sustained notes finely, soft (margin 1) Wiener masks avoid holes.
    ~9.5 dB drum SDR vs ~4 dB for librosa defaults."""
    out = np.zeros_like(mix)
    for c in range(mix.shape[0]):
        X = librosa.stft(mix[c], n_fft=8192, hop_length=2048)
        _, P = librosa.decompose.hpss(X, kernel_size=31, power=2.0, margin=1.0)
        out[c] = librosa.istft(P, hop_length=2048, length=mix.shape[1])
        progress((c + 1) / mix.shape[0])
    return out


# --------------------------------------------------------------------------- Demucs
def separate_demucs(src_wav, progress=_noop):
    model = os.environ.get("DEMUCS_MODEL", "htdemucs_ft")
    tmp = tempfile.mkdtemp()
    try:
        cmd = [sys.executable, "-m", "demucs", "--two-stems=drums", "-n", model, "--shifts", os.environ.get("DEMUCS_SHIFTS", "2"),
               "--overlap", "0.25", "-o", tmp, src_wav]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        stem = os.path.join(tmp, model, os.path.splitext(os.path.basename(src_wav))[0], "drums.wav")
        d, _ = sf.read(stem, always_2d=True)
        return d.T.astype(np.float32)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# --------------------------------------------------------------------------- entry point
def separate(src_wav, out_dir, progress=_noop, engine="auto"):
    """Writes drums.wav and backing.wav next to the source. Returns (drums, backing, engine)."""
    mix, sr = sf.read(src_wav, always_2d=True, dtype="float32")
    if sr != SR:
        mix = librosa.resample(mix.T, orig_sr=sr, target_sr=SR).T
    mix = mix.T
    if mix.shape[0] == 1:
        mix = np.repeat(mix, 2, 0)
    mix = mix[:2]

    order = [engine] if engine != "auto" else available_engines()
    used, d = None, None
    for eng in order:
        try:
            if eng == "demucs":
                progress("Separating drums (Demucs AI)", 0.0)
                d = separate_demucs(src_wav)
                d = d[:, : mix.shape[1]]
                if d.shape[1] < mix.shape[1]:
                    d = np.pad(d, ((0, 0), (0, mix.shape[1] - d.shape[1])))
            elif eng == "mdx":
                progress("Separating drums (MDX-Net AI)", 0.0)
                d = separate_mdx(mix, lambda p: progress("Separating drums (MDX-Net AI)", p))
            else:
                progress("Separating drums (basic)", 0.0)
                d = separate_hpss(mix, lambda p: progress("Separating drums (basic)", p))
            used = eng
            break
        except Exception as e:  # noqa: BLE001 - fall through to the next engine
            print(f"[separation] {eng} failed: {e}", file=sys.stderr)
    backing = mix - d
    dp, bp = os.path.join(out_dir, "drums.wav"), os.path.join(out_dir, "backing.wav")
    sf.write(dp, d.T, SR, subtype="FLOAT")
    sf.write(bp, backing.T, SR, subtype="FLOAT")
    return dp, bp, used
