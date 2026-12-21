"""Scoped connector operations for a local Windows workspace."""

import email
import imaplib
import re
import ssl

import certifi
from email.policy import default

import httpx
from fastapi import HTTPException


def inbox(account, password, verify=False):
    try:
        with imaplib.IMAP4_SSL("imap.gmail.com", timeout=20, ssl_context=ssl.create_default_context(cafile=certifi.where())) as mail:
            mail.login(account, password)
            status, _ = mail.select("INBOX", readonly=True)
            if status != "OK":
                raise ValueError()
            if verify:
                return []
            status, ids = mail.search(None, "ALL")
            if status != "OK":
                raise ValueError()
            items = []
            for msg_id in ids[0].split()[-5:]:
                status, parts = mail.fetch(msg_id, "(BODY.PEEK[]<0.65536>)")
                if status != "OK":
                    raise ValueError()
                msg = email.message_from_bytes(parts[0][1], policy=default)
                body = msg.get_body(preferencelist=("plain", "html"))
                items.append(
                    {
                        "from": str(msg["From"]),
                        "subject": str(msg["Subject"]),
                        "body": str(body.get_content())[:3500] if body else "",
                    }
                )
            return items
    except imaplib.IMAP4.error:
        raise HTTPException(400, "Gmail refused IMAP access. Sign in with Google in Connectors or use a valid Google app password.") from None
    except (OSError, ValueError):
        raise HTTPException(
            400,
            "Gmail could not read the inbox. Check the address, app password and IMAP access.",
        )


async def whatsapp(config, text=None):
    phone = config["phone"]
    if not re.fullmatch(r"[0-9]{5,25}", phone) or not re.fullmatch(
        r"[0-9]{7,15}", config["recipient"]
    ):
        raise HTTPException(
            400, "Enter a numeric phone ID and a recipient with country code."
        )
    base = f"https://graph.facebook.com/v23.0/{phone}"
    async with httpx.AsyncClient(
        timeout=30, headers={"Authorization": "Bearer " + config["token"]}
    ) as client:
        if text is None:
            res = await client.get(base, params={"fields": "display_phone_number"})
        else:
            res = await client.post(
                base + "/messages",
                json={
                    "messaging_product": "whatsapp",
                    "to": config["recipient"],
                    "type": "text",
                    "text": {"body": text[:4096]},
                },
            )
    if not res.is_success:
        raise HTTPException(
            400,
            f"WhatsApp returned HTTP {res.status_code}. Check account permissions and the messaging window.",
        )
