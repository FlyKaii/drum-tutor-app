"""Download real recorded drum + instrument one-shots used to build realistic test songs.

Sources (public GitHub repos): Tonejs/audio, nbrosowsky/tonejs-instruments, wesbos/JavaScript30.
Saved under tests/.samples (git-ignored). Safe to re-run; existing files are skipped.
"""
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, ".samples")
TONE = "https://raw.githubusercontent.com/Tonejs/audio/master"
INST = "https://raw.githubusercontent.com/nbrosowsky/tonejs-instruments/master/samples"
WES = "https://raw.githubusercontent.com/wesbos/JavaScript30/master/01%20-%20JavaScript%20Drum%20Kit/sounds"

FILES = {}
for kit in ("acoustic-kit", "LINN", "CR78", "breakbeat8", "Stark"):
    for s in ("kick", "snare", "hihat", "tom1", "tom2", "tom3"):
        FILES[f"kits/{kit}/{s}.mp3"] = f"{TONE}/drum-samples/{kit}/{s}.mp3"
for s in ("ride", "openhat", "hihat", "kick", "snare", "tom", "clap", "boom"):
    FILES[f"kits/wes/{s}.wav"] = f"{WES}/{s}.wav"
NOTES = {
    "bass-electric": ["G1", "As1", "Cs2", "E2", "G2", "As2", "Cs3", "E3"],
    "guitar-electric": ["A2", "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4"],
    "piano": ["A2", "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4"],
    "organ": ["C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4"],
}
for inst, notes in NOTES.items():
    for n in notes:
        FILES[f"inst/{inst}/{n}.mp3"] = f"{INST}/{inst}/{n}.mp3"


def fetch(quiet=False):
    missing = []
    for rel, url in FILES.items():
        dst = os.path.join(OUT, rel)
        if os.path.exists(dst) and os.path.getsize(dst) > 0:
            continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "drumtutor-tests"})
            with urllib.request.urlopen(req, timeout=30) as r, open(dst, "wb") as f:
                f.write(r.read())
            if not quiet:
                print("got", rel)
        except Exception as e:  # noqa: BLE001
            missing.append((rel, str(e)))
    return missing


if __name__ == "__main__":
    miss = fetch()
    for m in miss:
        print("MISSING", *m)
    sys.exit(1 if miss else 0)
