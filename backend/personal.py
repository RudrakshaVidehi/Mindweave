"""Read one explicitly selected chat through the bundled desktop companion."""
import asyncio
import json
import os
import re
import uuid
from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, SecretStr
from websockets.asyncio.client import connect
from websockets.exceptions import WebSocketException

import library_runtime
from hosting import MULTI, RUNTIME

AVAILABLE = bool(not MULTI and os.getenv("MINDWEAVE_ENGINE_ROOT") and urlsplit(RUNTIME).hostname == "127.0.0.1")


class Pairing(BaseModel):
    action: str = "status"
    email: str = ""
    password: SecretStr = SecretStr("")


async def ready():
    if not AVAILABLE:
        raise HTTPException(409, "Open the installed desktop app to pair a phone.")
    status = await library_runtime.start_runtime()
    for _ in range(600):
        if status["status"] == "ready":
            return
        if status["status"] == "failed":
            raise HTTPException(503, status["message"])
        await asyncio.sleep(1)
        status = await library_runtime.runtime_status()
    raise HTTPException(503, "The companion is still starting. Try again in a minute.")


async def command(cookie, action, **values):
    request_id = uuid.uuid4().hex
    try:
        async with asyncio.timeout(1200 if action == "start" else 50), connect(
            RUNTIME.replace("http://", "ws://") + "/ws/status", origin=RUNTIME,
            additional_headers={"Cookie": cookie} if cookie else {}, proxy=None, max_size=4 * 1024**2
        ) as ws:
            await ws.send(json.dumps({"type": "whatsapp_" + action, "request_id": request_id, **values}))
            async for raw in ws:
                response = json.loads(raw)
                if response.get("request_id") == request_id:
                    return response
    except (OSError, WebSocketException, ValueError, TimeoutError):
        pass
    raise HTTPException(502, "The desktop companion did not respond. Check the session and reconnect.")


def paired(state):
    # The bridge opens its transport before the phone approves the session.
    return bool(state.get("connected") and (state.get("data") or {}).get("has_session"))


async def pair(request, cookie):
    await ready()
    try:
        async with httpx.AsyncClient(base_url=RUNTIME, trust_env=False, timeout=25) as client:
            if request.action in {"login", "register"}:
                payload = {"email": request.email, "password": request.password.get_secret_value()}
                if request.action == "register":
                    payload["display_name"] = "Mindweave"
                response = await client.post("/api/auth/" + request.action, json=payload)
                if not response.is_success:
                    raise HTTPException(400, "Companion sign-in failed. Check your email and password or use an existing account.")
                cookie = "; ".join(f"{k}={v}" for k, v in response.cookies.items())
            auth = await client.get("/api/auth/status", headers={"Cookie": cookie})
            auth.raise_for_status()
            info = auth.json()
            if info["auth_enabled"] and not info["authenticated"]:
                return {"login": True, "register": info["can_register"]}, ""
    except (httpx.HTTPError, ValueError, KeyError):
        raise HTTPException(502, "Cannot check your local integration account.") from None
    state = await command(cookie, "status")
    if paired(state):
        return {"connected": True}, cookie
    if request.action != "poll":
        flags = state.get("data") or {}
        action = "restart" if flags.get("running") and not flags.get("has_session") else "start"
        started = await command(cookie, action)
        if not started.get("success"):
            raise HTTPException(503, "WhatsApp could not start. Check the companion engine log and internet connection.")
    elif not (state.get("data") or {}).get("pairing") and not state.get("connected"):
        raise HTTPException(409, "WhatsApp ended the pairing attempt. Retry Link device. If this persists, use WhatsApp Business or check the companion connection.")
    qr = await command(cookie, "qr")
    return {"connected": bool(qr.get("connected")), "qr": qr.get("qr")}, cookie


async def history(phone, cookie):
    if not re.fullmatch(r"\d{7,15}", phone):
        raise HTTPException(422, "Enter the chat contact's phone number with country code.")
    await ready()
    state = await command(cookie, "status")
    if not paired(state) and not (state.get("data") or {}).get("pairing"):
        await command(cookie, "start")
        for _ in range(10):
            await asyncio.sleep(1)
            state = await command(cookie, "status")
            if paired(state):
                break
    if not paired(state):
        raise HTTPException(409, "Reconnect WhatsApp Personal and verify the selected chat.")
    data = await command(cookie, "chat_history", phone=phone, limit=10, text_only=True)
    if not data.get("success"):
        raise HTTPException(502, "Cannot read this chat. Check the number and linked device.")
    return [{"text": str(m.get("text") or m.get("body") or m.get("content") or "")[:1600],
             "from_me": m.get("from_me"), "timestamp": m.get("timestamp")} for m in data.get("messages") or []]
