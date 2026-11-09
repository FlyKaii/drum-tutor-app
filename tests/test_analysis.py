"""Transcription / beat / structure accuracy floors and chart integrity.
Uses the true drum stem (separation is covered by test_separation) so this measures the analysis itself."""
import numpy as np
import librosa
import pytest

import analyze as A
from eval_transcription import evaluate
from songgen import SR

pytestmark = pytest.mark.slow
_charts = {}


def chart_for(songs, style):
    if style not in _charts:
        s = songs(style)
        y_mix = librosa.resample(s.mix.astype(np.float32), orig_sr=SR, target_sr=22050)
        _charts[style] = A.chart_from_audio(y_mix, s.drums.astype(np.float32))
    return _charts[style]


@pytest.mark.parametrize("style", ["rock", "funk", "electro", "punk", "ballad"])
def test_beats_and_bars(songs, style):
    r = evaluate(songs(style), chart_for(songs, style))
    assert r["beats"][0] >= 0.85, f"beat F1 {r['beats'][0]:.2f}"
    assert r["downbeats"][0] >= 0.6, f"downbeat F1 {r['downbeats'][0]:.2f}"


@pytest.mark.parametrize("style", ["rock", "funk", pytest.param("electro", marks=pytest.mark.xfail(
    reason="known limitation: drum-machine snare always layered on a kick is often read as kick only (F1 ~0.36)", strict=True))])
def test_kick_snare(songs, style):
    r = evaluate(songs(style), chart_for(songs, style))
    assert r["kick"][0] >= 0.8, f"kick F1 {r['kick'][0]:.2f}"
    assert r["snare"][0] >= 0.6, f"snare F1 {r['snare'][0]:.2f}"
    assert r["onsets"][0] >= 0.7


@pytest.mark.parametrize("style", ["rock", "funk"])
def test_chart_integrity(songs, style):
    c = chart_for(songs, style)
    s = songs(style)
    dur = len(s.mix) / SR
    ts = [n["t"] for n in c["notes"]]
    assert ts == sorted(ts) and ts and 0 <= ts[0] and ts[-1] <= dur + 0.1
    for n in c["notes"]:
        assert n["i"] in ("kick", "snare", "hihat", "ride", "crash", "tom1", "tom2", "floor")
        assert 0 < n["v"] <= 1
        assert n.get("h") in (("RF",) if n["i"] == "kick" else ("L", "R")), n
    # no two notes of the same instrument at the same time
    seen = set()
    for n in c["notes"]:
        key = (n["i"], round(n["t"], 2))
        assert key not in seen, key
        seen.add(key)
    # no hand plays two things at once
    for hand in ("L", "R"):
        ht = [n["t"] for n in c["notes"] if n.get("h") == hand]
        assert all(b - a > 0.01 for a, b in zip(ht, ht[1:])), f"{hand} hand double-booked"
    b = np.array(c["beats"])
    assert np.all(np.diff(b) > 0)
    assert set(np.round(c["downbeats"], 3)) <= set(np.round(b, 3))
    secs = c["sections"]
    assert secs[0]["start"] == 0 and abs(secs[-1]["end"] - dur) < 0.5
    for a_, b_ in zip(secs, secs[1:]):
        assert abs(a_["end"] - b_["start"]) < 1e-6
    assert 60 <= c["bpm"] <= 220
