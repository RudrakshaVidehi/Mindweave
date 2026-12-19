"""Hosted sessions select isolated workspace databases. Desktop requests stay local."""
import contextvars
import hashlib
import hmac
import os
import secrets
import sqlite3
import time
from contextlib import closing
from pathlib import Path
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from pydantic import BaseModel, Field

router=APIRouter()
tenant=contextvars.ContextVar("tenant",default=None)
ROOT=Path(os.getenv("MINDWEAVE_DATA",Path.home()/".local/share/Mindweave"))
def db():
    ROOT.mkdir(parents=True,exist_ok=True)
    con=sqlite3.connect(ROOT/"accounts.sqlite3",timeout=15)
    con.executescript("""CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE,salt BLOB,hash BLOB);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT,expires REAL);
    CREATE TABLE IF NOT EXISTS attempts(ip TEXT PRIMARY KEY,started REAL,count INTEGER);""")
    return con
def hash_token(value):return hashlib.sha256(value.encode()).hexdigest()
def identity(request):
    token=request.cookies.get("mw_session","")
    if not token:return None
    with closing(db()) as con:
        row=con.execute("SELECT uid FROM sessions WHERE token=? AND expires>?",(hash_token(token),time.time())).fetchone()
        return row[0] if row else None

class Login(BaseModel):
    email:str=Field(min_length=3,max_length=254,pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password:str=Field(min_length=12,max_length=256)

@router.get("/login",response_class=HTMLResponse)
def login_page():
    return (Path(__file__).resolve().parents[1]/"frontend/login.html").read_text(encoding="utf8")

@router.post("/auth/{mode}")
def authenticate(mode:str,data:Login,request:Request):
    if mode not in ("login","register"):raise HTTPException(404)
    mail=data.email.strip().casefold();now=time.time();ip=request.client.host
    with closing(db()) as con,con:
        # Commit attempt accounting even if authentication fails.
        con.execute("""INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET
        count=CASE WHEN started<? THEN 1 ELSE count+1 END,
        started=CASE WHEN started<? THEN excluded.started ELSE started END""",(ip,now,now-300,now-300))
        con.commit()
        if con.execute("SELECT count FROM attempts WHERE ip=?",(ip,)).fetchone()[0]>30:raise HTTPException(429,"Try again in five minutes.")
        row=con.execute("SELECT id,salt,hash FROM users WHERE email=?",(mail,)).fetchone()
        salt=row[1] if row else secrets.token_bytes(16)
        digest=hashlib.scrypt(data.password.encode(),salt=salt,n=2**15,r=8,p=1,maxmem=64*1024**2)
        if mode=="register":
            uid=secrets.token_hex(16)
            try:con.execute("INSERT INTO users VALUES(?,?,?,?)",(uid,mail,salt,digest))
            except sqlite3.IntegrityError:raise HTTPException(409,"Account already exists. Sign in.")
        elif row and hmac.compare_digest(row[2],digest):uid=row[0]
        else:raise HTTPException(401,"Email or password is incorrect.")
        token=secrets.token_urlsafe(40)
        con.execute("DELETE FROM sessions WHERE expires<=?",(now,))
        con.execute("INSERT INTO sessions VALUES(?,?,?)",(hash_token(token),uid,now+86400*7))
    res=JSONResponse({"ok":True});res.set_cookie("mw_session",token,secure=True,httponly=True,samesite="strict",max_age=86400*7)
    return res

@router.post("/logout")
def logout(request:Request):
    with closing(db()) as con,con:
        con.execute("DELETE FROM sessions WHERE token=?",(hash_token(request.cookies.get("mw_session","")),))
    res=JSONResponse({"ok":True});res.delete_cookie("mw_session");return res
