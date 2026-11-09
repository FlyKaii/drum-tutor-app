"""Score the full analysis (on AI-separated stems) against ground truth.

    python eval_transcription.py [styles] [--engine mdx|hpss|truth]
'truth' feeds the true drum stem, to separate transcription errors from separation errors.
"""
import os
import sys
import numpy as np
import librosa

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "backend")]
import analyze as A  # noqa: E402
import separation as S  # noqa: E402
from songgen import make_song, STYLES, SR  # noqa: E402

CACHE = os.path.join(HERE, ".cache")
INSTS = ["kick", "snare", "hihat", "ride", "crash", "toms"]
TOL = 0.05


def drum_stem(song, engine):
    if engine == "truth":
        return song.drums
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, f"{song.name}_{engine}.npy")
    if os.path.exists(p):
        return np.load(p)
    mix = np.stack([song.mix] * 2).astype(np.float32)
    d = (S.separate_mdx(mix) if engine == "mdx" else S.separate_hpss(mix))[0]
    np.save(p, d)
    return d


def f1(ref, est, tol=TOL):
    ref, est = sorted(ref), sorted(est)
    used, tp = set(), 0
    for t in ref:
        j = np.searchsorted(est, t - tol)
        while j < len(est) and est[j] <= t + tol:
            if j not in used:
                used.add(j); tp += 1
                break
            j += 1
    p = tp / len(est) if est else 0.0
    r = tp / len(ref) if ref else 1.0
    return (2 * p * r / (p + r) if p + r else 0.0), p, r


def group(i):
    return "toms" if i in ("tom1", "tom2", "floor") else i


def evaluate(song, chart):
    out = {}
    for inst in INSTS:
        ref = [t for t, i in song.notes if group(i) == inst]
        est = [n.get("rt", n["t"]) for n in chart["notes"] if group(n["i"]) == inst]
        if ref or est:
            out[inst] = f1(ref, est)
    allref = [t for t, _ in song.notes]
    out["onsets"] = f1(sorted(set(round(t, 2) for t in allref)), sorted(set(round(n.get("rt", n["t"]), 2) for n in chart["notes"])))
    out["beats"] = f1(song.beats, chart["beats"], 0.07)
    out["downbeats"] = f1(song.downbeats, chart["downbeats"], 0.07)
    bounds_ref = [s[1] for s in song.sections[1:]]
    bounds_est = [s["start"] for s in chart["sections"][1:]]
    bar = 240 / song.bpm
    out["sections"] = f1(bounds_ref, bounds_est, bar * 0.6)
    out["fills"] = f1(song.fills, [f["start"] for f in chart["fills"]], bar)
    out["n_sections"] = (len(song.sections), len(chart["sections"]))
    return out


def run(styles, engine="mdx", verbose=True, cv=False):
    results = {}
    default_T = A.DEFAULT_TEMPLATES
    for st in styles:
        if cv:  # leave-one-song-out: templates never see this song's kit
            from learn_templates import learn
            A.DEFAULT_TEMPLATES = learn([x for x in STYLES if x != st], engine if engine != "truth" else "mdx")
        song = make_song(st)
        y_mix = librosa.resample(song.mix.astype(np.float32), orig_sr=SR, target_sr=22050)
        chart = A.chart_from_audio(y_mix, drum_stem(song, engine).astype(np.float32))
        r = evaluate(song, chart)
        A.DEFAULT_TEMPLATES = default_T
        results[st] = r
        if verbose:
            print(f"{st:8s} " + " ".join(f"{k}:{v[0]:.2f}" for k, v in r.items() if k != "n_sections") + f"  sections(true,found)={r['n_sections']}", flush=True)
    keys = [k for k in next(iter(results.values())) if k != "n_sections"]
    mean = {k: np.mean([results[s][k][0] for s in results if k in results[s]]) for k in keys}
    if verbose:
        print("MEAN     " + " ".join(f"{k}:{v:.2f}" for k, v in mean.items()))
    return results, mean


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    eng = "mdx"
    for a in sys.argv[1:]:
        if a.startswith("--engine="):
            eng = a.split("=", 1)[1]
    run(args[0].split(",") if args else list(STYLES), eng, cv="--cv" in sys.argv)
