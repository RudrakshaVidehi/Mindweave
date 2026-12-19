"""Run directly. Tests signup, isolation, profile persistence and logout over simulated HTTPS."""
import asyncio,os,sys,tempfile
from pathlib import Path
from secrets import token_urlsafe
import httpx

async def test():
    with tempfile.TemporaryDirectory() as d:
        os.environ.update(MINDWEAVE_HOST="studio.test",MINDWEAVE_DATA=d,AGENT_STUDIO_DB=d+"/startup.db",ORBIT_VAULT_KEY=token_urlsafe(32))
        sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"backend"))
        from main import app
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
        print("Hosted account isolation and session lifecycle passed.")
if __name__=="__main__":asyncio.run(test())
