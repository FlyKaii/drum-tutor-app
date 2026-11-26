"""Build the DrumTutor Windows installer.

Works on Linux (needs: python3 + pip, makensis, x86_64-w64-mingw32-gcc) or Windows (makensis on PATH;
the prebuilt DrumTutor.exe in this folder is used if mingw is missing).

    python packaging/windows/build.py            -> dist/DrumTutor-Setup-<version>.exe
    python packaging/windows/build.py --stage    -> only assemble build/DrumTutor (no installer)

What goes in:
  python/   official CPython for Windows x64 (NuGet "python" package) + all dependencies as
            win_amd64 wheels from PyPI (installed with pip --target --platform win_amd64)
  app/      backend, frontend, ONNX drum-separation models, launcher.py
  DrumTutor.exe  tiny native launcher (no console window)
ffmpeg comes from the imageio-ffmpeg wheel, so nothing else needs installing on the PC.
"""
import argparse
import glob
import io
import os
import shutil
import subprocess
import sys
import urllib.request
import zipfile

VERSION = "1.1.0"
PY_VERSION = "3.12.10"
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
CACHE = os.path.join(HERE, ".cache")
STAGE = os.path.join(ROOT, "build", "DrumTutor")
DIST = os.path.join(ROOT, "dist")

REQUIREMENTS = [
    "fastapi>=0.110", "uvicorn>=0.29", "python-multipart>=0.0.9", "yt-dlp>=2025.1.1",
    "librosa>=0.10", "soundfile>=0.12", "numpy>=1.26,<3", "onnxruntime>=1.18", "imageio-ffmpeg>=0.5",
    "msvc-runtime",  # VC++ runtime DLLs, so onnxruntime works on PCs without the redistributable
]
MODELS = ["kuielab_b_drums", "kuielab_a_drums"]
# big folders nobody needs at runtime
PRUNE = ["tests", "__pycache__", "benchmarks"]  # never "testing": numpy.testing is imported at runtime
PRUNE_KEEP = {"numpy/_core/include", "scipy/_lib"}  # (paths under these are left alone)


def log(*a):
    print("[build]", *a, flush=True)


def fetch(url, dst):
    if os.path.exists(dst) and os.path.getsize(dst) > 0:
        return dst
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    log("download", url)
    req = urllib.request.Request(url, headers={"User-Agent": "drumtutor-build"})
    with urllib.request.urlopen(req, timeout=300) as r, open(dst + ".part", "wb") as f:
        shutil.copyfileobj(r, f)
    os.replace(dst + ".part", dst)
    return dst


def stage_python():
    nupkg = fetch(f"https://api.nuget.org/v3-flatcontainer/python/{PY_VERSION}/python.{PY_VERSION}.nupkg",
                  os.path.join(CACHE, f"python.{PY_VERSION}.nupkg"))
    dst = os.path.join(STAGE, "python")
    with zipfile.ZipFile(nupkg) as z:
        for m in z.namelist():
            if m.startswith("tools/") and not m.endswith("/"):
                rel = m[len("tools/"):]
                out = os.path.join(dst, *rel.split("/"))
                os.makedirs(os.path.dirname(out), exist_ok=True)
                with z.open(m) as src, open(out, "wb") as f:
                    shutil.copyfileobj(src, f)
    assert os.path.exists(os.path.join(dst, "python.exe")), "python.exe missing from NuGet package"
    log("python", PY_VERSION, "staged")


def stage_packages():
    site = os.path.join(STAGE, "python", "Lib", "site-packages")
    os.makedirs(site, exist_ok=True)
    cmd = [sys.executable, "-m", "pip", "install", "--quiet", "--disable-pip-version-check", "--no-compile",
           "--target", site, "--platform", "win_amd64", "--python-version", PY_VERSION.rsplit(".", 1)[0],
           "--implementation", "cp", "--only-binary=:all:", "--cache-dir", os.path.join(CACHE, "pip")] + REQUIREMENTS
    log("pip install (win_amd64) ...")
    subprocess.run(cmd, check=True)
    # VC++ runtime DLLs must sit next to python.exe to be found
    import re
    for dll in glob.glob(os.path.join(site, "**", "*.dll"), recursive=True):
        if not re.fullmatch(r"(msvcp140(_\w+)?|vcruntime140(_\w+)?|concrt140)\.dll", os.path.basename(dll), re.I):
            continue  # skip hash-named private copies bundled by numpy/scipy
        target = os.path.join(STAGE, "python", os.path.basename(dll))
        if not os.path.exists(target):
            shutil.copy2(dll, target)
    # pip --target leaves the msvc-runtime data dir around; remove scripts we don't use
    shutil.rmtree(os.path.join(site, "bin"), ignore_errors=True)
    # prune test suites etc.
    removed = 0
    for dirpath, dirnames, _ in os.walk(site, topdown=True):
        for d in list(dirnames):
            full = os.path.join(dirpath, d)
            rel = os.path.relpath(full, site).replace(os.sep, "/")
            if d in PRUNE and not any(rel.startswith(k) for k in PRUNE_KEEP):
                shutil.rmtree(full, ignore_errors=True)
                dirnames.remove(d)
                removed += 1
    log(f"packages installed, pruned {removed} test/cache folders")


