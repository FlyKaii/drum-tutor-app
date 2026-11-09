"""Benchmark drum separation on generated songs with known stems.  python bench_separation.py [seconds]"""
import os, sys, time
import numpy as np
import librosa
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "backend")]
import separation as S
from songgen import make_song, STYLES, SR


def sdr(ref, est):
    return 10 * np.log10((ref ** 2).sum() / (((ref - est) ** 2).sum() + 1e-12) + 1e-12)


def old_hpss(mix):  # the original v1 fallback, for comparison
    out = []
    for ch in mix:
        D = librosa.stft(ch, n_fft=2048, hop_length=512)
        H, P = librosa.decompose.hpss(D, margin=(1.0, 2.0))
        out.append(librosa.istft(P, hop_length=512, length=len(ch)))
    return np.array(out)


VARIANTS = {
    "hpss_v1": old_hpss,
    "hpss": S.separate_hpss,
    "mdx_fast": lambda m: S.separate_mdx(m, quality="fast"),
    "mdx_balanced": lambda m: S.separate_mdx(m, quality="balanced"),
    "mdx_best": lambda m: S.separate_mdx(m, quality="best"),
}

if __name__ == "__main__":
    secs = float(sys.argv[1]) if len(sys.argv) > 1 else 40
    only = sys.argv[2].split(",") if len(sys.argv) > 2 else list(VARIANTS)
    res = {v: [] for v in only}
    for style in STYLES:
        song = make_song(style)
        n = int(min(secs, len(song.mix) / SR) * SR)
        mix = np.stack([song.mix[:n]] * 2).astype(np.float32)
        dref, bref = song.drums[:n], song.backing[:n]
        line = f"{style:8s}"
        for v in only:
            t0 = time.time()
            d = VARIANTS[v](mix)[0]
            dt = time.time() - t0
            sd, sb = sdr(dref, d), sdr(bref, mix[0] - d)
            res[v].append((sd, sb, dt / (n / SR)))
            line += f" | {v} D{sd:5.1f} B{sb:5.1f}"
        print(line, flush=True)
    print("\nmean SDR dB (drums / backing) and speed (x realtime):")
    for v, r in res.items():
        r = np.array(r)
        print(f"  {v:14s} drums {r[:,0].mean():5.2f}  backing {r[:,1].mean():5.2f}  cost {r[:,2].mean():.2f}s per s audio")
