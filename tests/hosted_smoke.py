"""Run directly. Tests signup, isolation, profile persistence and logout over simulated HTTPS."""
import asyncio, hashlib, hmac, json, os, sys, tempfile
from urllib.parse import parse_qs, urlsplit
from unittest.mock import AsyncMock, patch
from pathlib import Path
from secrets import token_urlsafe
import httpx

async def test():
    with tempfile.TemporaryDirectory() as d:
        os.environ.update(MINDWEAVE_HOST="studio.test",MINDWEAVE_DATA=d,AGENT_STUDIO_DB=d+"/startup.db",ORBIT_VAULT_KEY=token_urlsafe(32))
        sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"backend"))
        from main import app
        import app_connections
        async with app.router.lifespan_context(app):
            transport=httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(base_url="https://studio.test",transport=transport) as client:
                assert (await client.get("/workspace")).status_code==401
                for name in ["first","second"]:
                    resp=await client.post("/auth/register",json={"email":name+"@example.com","password":"a-long-test-password"})
                    assert resp.is_success,resp.text
                    assert (await client.get("/profile")).json()["name"]=="My profile"
                    assert (await client.post("/profile",json={"name":name})).is_success
                    assert (await client.post("/logout",json={})).is_success
                assert (await client.post("/auth/login",json={"email":"first@example.com","password":"a-long-test-password"})).is_success
                assert (await client.get("/profile")).json()["name"]=="first"
                fake = AsyncMock(side_effect=[
                    {"refresh_token":"test-refresh","access_token":"test-access"},
                    {"emailAddress":"first@example.com"},
                    {"display_phone_number":"15555550100"},
                ])
                with patch.object(app_connections,"service",fake):
                    redirect="https://studio.test/apps/gmail/callback"
                    creds={"web":{"client_id":"test.apps.googleusercontent.com","client_secret":"test",
                                  "redirect_uris":[redirect]}}
                    r=await client.post("/apps/gmail/authorize",json={"credentials":json.dumps(creds)})
                    assert r.is_success, r.text
                    auth=parse_qs(urlsplit(r.json()["url"]).query)
                    assert auth["code_challenge_method"]==["S256"]
                    callback=await client.get("/apps/gmail/callback",params={"code":"test","state":auth["state"][0]})
                    assert callback.is_success,callback.text
                    assert (await client.get("/apps")).json()["gmail"]["account"]=="first@example.com"
                    assert (await client.get("/apps/gmail/callback",params={"code":"test","state":auth["state"][0]})).status_code==400
                    r=await client.post("/apps/whatsapp",json={"phone":"234567","token":"test-token","app_secret":"test-secret"})
                    assert r.is_success,r.text
                    token=r.json()["verify_token"]
                    public_url=(await client.get("/apps")).json()["whatsapp"]["webhook"]
                    r=await client.get(public_url,params={"hub.mode":"subscribe","hub.verify_token":token,"hub.challenge":"31415"})
                    assert r.text=="31415", r.text
                    body=json.dumps({"entry":[{"changes":[{"value":{"metadata":{"phone_number_id":"234567"},"messages":[
                        {"id":"first","type":"text","from":"15555550101","text":{"body":"Order 12"}}]}}]}]}).encode()
                    r=await client.post(public_url,content=body,headers={"Content-Type":"application/json"})
                    assert r.status_code==403
                    signature=hmac.new(b"test-secret",body,hashlib.sha256).hexdigest()
                    for _ in range(2):
                        r=await client.post(public_url,content=body,headers={"Content-Type":"application/json",
                            "X-Hub-Signature-256":"sha256="+signature})
                        assert r.is_success,r.text
                    assert await client.post("/logout",json={})
                    await client.post("/auth/login",json={"email":"second@example.com","password":"a-long-test-password"})
                    apps=(await client.get("/apps")).json()
                    assert not apps["gmail"] and not apps["whatsapp"],apps
        print("Hosted isolation, Google OAuth callback and signed WhatsApp intake passed.")
if __name__=="__main__":asyncio.run(test())
