"""Bring up the bundled integration workspace on demand."""
import asyncio
import os
import secrets
import subprocess
import sys
import signal
from pathlib import Path

import httpx
from fastapi import APIRouter, HTTPException

from hosting import RUNTIME

router = APIRouter()
state = {"status": "idle", "message": ""}
job = None
child = None


def stop_child():
    if child and child.poll() is None:
        if os.name == "nt":
            child.terminate()
        else:
            try:
                os.killpg(child.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass


async def healthy():
    try:
        async with httpx.AsyncClient(timeout=2, trust_env=False) as client:
            r = await client.get(RUNTIME + "/health/ready")
        return r.is_success and r.json().get("ready") is True
    except (httpx.HTTPError, ValueError):
        return False


async def prepare():
    global child
    root = Path(os.environ["MINDWEAVE_ENGINE_ROOT"])
    data = Path(os.getenv("MINDWEAVE_DATA",Path(os.getenv("LOCALAPPDATA",Path.home())) / "Mindweave")) / "integrations"
    data.mkdir(parents=True, exist_ok=True)
    app = root / "app-root"
    runtime = root / "runtime"
    venv = data / "venv"
    envfile = data / "settings.env"
    if not envfile.exists():
        with envfile.open("x", encoding="utf8") as stream:
            for name in ("SECRET_KEY","JWT_SECRET_KEY","API_KEY_ENCRYPTION_KEY"):
                stream.write(f"{name}={secrets.token_hex(32)}\n")
    port = RUNTIME.rsplit(":", 1)[1]
    env = {k:v for k,v in os.environ.items() if k not in ("PYTHONPATH","PYTHONHOME","VIRTUAL_ENV")}
    env.update(OPENCOMPANY_APP_ROOT=str(app), OPENCOMPANY_CLIENT_DIST=str(app / "client/dist"),
               DATA_DIR=str(data), OPENCOMPANY_ENV_FILE=str(envfile),
               PYTHONUTF8="1", UV_PROJECT_ENVIRONMENT=str(venv),
               PORT=port, PYTHON_BACKEND_PORT=port, SERVE_STATIC_CLIENT="1",
               TEMPORAL_SERVER_ADDRESS="127.0.0.1:15871", TEMPORAL_FRONTEND_GRPC_PORT="15871",
               TEMPORAL_HTTP_PORT="15874", TEMPORAL_UI_PORT="15870", TEMPORAL_METRICS_PORT="15875",
               PATH=os.pathsep.join([str(runtime/"bun"),str(runtime/"uv"),env["PATH"]]))
    uv = runtime / ("uv/uv.exe" if os.name=="nt" else "uv/uv")
    try:
        with (data / "engine.log").open("a", encoding="utf8") as log:
            state.update(status="starting", message="Preparing integration tools. First launch downloads their dependencies.")
            opts = dict(cwd=app/"server",env=env,stdout=log,stderr=subprocess.STDOUT,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
            setup = await asyncio.to_thread(subprocess.run,[str(uv),"sync","--frozen","--no-dev","--extra","docs","--python",str(runtime/("python/python.exe" if os.name=="nt" else "python/bin/python3"))],**opts)
            if setup.returncode:
                raise RuntimeError("Dependency setup failed. Check your internet connection.")
            child = subprocess.Popen([str(venv/("Scripts/python.exe" if os.name=="nt" else "bin/python")),"-m","uvicorn","main:app","--host","127.0.0.1","--port",port],start_new_session=os.name!="nt",**opts)
            state.update(message="Starting the connector and plugin workspace…")
            for _ in range(240):
                if child.poll() is not None:
                    raise RuntimeError("The integration engine stopped during startup.")
                if await healthy():
                    state.update(status="ready", message="")
                    return
                await asyncio.sleep(1)
            raise RuntimeError("The integration engine did not become ready.")
    except Exception as exc:
        stop_child()
        state.update(status="failed", message=f"{exc} See {data / 'engine.log'}.")


@router.post("/integrations/start")
async def start_runtime():
    global job
    if await healthy():
        return {"status":"ready","url":RUNTIME}
    if not os.environ.get("MINDWEAVE_ENGINE_ROOT"):
        raise HTTPException(503, "Start the integration service or open the installed Mindweave app.")
    if job is None or job.done():
        job = asyncio.create_task(prepare())
    return {"status":"starting","url":RUNTIME}


@router.get("/integrations/status")
async def runtime_status():
    return dict(state, url=RUNTIME)
