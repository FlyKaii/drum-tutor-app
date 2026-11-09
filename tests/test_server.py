"""HTTP API end to end (upload -> analysis job -> chart -> edit -> revert -> delete)."""
import io
import time

import numpy as np
import pytest
import soundfile as sf


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DRUMTUTOR_DATA", str(tmp_path))
    monkeypatch.setenv("DRUMTUTOR_ENGINE", "hpss")  # fast; engines are tested elsewhere
    import importlib
    import server
    importlib.reload(server)
    from fastapi.testclient import TestClient
    return TestClient(server.app)


def wav_bytes(seconds=12):
    from songgen import make_song, SR
    s = make_song("rock")
    y = s.mix[: SR * seconds]
    buf = io.BytesIO()
    sf.write(buf, np.stack([y, y], 1), SR, format="WAV")
    return buf.getvalue()


def test_health(client):
    r = client.get("/api/health").json()
    assert r["ok"] and r["app"] == "drumtutor" and "hpss" in r["engines"]


def test_shutdown_needs_launcher_header(client):
    assert client.post("/api/shutdown").status_code == 403


def test_bad_inputs(client):
    assert client.post("/api/jobs", json={"url": "not a url"}).status_code == 400
    assert client.get("/api/songs/../../etc").status_code in (400, 404)
    assert client.get("/api/jobs/nope").status_code == 404


@pytest.mark.slow
def test_upload_analyze_edit_cycle(client):
    r = client.post("/api/upload", files={"file": ("my song.wav", wav_bytes(), "audio/wav")}).json()
    job, song = r["job"], r["song"]
    for _ in range(300):
        j = client.get(f"/api/jobs/{job}").json()
        if j["status"] in ("done", "error"):
            break
        time.sleep(0.5)
    assert j["status"] == "done", j
    # same file again is served from the library
    assert client.post("/api/upload", files={"file": ("x.wav", wav_bytes(), "audio/wav")}).json()["cached"]

    lib = client.get("/api/songs").json()
    assert lib[0]["id"] == song and lib[0]["title"] == "my song"
    c = client.get(f"/api/songs/{song}").json()
    assert c["notes"] and c["separation"] == "hpss" and not c["edited"]
    for k in ("mix", "drums", "backing"):
        a = client.get(c["audio"][k])
        assert a.status_code == 200 and len(a.content) > 10000

    notes = c["notes"][:-1] + [dict(c["notes"][-1], i="ride")]
    assert client.put(f"/api/songs/{song}/chart", json={"notes": notes}).json()["ok"]
    c2 = client.get(f"/api/songs/{song}").json()
    assert c2["edited"] and c2["notes"][-1]["i"] == "ride"
    assert client.get(f"/api/songs/{song}?original=true").json()["notes"][-1]["i"] == c["notes"][-1]["i"]
    client.delete(f"/api/songs/{song}/chart")
    assert not client.get(f"/api/songs/{song}").json()["edited"]
    client.delete(f"/api/songs/{song}")
    assert client.get(f"/api/songs/{song}").status_code == 404
