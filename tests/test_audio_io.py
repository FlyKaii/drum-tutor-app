"""The player switches between mix / drums / backing MP3s at the same timestamp, so the encoded
files must stay sample-aligned with the source and with each other."""
import numpy as np
import librosa
import scipy.signal as sps
import soundfile as sf

import analyze as A

SR = 44100


def test_ffmpeg_found():
    assert A.ffmpeg_exe()


def test_mp3_encoding_is_sample_aligned(tmp_path):
    n = SR * 6
    y = np.zeros(n, np.float32)
    for k in range(0, n, int(SR * 0.37)):
        y[k:k + 200] = np.hanning(200)  # clicks at irregular spacing
    y += 0.05 * np.sin(2 * np.pi * 220 * np.arange(n) / SR)
    src = tmp_path / "x.wav"
    sf.write(src, np.stack([y, y], 1), SR)
    A.encode_for_web(str(src), str(tmp_path / "x.mp3"))
    z, _ = librosa.load(tmp_path / "x.mp3", sr=SR, mono=True)
    assert abs(len(z) - n) <= 1, "encoder padding changed the length"
    c = sps.fftconvolve(z[: SR * 4], y[: SR * 4][::-1])
    assert np.argmax(c) - (SR * 4 - 1) == 0, "MP3 is shifted against the source"


def test_to_wav_converts_any_input(tmp_path):
    y = np.sin(2 * np.pi * 440 * np.arange(22050 * 2) / 22050).astype(np.float32)
    sf.write(tmp_path / "in.flac", y, 22050)
    out = A.to_wav(str(tmp_path / "in.flac"), str(tmp_path))
    z, sr = sf.read(out)
    assert sr == SR and z.ndim == 2 and z.shape[1] == 2
