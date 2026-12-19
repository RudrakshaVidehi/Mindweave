"""Private loopback workspace for the macOS app and Linux desktop launcher."""
import asyncio
import base64
import fcntl
import json
import os
from pathlib import Path
import secrets
import signal
import site
import socket
import subprocess
import sys
import urllib.request

ROOT=Path(__file__).resolve().parent
data=(Path.home()/"Library/Application Support/Mindweave" if sys.platform=="darwin" else Path(os.getenv("XDG_DATA_HOME",Path.home()/".local/share"))/"Mindweave")
os.umask(0o077);data.mkdir(parents=True,exist_ok=True)
sys.stdout=sys.stderr=(data/"studio.log").open("a",buffering=1)
sys.dont_write_bytecode=True
site.addsitedir(str(ROOT/"packages"))
sys.path.insert(0,str(ROOT/"backend"))
lock=(data/"workspace.lock").open("a")
def open_page(url):
    if "--no-browser" not in sys.argv:
        subprocess.Popen(["open" if sys.platform=="darwin" else "xdg-open",url],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
except BlockingIOError:
    import time
    for attempt in range(25):
        try:
            open_page((data/"address").read_text());break
        except OSError:time.sleep(.1)
    sys.exit(0)
keyfile=data/"vault.key"
if not keyfile.exists():keyfile.write_bytes(base64.urlsafe_b64encode(secrets.token_bytes(32)))
os.environ.update(AGENT_STUDIO_DB=str(data/"workspace.sqlite3"),ORBIT_VAULT_KEY=keyfile.read_text(),MINDWEAVE_ENGINE_ROOT=str(ROOT/"engine"),MINDWEAVE_DATA=str(data))
def bind():
    sock=socket.socket();sock.bind(("127.0.0.1",0));return sock
with bind() as temp:os.environ["ORBIT_RUNTIME_URL"]=f"http://127.0.0.1:{temp.getsockname()[1]}"
import uvicorn
from main import app
import library_runtime
async def serve():
    with bind() as sock:
        url=f"http://127.0.0.1:{sock.getsockname()[1]}"
        server=uvicorn.Server(uvicorn.Config(app,log_level="warning"))
        task=asyncio.create_task(server.serve(sockets=[sock]))
        while not server.started and not task.done():await asyncio.sleep(.04)
        if server.started:(data/"address").write_text(url);open_page(url)
        await task
try:asyncio.run(serve())
finally:
    (data/"address").unlink(missing_ok=True)
    library_runtime.stop_child()
