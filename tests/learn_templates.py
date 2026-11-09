"""Learn per-instrument spectral templates (rise spectrum in log bands) from isolated hits
in generated songs. Output is pasted into analyze.py as DEFAULT_TEMPLATES.
    python learn_templates.py [exclude_style]
"""
import sys, os, collections
import numpy as np
import librosa
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "backend")]
import analyze as A
from songgen import make_song, STYLES, SR
from eval_transcription import drum_stem

CLASSES = ["kick", "snare", "cym", "tom"]


def cls(i):
    return {"hihat": "cym", "ride": "cym", "crash": "cym", "tom1": "tom", "tom2": "tom", "floor": "tom"}.get(i, i)


def learn(styles, engine="mdx"):
    acc = collections.defaultdict(list)
    for st in styles:
        s = make_song(st)
        y = drum_stem(s, engine).astype(np.float32)
        S = A.drum_spectrogram(y)
        groups = collections.defaultdict(set)
        for t, i in s.notes:
            groups[round(t, 2)].add(cls(i))
        for t, ins in groups.items():
            if len(ins) != 1 or "crash" in ins:
                continue
            v = A.rise_bands(S, int(round(t * A.AN_SR / A.HOP)) + 1)
            if v.sum() > 0:
                acc[next(iter(ins))].append(v / v.sum())
    T = np.array([np.median(acc[c], 0) for c in CLASSES])
    return T / T.sum(1, keepdims=True)


if __name__ == "__main__":
    ex = sys.argv[1] if len(sys.argv) > 1 else None
    T = learn([s for s in STYLES if s != ex])
    np.set_printoptions(precision=4, suppress=True)
    print("DEFAULT_TEMPLATES = np.array([")
    for c, row in zip(CLASSES, T):
        print("    [" + ", ".join(f"{x:.4f}" for x in row) + f"],  # {c}")
    print("])")