def stage_app():
    app = os.path.join(STAGE, "app")
    shutil.copytree(os.path.join(ROOT, "frontend"), os.path.join(app, "frontend"))
    os.makedirs(os.path.join(app, "backend", "models"))
    for f in ("analyze.py", "separation.py", "server.py"):
        shutil.copy2(os.path.join(ROOT, "backend", f), os.path.join(app, "backend", f))
    for m in MODELS:
        src = os.path.join(ROOT, "backend", "models", m + ".onnx")
        if not os.path.exists(src):
            fetch(f"https://github.com/TRvlvr/model_repo/releases/download/all_public_uvr_models/{m}.onnx", src)
        shutil.copy2(src, os.path.join(app, "backend", "models", m + ".onnx"))
    shutil.copy2(os.path.join(HERE, "launcher.py"), os.path.join(app, "launcher.py"))
    log("app staged")


def stage_launcher():
    exe = os.path.join(HERE, "DrumTutor.exe")
    # recompile only where the full mingw cross toolchain exists; otherwise use the committed exe
    if shutil.which("x86_64-w64-mingw32-gcc") and shutil.which("x86_64-w64-mingw32-windres"):
        subprocess.run(["x86_64-w64-mingw32-windres", "launcher.rc", "-O", "coff", "-o", "launcher.res"], cwd=HERE, check=True)
        subprocess.run(["x86_64-w64-mingw32-gcc", "-O2", "-municode", "-mwindows", "launcher.c", "launcher.res",
                        "-lshlwapi", "-o", "DrumTutor.exe"], cwd=HERE, check=True)
        os.remove(os.path.join(HERE, "launcher.res"))
    if not os.path.exists(exe):
        sys.exit("DrumTutor.exe missing and no mingw compiler found")
    shutil.copy2(exe, os.path.join(STAGE, "DrumTutor.exe"))
    shutil.copy2(os.path.join(HERE, "drumtutor.ico"), os.path.join(STAGE, "drumtutor.ico"))


def build_installer():
    os.makedirs(DIST, exist_ok=True)
    out = os.path.join(DIST, f"DrumTutor-Setup-{VERSION}.exe")
    makensis = shutil.which("makensis") or r"C:\Program Files (x86)\NSIS\makensis.exe"
    log("makensis ... (compressing, takes a few minutes)")
    defs = [f"-DVERSION={VERSION}", f"-DSTAGE={STAGE}", f"-DOUTFILE={out}"]
    nsis_root = os.path.dirname(os.path.realpath(shutil.which(makensis) or makensis))
    stub_dirs = [os.path.join(nsis_root, "Stubs"), os.path.join(nsis_root, "..", "share", "nsis", "Stubs"), "/usr/share/nsis/Stubs"]
    if not any(os.path.exists(os.path.join(d, "lzma_solid-amd64-unicode")) for d in stub_dirs):
        log("NSIS has no 64-bit stub here: building a 32-bit setup program (installs the same 64-bit app)")
        defs.append("-DNO_AMD64_STUB")
    subprocess.run([makensis, "-V2", *defs, os.path.join(HERE, "installer.nsi")], cwd=HERE, check=True)
    log("installer:", out, f"{os.path.getsize(out) / 1e6:.0f} MB")
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stage", action="store_true", help="assemble build/DrumTutor only")
    ap.add_argument("--reuse", action="store_true", help="keep an existing staged python/ (faster rebuilds)")
    a = ap.parse_args()
    keep_py = a.reuse and os.path.exists(os.path.join(STAGE, "python", "python.exe"))
    if os.path.exists(STAGE):
        for item in os.listdir(STAGE):
            if keep_py and item == "python":
                continue
            p = os.path.join(STAGE, item)
            shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
    os.makedirs(STAGE, exist_ok=True)
    if not keep_py:
        stage_python()
        stage_packages()
    stage_app()
    stage_launcher()
    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(STAGE) for f in fs)
    log(f"staged {STAGE} ({total / 1e6:.0f} MB)")
    if not a.stage:
        build_installer()


if __name__ == "__main__":
    main()
