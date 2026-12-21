"""Connection setup and scoped Gmail and WhatsApp data for workflow steps."""
import base64
import hashlib
import hmac
import json
import re
import secrets
import time
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import HTMLResponse, PlainTextResponse
from pydantic import BaseModel, Field, SecretStr

from accounts import ROOT, tenant
from hosting import MULTI
from connectors import inbox

GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly"
GOOGLE_TOKEN = "https://oauth2.googleapis.com/token"
GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me"
META_API = "https://graph.facebook.com/v23.0"
GMAIL = "app-gmail"
WHATSAPP = "app-whatsapp"
OAUTH_TTL = 600
pending = {}


class GmailSetup(BaseModel):
    credentials: SecretStr = Field(max_length=16000)


class WhatsAppSetup(BaseModel):
    phone: str = Field(pattern=r"^[0-9]{5,25}$")
    token: SecretStr = Field(min_length=1, max_length=4000)
    app_secret: SecretStr = Field(default=SecretStr(""), max_length=512)


async def service(method, url, label, **params):
    try:
        async with httpx.AsyncClient(timeout=25, follow_redirects=False) as client:
            response = await client.request(method, url, **params)
        if not response.is_success:
            advice = {
                401: "Reconnect the account or replace the access token.",
                403: "Check app permissions and whether the provider API is enabled.",
                429: "Try again after the provider's rate limit resets.",
            }.get(response.status_code, "Check the connection settings and account permissions.")
            raise HTTPException(502, f"{label} returned HTTP {response.status_code}. {advice}")
        return response.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(502, f"Could not reach {label}. Check the network and try again.") from None


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def parse_google_credentials(raw, redirect):
    try:
        config = json.loads(raw)
        client = config["web" if MULTI else "installed"]
        if MULTI and redirect not in client["redirect_uris"]:
            raise HTTPException(422, f"Add {redirect} as an authorized redirect URI in Google Cloud.")
        client_id = client["client_id"]
        if not re.fullmatch(r"[a-zA-Z0-9._-]+\.apps\.googleusercontent\.com", client_id):
            raise ValueError
        return client_id, client["client_secret"]
    except (AttributeError, ValueError, TypeError, KeyError):
        kind = "Web application" if MULTI else "Desktop app"
        raise HTTPException(422, f"Paste the Google OAuth {kind} client JSON from Google Cloud.") from None


async def gmail_records(lookup, secret):
    if secret.get("gmail_oauth"):
        conn = lookup("app", GMAIL, True)["secret"]
        auth = await service("POST", GOOGLE_TOKEN, "Google OAuth", data={
            "client_id": conn["client_id"], "client_secret": conn["client_secret"],
            "refresh_token": conn["refresh_token"], "grant_type": "refresh_token",
        })
        headers = auth_headers(auth["access_token"])
        batch = await service("GET", GMAIL_API + "/messages", "Gmail", headers=headers,
                              params={"labelIds": "INBOX", "maxResults": 5})
        result = []
        for info in batch.get("messages", [])[:5]:
            message = await service("GET", GMAIL_API + "/messages/" + info["id"], "Gmail",
                                    headers=headers, params={"format": "full"})
            payload = message.get("payload", {})
            fields = {h["name"].casefold(): h["value"] for h in payload.get("headers", [])}
            body = plain_text(payload) or message.get("snippet", "")
            result.append({"from": fields.get("from", ""), "subject": fields.get("subject", ""), "body": body[:3500]})
        return result
    if "gmail" not in secret:
        raise HTTPException(400, "Connect Gmail and enable it for this agent.")
    import asyncio
    return await asyncio.to_thread(inbox, *secret["gmail"])


def plain_text(payload):
    if payload.get("mimeType") == "text/plain":
        raw = payload.get("body", {}).get("data", "")
        return base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4)).decode("utf-8", errors="replace")
    return "\n".join(filter(None, (plain_text(part) for part in payload.get("parts", []))))


def received_whatsapp(lookup, records, secret):
    if not secret.get("whatsapp_inbox"):
        raise HTTPException(400, "Enable the WhatsApp Business inbox on this agent.")
    config = lookup("app", WHATSAPP)
    return [{"sender": m["sender"], "body": m["body"]} for m in records("whatsapp_message")
            if m["hook"] == config["hook"]][:20]



def whatsapp_destination(lookup, secret):
    if "whatsapp" in secret:
        return secret["whatsapp"]
    conn = lookup("app", WHATSAPP, True)
    return {"phone": conn["phone"], "token": conn["secret"]["token"], "recipient": secret["whatsapp_recipient"]}

