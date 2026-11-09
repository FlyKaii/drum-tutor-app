"""
DrumTutor server: queue analysis jobs, serve the player and analyzed songs.

  uvicorn server:app --host 0.0.0.0 --port 8000     (run from backend/)
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import threading
import time
import traceback
import uuid
from concurrent.futures import ThreadPoolExecutor

from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import analyze

ROOT = os.path.dirname(os.path.abspath(__file__))
FRONTEND = os.path.join(ROOT, "..", "frontend")
DATA = os.environ.get("DRUMTUTOR_DATA", os.path.join(ROOT, "..", "data"))
os.makedirs(DATA, exist_ok=True)

app = FastAPI(title="DrumTutor")
pool = ThreadPoolExecutor(max_workers=1)  # analysis is CPU heavy: one at a time
jobs: dict[str, dict] = {}
lock = threading.Lock()


def youtube_id(url: str) -> str | None:
    m = re.search(r"(?:v=|youtu\.be/|shorts/|embed/|live/)([A-Za-z0-9_-]{11})", url)
    return m.group(1) if m else None


def song_dir(song_id: str) -> str:
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", song_id):
        raise HTTPException(400, "bad song id")
    return os.path.join(DATA, song_id)


def set_job(jid, **kw):
    with lock:
        jobs[jid].update(kw, updated=time.time())


def run_job(jid: str, song_id: str, url: str | None, upload_path: str | None, title: str | None):
    out = song_dir(song_id)
    progress = lambda msg, p: set_job(jid, message=msg, progress=round(p, 3))
    try:
        set_job(jid, status="running")
        if url:
            progress("Downloading audio", 0.02)
            meta, wav = analyze.download_youtube(url, out, progress)
        else:
            meta, wav = {"title": title or "Uploaded song"}, upload_path
        analyze.analyze(wav, out, meta, progress)
        for f in os.listdir(out):  # keep the folder small
            if f.startswith("source.") or f.startswith("upload."):
                os.remove(os.path.join(out, f))
        set_job(jid, status="done", progress=1.0, message="Ready")
    except Exception as e:  # noqa: BLE001
        traceback.print_exc()
        msg = str(e)
        if "Sign in to confirm" in msg or "bot" in msg.lower():
            msg = "YouTube blocked the download (bot check). Try again later, update yt-dlp, or upload the audio file instead."
        set_job(jid, status="error", message=msg[:500])
        if not os.path.exists(os.path.join(out, "chart.json")):
            shutil.rmtree(out, ignore_errors=True)


class JobIn(BaseModel):
    url: str
    force: bool = False


@app.post("/api/jobs")
def create_job(body: JobIn):
    url = body.url.strip()
    if not re.match(r"^https?://", url):
        raise HTTPException(400, "Paste a full YouTube link (https://...)")
    yid = youtube_id(url)
    song_id = "yt_" + yid if yid else "url_" + hashlib.sha1(url.encode()).hexdigest()[:12]
    if os.path.exists(os.path.join(song_dir(song_id), "chart.json")) and not body.force:
        return {"job": None, "song": song_id, "cached": True}
    with lock:  # same song already in progress?
        for jid, j in jobs.items():
            if j["song"] == song_id and j["status"] in ("queued", "running"):
                return {"job": jid, "song": song_id}
    os.makedirs(song_dir(song_id), exist_ok=True)
    jid = uuid.uuid4().hex[:12]
    jobs[jid] = {"id": jid, "song": song_id, "status": "queued", "progress": 0, "message": "Queued", "updated": time.time()}
    pool.submit(run_job, jid, song_id, url, None, None)
    return {"job": jid, "song": song_id}


@app.post("/api/upload")
async def upload(file: UploadFile = File(...)):
    data = await file.read()
    if len(data) > 200 * 1024 * 1024:
        raise HTTPException(413, "File too large")
    song_id = "up_" + hashlib.sha1(data).hexdigest()[:12]
    d = song_dir(song_id)
    if os.path.exists(os.path.join(d, "chart.json")):
        return {"job": None, "song": song_id, "cached": True}
    os.makedirs(d, exist_ok=True)
    ext = os.path.splitext(file.filename or "")[1][:8] or ".bin"
    path = os.path.join(d, "upload" + ext)
    with open(path, "wb") as f:
        f.write(data)
    jid = uuid.uuid4().hex[:12]
    title = os.path.splitext(os.path.basename(file.filename or "Uploaded song"))[0]
    jobs[jid] = {"id": jid, "song": song_id, "status": "queued", "progress": 0, "message": "Queued", "updated": time.time()}
    pool.submit(run_job, jid, song_id, None, path, title)
    return {"job": jid, "song": song_id}


@app.get("/api/jobs/{jid}")
def get_job(jid: str):
    if jid not in jobs:
        raise HTTPException(404, "unknown job")
    return jobs[jid]


@app.get("/api/songs")
def list_songs():
    out = []
    for sid in os.listdir(DATA):
        p = os.path.join(DATA, sid, "chart.json")
        if not os.path.exists(p):
            continue
        try:
            with open(p) as f:
                c = json.load(f)
        except Exception:  # noqa: BLE001
            continue
        out.append({"id": sid, "title": c.get("title"), "artist": c.get("artist"), "bpm": c.get("bpm"),
                    "duration": c.get("duration"), "thumbnail": c.get("thumbnail"),
                    "edited": os.path.exists(os.path.join(DATA, sid, "chart.edited.json")),
                    "mtime": os.path.getmtime(p)})
    out.sort(key=lambda s: -s["mtime"])
    return out


@app.get("/api/songs/{song_id}")
def get_song(song_id: str, original: bool = False):
    d = song_dir(song_id)
    edited = os.path.join(d, "chart.edited.json")
    p = edited if (os.path.exists(edited) and not original) else os.path.join(d, "chart.json")
    if not os.path.exists(p):
        raise HTTPException(404, "song not found")
    with open(p) as f:
        c = json.load(f)
    c["id"] = song_id
    c["edited"] = p == edited
    c["audio"] = {k: f"/data/{song_id}/{v}" for k, v in (c.get("audio") or {}).items()}
    return JSONResponse(c)


@app.put("/api/songs/{song_id}/chart")
def save_chart(song_id: str, chart: dict):
    d = song_dir(song_id)
    if not os.path.exists(os.path.join(d, "chart.json")):
        raise HTTPException(404, "song not found")
    with open(os.path.join(d, "chart.json")) as f:
        orig = json.load(f)
    # only the editable parts are taken from the client
    for k in ("notes", "sections", "fills", "downbeats", "beats", "title", "artist"):
        if k in chart:
            orig[k] = chart[k]
    with open(os.path.join(d, "chart.edited.json"), "w") as f:
        json.dump(orig, f)
    return {"ok": True}


@app.delete("/api/songs/{song_id}/chart")
def revert_chart(song_id: str):
    p = os.path.join(song_dir(song_id), "chart.edited.json")
    if os.path.exists(p):
        os.remove(p)
    return {"ok": True}


@app.delete("/api/songs/{song_id}")
def delete_song(song_id: str):
    shutil.rmtree(song_dir(song_id), ignore_errors=True)
    return {"ok": True}


@app.get("/api/health")
def health():
    return {"ok": True, "app": "drumtutor", "engines": analyze.available_engines(),
            "desktop": os.environ.get("DRUMTUTOR_DESKTOP") == "1"}


@app.post("/api/shutdown")
def shutdown(x_drumtutor: str | None = Header(default=None)):
    """Used by the desktop launcher's "Stop DrumTutor" shortcut. The custom header can't be sent
    cross-origin without a CORS preflight (which this server never approves), so web pages can't call it."""
    if x_drumtutor != "launcher":
        raise HTTPException(403, "launcher only")
    threading.Timer(0.3, lambda: os._exit(0)).start()
    return {"ok": True}


app.mount("/data", StaticFiles(directory=DATA), name="data")
app.mount("/", StaticFiles(directory=FRONTEND, html=True), name="frontend")
