import base64
import os
import secrets
from urllib.parse import urlsplit

from fastapi.responses import JSONResponse

HOST = os.getenv("MINDWEAVE_HOST", os.getenv("ORBIT_HOST","")).strip()
MULTI = bool(os.getenv("MINDWEAVE_HOST"))
ACCOUNT = os.getenv("ORBIT_OWNER", "owner")
PASSWORD = os.getenv("ORBIT_PASSWORD", "")
if HOST and ((not MULTI and len(PASSWORD) < 16) or HOST == "*"):
    raise RuntimeError("Set a specific ORBIT_HOST and a strong ORBIT_PASSWORD (16+ characters).")
RUNTIME = os.getenv("ORBIT_RUNTIME_URL", "http://127.0.0.1:5679").rstrip("/")
if urlsplit(RUNTIME).scheme not in {"http", "https"}:
    raise RuntimeError("Invalid ORBIT_RUNTIME_URL")

def access(request):
    if not HOST:
        if request.client and request.client.host not in {"127.0.0.1", "::1", "testclient"}:
            return JSONResponse({"detail":"Use the hosted configuration for remote access."},403)
        return None
    if MULTI: return None
    expected = "Basic " + base64.b64encode(f"{ACCOUNT}:{PASSWORD}".encode()).decode()
    if not secrets.compare_digest(request.headers.get("authorization","").encode(), expected.encode()):
        return JSONResponse({"detail":"Workspace sign-in required."},401,headers={"WWW-Authenticate":'Basic realm="Orbit workspace", charset="UTF-8"'})