def create_router(lookup, store, records, remove):
    router = APIRouter()

    @router.get("/apps")
    def apps(request: Request):
        result = {c["id"]: c for c in records("app")}
        whatsapp = result.get(WHATSAPP)
        if whatsapp and MULTI and whatsapp.get("hook"):
            whatsapp["webhook"] = str(request.base_url).rstrip("/") + "/webhooks/whatsapp/" + tenant.get() + "/" + whatsapp["hook"]
        return {"gmail": result.get(GMAIL), "whatsapp": whatsapp, "hosted": MULTI}

    @router.post("/apps/gmail/authorize")
    def authorize(req: GmailSetup, request: Request):
        redirect = str(request.base_url).rstrip("/") + "/apps/gmail/callback"
        client_id, client_secret = parse_google_credentials(req.credentials.get_secret_value(), redirect)
        now = time.monotonic()
        for key, value in list(pending.items()):
            if value["expires"] <= now or value["owner"] == tenant.get():
                pending.pop(key, None)
        if len(pending) >= 1000:
            raise HTTPException(429, "Too many sign-in attempts. Try again in a few minutes.")
        state = secrets.token_urlsafe(32)
        verifier = secrets.token_urlsafe(48)
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
        pending[state] = {"owner": tenant.get(), "expires": now + OAUTH_TTL, "redirect": redirect,
                          "client_id": client_id, "client_secret": client_secret, "verifier": verifier}
        query = urlencode({"client_id": client_id, "redirect_uri": redirect, "response_type": "code",
                           "scope": GMAIL_SCOPE, "access_type": "offline", "prompt": "consent", "state": state,
                           "code_challenge": challenge, "code_challenge_method": "S256"})
        return {"url": "https://accounts.google.com/o/oauth2/v2/auth?" + query}

    @router.get("/apps/gmail/callback")
    async def gmail_callback(state: str = "", code: str = "", error: str = ""):
        attempt = pending.pop(state, None)
        headers = {"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"}
        if not attempt or attempt["expires"] <= time.monotonic() or error or not code:
            return HTMLResponse("Gmail sign-in was cancelled or expired. Start again from Mindweave.", 400, headers)
        token = tenant.set(attempt["owner"])
        try:
            response = await service("POST", GOOGLE_TOKEN, "Google OAuth", data={
                "client_id": attempt["client_id"], "client_secret": attempt["client_secret"],
                "redirect_uri": attempt["redirect"], "code_verifier": attempt["verifier"], "code": code,
                "grant_type": "authorization_code",
            })
            refresh = response.get("refresh_token")
            if not refresh:
                raise HTTPException(400, "Google did not grant offline access. Reconnect and accept the requested access.")
            profile = await service("GET", GMAIL_API + "/profile", "Gmail", headers=auth_headers(response["access_token"]))
            store("app", {"id": GMAIL, "account": profile["emailAddress"]}, {
                "refresh_token": refresh, "client_id": attempt["client_id"], "client_secret": attempt["client_secret"],
            })
        except HTTPException as exc:
            return PlainTextResponse(str(exc.detail), exc.status_code, headers)
        finally:
            tenant.reset(token)
        return HTMLResponse("Gmail connected. Return to Mindweave and refresh the connection status.", headers=headers)

    @router.post("/apps/whatsapp")
    async def connect_whatsapp(req: WhatsAppSetup):
        token = req.token.get_secret_value()
        details = await service("GET", META_API + "/" + req.phone, "WhatsApp Business",
                                headers=auth_headers(token), params={"fields": "display_phone_number"})
        secret = req.app_secret.get_secret_value()
        # A new phone or signing secret gets a new callback identity.
        hook = secrets.token_hex(20) if secret else ""
        verify = secrets.token_urlsafe(24) if hook else ""
        conn = store("app", {"id": WHATSAPP, "phone": req.phone, "account": details["display_phone_number"],
                             "hook": hook, "can_receive": bool(MULTI and hook)},
                     {"token": token, "app_secret": secret, "verify": verify})
        return {"account": conn["account"], "verify_token": verify}

    @router.post("/apps/{app_id}/disconnect")
    def disconnect(app_id: str):
        if app_id not in {GMAIL, WHATSAPP}:
            raise HTTPException(404)
        remove("app", app_id)
        return {"disconnected": True}

    async def webhook(owner: str, hook: str, request: Request):
        if not MULTI or not re.fullmatch(r"[a-f0-9]{32}", owner) or not (ROOT / "users" / owner / "workspace.sqlite3").is_file():
            raise HTTPException(404)
        scope = tenant.set(owner)
        try:
            config = lookup("app", WHATSAPP, True)
            if not hook or not hmac.compare_digest(config["hook"], hook):
                raise HTTPException(404)
            secret = config["secret"]
            if request.method == "GET":
                params = request.query_params
                if params.get("hub.mode") == "subscribe" and hmac.compare_digest(secret["verify"].encode(), params.get("hub.verify_token", "").encode()):
                    return PlainTextResponse(params.get("hub.challenge", ""))
                raise HTTPException(403)
            chunks = bytearray()
            async for chunk in request.stream():
                chunks.extend(chunk)
                if len(chunks) > 1024 * 1024:
                    raise HTTPException(413)
            expected = "sha256=" + hmac.new(secret["app_secret"].encode(), chunks, hashlib.sha256).hexdigest()
            if not hmac.compare_digest(expected.encode(), request.headers.get("x-hub-signature-256", "").encode()):
                raise HTTPException(403)
            try:
                payload = json.loads(chunks)
            except ValueError:
                raise HTTPException(400, "Invalid webhook payload.") from None
            for entry in payload.get("entry", []):
                for change in entry.get("changes", []):
                    value = change.get("value", {})
                    if value.get("metadata", {}).get("phone_number_id") != config["phone"]:
                        continue
                    for message in value.get("messages", []):
                        mid = message.get("id")
                        if not mid or message.get("type") != "text":
                            continue
                        key = hashlib.sha256((hook + mid).encode()).hexdigest()
                        store("whatsapp_message", {"id": "wa-" + key, "hook": hook,
                              "sender": message.get("from", "")[:40], "body": message.get("text", {}).get("body", "")[:4000]})
            return {"received": True}
        finally:
            tenant.reset(scope)

    router.add_api_route("/webhooks/whatsapp/{owner}/{hook}", webhook, methods=["GET", "POST"], include_in_schema=False)
    return router
