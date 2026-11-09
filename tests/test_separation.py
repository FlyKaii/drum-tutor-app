"""Stem quality and integrity."""
import numpy as np
import pytest
import soundfile as sf

import separation as S
from conftest import sdr
from songgen import SR

SECONDS = 20


def clip(song):
    n = SECONDS * SR
    return np.stack([song.mix[:n]] * 2).astype(np.float32), song.drums[:n], song.backing[:n]


def test_engines_listed():
    eng = S.available_engines()
    assert eng[-1] == "hpss"
    assert "mdx" in eng, "onnxruntime missing: the AI separator would silently fall back to HPSS"


def test_models_present():
    for m in S.MDX_MODELS:
        assert S.model_path(m, download=False), f"model {m} not in {S.MODEL_DIR}"


@pytest.mark.slow
@pytest.mark.parametrize("style,min_db", [("rock", 7.5), ("funk", 12.0), ("electro", 15.0)])
def test_mdx_quality(songs, style, min_db):
    mix, dref, bref = clip(songs(style))
    d = S.separate_mdx(mix)
    assert sdr(dref, d[0]) >= min_db
    assert sdr(bref, mix[0] - d[0]) >= min_db - 1


@pytest.mark.slow
def test_hpss_fallback_quality(songs):
    mix, dref, _ = clip(songs("funk"))
    assert sdr(dref, S.separate_hpss(mix)[0]) >= 8.0


@pytest.mark.slow
@pytest.mark.parametrize("engine", ["mdx", "hpss"])
def test_separate_writes_aligned_stems(songs, tmp_path, engine):
    mix, _, _ = clip(songs("rock"))
    src = tmp_path / "source.wav"
    sf.write(src, mix.T, SR)
    d, b, used = S.separate(str(src), str(tmp_path), engine=engine)
    assert used == engine
    dd, _ = sf.read(d, always_2d=True)
    bb, _ = sf.read(b, always_2d=True)
    assert dd.shape == bb.shape == mix.T.shape
    assert np.abs(dd + bb - mix.T).max() < 1e-4, "drums + backing must reconstruct the mix"


def test_separate_falls_back(tmp_path, monkeypatch):
    """A broken AI engine must not break analysis."""
    y = (np.random.default_rng(0).standard_normal((SR * 3, 2)) * 0.1).astype(np.float32)
    src = tmp_path / "source.wav"
    sf.write(src, y, SR)
    monkeypatch.setattr(S, "separate_mdx", lambda *a, **k: (_ for _ in ()).throw(RuntimeError("boom")))
    monkeypatch.setattr(S, "available_engines", lambda: ["mdx", "hpss"])
    _, _, used = S.separate(str(src), str(tmp_path))
    assert used == "hpss"
