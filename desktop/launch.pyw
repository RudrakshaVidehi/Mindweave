"""Run the Windows workspace in a dedicated WebView2 window."""
import ctypes
import hashlib
import json
import os
import secrets
import site
import socket
import sys
import threading
import time
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
DEFAULT_DATA = Path(os.environ["LOCALAPPDATA"]) / "Mindweave"
DATA = Path(os.getenv("MINDWEAVE_DESKTOP_DATA", DEFAULT_DATA)).resolve()
MUTEX = "Local\\Mindweave-Studio-Desktop"
if DATA != DEFAULT_DATA.resolve():
    MUTEX += "-" + hashlib.sha256(os.fsencode(DATA)).hexdigest()[:16]
DATA.mkdir(parents=True, exist_ok=True)
sys.stdout = sys.stderr = (DATA / "studio.log").open("a", encoding="utf8", buffering=1)
sys.dont_write_bytecode = True
site.addsitedir(str(ROOT / "packages"))
sys.path.insert(0, str(ROOT / "backend"))
INSTANCE = DATA / "instance.json"


class ExternalLinks:
    def __init__(self, integrations):
        self.integrations = integrations

    def open_external(self, url):
        target = urlsplit(url)
        integration = urlsplit(self.integrations)
        identity = (target.scheme, target.netloc, target.path)
        google = ("https", "accounts.google.com", "/o/oauth2/v2/auth")
        companion = (integration.scheme, integration.netloc, "/")
        if identity not in (google, companion):
            raise ValueError("Mindweave only opens configured integration and consent pages.")
        os.startfile(url)
        return True


def existing(stop=False):
    for _ in range(25):
        try:
            entry = json.loads(INSTANCE.read_text())
            url = entry["url"]
            if urlsplit(url).hostname != "127.0.0.1":
                return False
            endpoint = "/desktop/quit" if stop else "/desktop/ping"
            request = urllib.request.Request(url + endpoint, data=b"{}" if stop else None,
                headers={"Content-Type": "application/json", "X-Mindweave-Instance": entry["token"]})
            with urllib.request.urlopen(request, timeout=1) as response:
                if json.load(response) != {"app": "Mindweave"}:
                    return False
            if not stop:
                hwnd = ctypes.windll.user32.FindWindowW(None, "Mindweave")
                if hwnd:
                    ctypes.windll.user32.ShowWindow(hwnd, 9)
                    ctypes.windll.user32.SetForegroundWindow(hwnd)
            return True
        except (OSError, ValueError, KeyError):
            time.sleep(.15)
    return False


def prepare_child_job():
    import win32api
    import win32job

    group = win32job.CreateJobObject(None, f"Local\\Mindweave-children-{os.getpid()}")
    limits = win32job.QueryInformationJobObject(group, win32job.JobObjectExtendedLimitInformation)
    limits["BasicLimitInformation"]["LimitFlags"] |= win32job.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
    win32job.SetInformationJobObject(group, win32job.JobObjectExtendedLimitInformation, limits)
    win32job.AssignProcessToJobObject(group, win32api.GetCurrentProcess())
    return group


def local_port():
    with socket.socket() as check:
        check.bind(("127.0.0.1", 0))
        return check.getsockname()[1]


def run():
    if "--quit" in sys.argv:
        existing(True)
        return

    import win32api
    import win32event
    mutex = win32event.CreateMutex(None, False, MUTEX)
    if win32api.GetLastError() == 183:
        existing()
        return

    import uvicorn
    from fastapi import HTTPException, Request

    os.environ["MINDWEAVE_ENGINE_ROOT"] = str(ROOT / "engine")
    os.environ["ORBIT_RUNTIME_URL"] = f"http://127.0.0.1:{local_port()}"
    headless = "--no-browser" in sys.argv or "--headless" in sys.argv
    managed_children = prepare_child_job()
    from main import app
    import library_runtime

    with socket.socket() as sock:
        try:
            sock.bind(("127.0.0.1", 8000))
        except OSError:
            sock.bind(("127.0.0.1", 0))
        url = f"http://127.0.0.1:{sock.getsockname()[1]}"
        token = secrets.token_hex(32)
        server = uvicorn.Server(uvicorn.Config(app, log_level="warning", access_log=False, timeout_graceful_shutdown=5))
        window = None

        def authenticate(request):
            if not secrets.compare_digest(token, request.headers.get("x-mindweave-instance", "")):
                raise HTTPException(403)

        @app.get("/desktop/ping")
        def ping(request: Request):
            authenticate(request)
            return {"app": "Mindweave"}

        @app.post("/desktop/quit")
        def quit_app(request: Request):
            authenticate(request)
            if window:
                threading.Timer(.25, window.destroy).start()
            server.should_exit = True
            return {"app": "Mindweave"}

        thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        thread.start()
        try:
            for _ in range(500):
                if server.started or not thread.is_alive():
                    break
                time.sleep(.02)
            if not server.started:
                raise RuntimeError("The local Mindweave service did not start.")
            instance_temp = INSTANCE.with_suffix(".tmp")
            instance_temp.write_text(json.dumps({"url": url, "token": token}), encoding="utf8")
            instance_temp.replace(INSTANCE)
            if headless:
                thread.join()
            else:
                import webview
                window = webview.create_window("Mindweave", url + "/?studio=0.4.2", width=1340, height=900, min_size=(740, 540),
                                                js_api=ExternalLinks(os.environ["ORBIT_RUNTIME_URL"]))
                webview.start(gui="edgechromium", private_mode=False, storage_path=str(DATA / "WebView"))
        finally:
            server.should_exit = True
            thread.join(timeout=7)
            library_runtime.stop_child()
            INSTANCE.unlink(missing_ok=True)
    # Retain both handles for the entire lifetime of the workspace.
    _ = mutex, managed_children


if __name__ == "__main__":
    try:
        run()
    except Exception:
        import traceback
        traceback.print_exc()
        text = f"Mindweave could not start. Make sure the Microsoft Edge WebView2 Runtime is installed. Details: {DATA / 'studio.log'}."
        ctypes.windll.user32.MessageBoxW(None, text, "Mindweave", 16)
