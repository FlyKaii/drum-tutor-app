"""Runs the Playwright browser smoke test (tests/ui/smoke.js) against a live server."""
import os
import shutil
import socket
import subprocess
import sys
import time
import urllib.request

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
pytestmark = [pytest.mark.ui, pytest.mark.skipif(not shutil.which("node"), reason="node not installed")]


@pytest.fixture(scope="module")
def server(tmp_path_factory):
    data = tmp_path_factory.mktemp("data")
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    env = dict(os.environ, DRUMTUTOR_DATA=str(data))
    p = subprocess.Popen([sys.executable, "-m", "uvicorn", "server:app", "--port", str(port)],
                         cwd=os.path.join(HERE, "..", "backend"), env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    url = f"http://127.0.0.1:{port}"
    for _ in range(100):
        try:
            urllib.request.urlopen(url + "/api/health", timeout=1)
            break
        except Exception:
            time.sleep(0.2)
    yield url
    p.terminate()


def test_browser_smoke(server):
    r = subprocess.run(["node", os.path.join(HERE, "ui", "smoke.js"), server], capture_output=True, text=True, timeout=300)
    print(r.stdout, r.stderr)
    assert r.returncode == 0, r.stdout + r.stderr
