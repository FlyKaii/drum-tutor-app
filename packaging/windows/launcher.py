"""DrumTutor desktop launcher (Windows). Started by DrumTutor.exe with the bundled pythonw.exe.

  launcher.py          start the server (if not already running) and open the browser
  launcher.py --stop   stop a running server
  launcher.py --lan    also allow other devices on your network (e.g. your phone)
"""
import json
import os
import sys
import threading
import time
import traceback
import urllib.request
import webbrowser

APP_DIR = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("DRUMTUTOR_PORT", "8765"))
URL = f"http://127.0.0.1:{PORT}"
HOME = os.path.join(os.environ.get("LOCALAPPDATA") or os.path.expanduser("~"), "DrumTutor")
DATA = os.path.join(HOME, "songs")
LOG = os.path.join(HOME, "drumtutor.log")


def message(text, title="DrumTutor", error=False):
    try:
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, text, title, 0x10 if error else 0x40)
    except Exception:  # noqa: BLE001 - not on Windows
        print(text)


def running():
    try:
        with urllib.request.urlopen(URL + "/api/health", timeout=1.5) as r:
            return json.load(r).get("app") == "drumtutor"
    except Exception:  # noqa: BLE001
        return False


def stop():
    try:
        req = urllib.request.Request(URL + "/api/shutdown", method="POST", headers={"X-DrumTutor": "launcher"})
        urllib.request.urlopen(req, timeout=3)
    except Exception:  # noqa: BLE001
        pass


def main():
    os.makedirs(DATA, exist_ok=True)
    if "--stop" in sys.argv:
        stop()
        return
    if running():
        webbrowser.open(URL)
        return

    # pythonw has no console: send output to a log file
    log = open(LOG, "a", buffering=1, encoding="utf-8")
    sys.stdout = sys.stderr = log
    print(f"\n=== DrumTutor starting {time.ctime()} ===")
    os.environ["DRUMTUTOR_DATA"] = DATA
    os.environ["DRUMTUTOR_DESKTOP"] = "1"
    sys.path.insert(0, os.path.join(APP_DIR, "backend"))
    os.chdir(os.path.join(APP_DIR, "backend"))

    try:
        import uvicorn
        import server  # noqa: F401  (imports librosa etc. - surfaces install problems early)
    except Exception:  # noqa: BLE001
        traceback.print_exc()
        message("DrumTutor could not start:\n\n" + traceback.format_exc()[-800:] + f"\n\nLog: {LOG}", error=True)
        return

    def open_when_ready():
        for _ in range(120):
            if running():
                webbrowser.open(URL)
                return
            time.sleep(0.25)
        message(f"DrumTutor is taking long to start. Check the log:\n{LOG}", error=True)

    threading.Thread(target=open_when_ready, daemon=True).start()
    host = "0.0.0.0" if "--lan" in sys.argv else "127.0.0.1"
    try:
        uvicorn.run("server:app", host=host, port=PORT, log_level="warning", log_config=None)
    except SystemExit:
        pass
    except Exception:  # noqa: BLE001
        traceback.print_exc()
        message(f"DrumTutor stopped with an error. Port {PORT} may be in use.\n\nLog: {LOG}", error=True)


if __name__ == "__main__":
    main()
