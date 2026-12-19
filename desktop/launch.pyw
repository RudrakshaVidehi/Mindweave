"""Run the installed Mindweave workspace on loopback, once per Windows user."""
import asyncio
import ctypes
import json
import os
from pathlib import Path
import secrets
import site
import socket
import sys
import time
import urllib.request
import webbrowser

def open_workspace(url):
    os.startfile(url)

ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ["LOCALAPPDATA"]) / "Mindweave"
DATA.mkdir(parents=True, exist_ok=True)
sys.stdout = sys.stderr = (DATA / "studio.log").open("a", encoding="utf8", buffering=1)
site.addsitedir(str(ROOT / "packages"))
sys.path.insert(0, str(ROOT / "backend"))
INSTANCE = DATA / "instance.json"


def existing(stop=False):
    for _ in range(25):
        try:
            entry = json.loads(INSTANCE.read_text())
            url = entry["url"]
            if not url.startswith("http://127.0.0.1:"):
                return False
            req = urllib.request.Request(url + ("/desktop/quit" if stop else "/desktop/ping"), data=b"{}" if stop else None,
                headers={"Content-Type":"application/json","X-Mindweave-Instance":entry["token"]})
            with urllib.request.urlopen(req, timeout=1) as response:
                if json.load(response) != {"app":"Mindweave"}:
                    return False
            if not stop:
                open_workspace(url)
            return True
        except (OSError, ValueError, KeyError):
            time.sleep(.15)
    return False


def run():
    if "--quit" in sys.argv:
        existing(True)
        return
    import win32api
    import win32event
    mutex = win32event.CreateMutex(None, False, "Local\\Mindweave-Studio-Desktop")
    if win32api.GetLastError() == 183:
        existing()
        return
    import uvicorn
    import win32job
    from fastapi import HTTPException, Request
    # Close this handle at process exit to stop the companion and its descendants.
    group = win32job.CreateJobObject(None, f"Local\\Mindweave-children-{os.getpid()}")
    limits = win32job.QueryInformationJobObject(group, win32job.JobObjectExtendedLimitInformation)
    limits["BasicLimitInformation"]["LimitFlags"] |= win32job.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
    win32job.SetInformationJobObject(group, win32job.JobObjectExtendedLimitInformation, limits)
    win32job.AssignProcessToJobObject(group, win32api.GetCurrentProcess())

    os.environ["MINDWEAVE_ENGINE_ROOT"] = str(ROOT / "engine")
    for port in range(15790,15850):
        with socket.socket() as check:
            try:
                check.bind(("127.0.0.1",port))
                break
            except OSError:
                continue
    os.environ["ORBIT_RUNTIME_URL"] = f"http://127.0.0.1:{port}"
    from main import app
    with socket.socket() as sock:
        try:
            sock.bind(("127.0.0.1",8000))
        except OSError:
            sock.bind(("127.0.0.1",0))
        url = f"http://127.0.0.1:{sock.getsockname()[1]}"
        token = secrets.token_hex(32)
        server=uvicorn.Server(uvicorn.Config(app, log_level="warning"))
        def authenticate(request):
            if not secrets.compare_digest(token, request.headers.get("x-mindweave-instance","")):
                raise HTTPException(403)
        @app.get("/desktop/ping")
        def ping(request: Request):
            authenticate(request)
            return {"app":"Mindweave"}
        @app.post("/desktop/quit")
        def quit_app(request: Request):
            authenticate(request)
            server.should_exit=True
            return {"app":"Mindweave"}

        async def serve():
            task=asyncio.create_task(server.serve(sockets=[sock]))
            while not server.started and not task.done():
                await asyncio.sleep(.05)
            if server.started:
                INSTANCE.write_text(json.dumps({"url":url,"token":token}))
                if "--no-browser" not in sys.argv:
                    open_workspace(url)
            await task
        try:
            asyncio.run(serve())
        finally:
            INSTANCE.unlink(missing_ok=True)


if __name__ == "__main__":
    try:
        run()
    except Exception:
        import traceback
        traceback.print_exc()
        ctypes.windll.user32.MessageBoxW(None,f"Mindweave could not start. See {DATA / 'studio.log'}.","Mindweave",16)
