"""Read-only data sources available directly in Studio."""
import re
import personal

from fastapi import HTTPException

FEEDS = {"personal": "WhatsApp Personal", "github": "GitHub", "discord": "Discord", "telegram": "Telegram"}


async def fetch(service, provider, resource, token):
    if provider == "personal":
        return await personal.history(resource, token)
    if provider == "github":
        if not re.fullmatch(r"[A-Za-z0-9-]+/[\w.-]+", resource) or resource.split("/")[1] in (".", ".."):
            raise HTTPException(422, "Use a repository name like owner/project.")
        headers = {"Authorization": "Bearer " + token} if token else {}
        items = await service("GET", f"https://api.github.com/repos/{resource}/issues", "GitHub",
                              headers=headers, params={"state": "open", "per_page": 10})
        return [{"number": i["number"], "title": i["title"], "body": (i.get("body") or "")[:1200],
                 "url": i["html_url"]} for i in items if "pull_request" not in i]
    if provider == "discord":
        if not token or not re.fullmatch(r"\d{10,22}", resource):
            raise HTTPException(422, "Provide a Discord bot token and a numeric channel ID.")
        items = await service("GET", f"https://discord.com/api/v10/channels/{resource}/messages", "Discord",
                              headers={"Authorization": "Bot " + token}, params={"limit": 10})
        return [{"author": m["author"]["username"], "text": m["content"][:1200]} for m in items]
    if provider == "telegram":
        if not re.fullmatch(r"[0-9]+:[\w-]+", token) or not re.fullmatch(r"-?\d+", resource):
            raise HTTPException(422, "Provide a Telegram bot token and numeric chat ID.")
        data = await service("GET", "https://api.telegram.org/bot" + token + "/getUpdates", "Telegram",
                             params={"limit": 100, "timeout": 0})
        return [m["text"][:1200] for item in data["result"] if (m := item.get("message"))
                and str(m["chat"]["id"]) == resource and m.get("text")][-10:]
    raise HTTPException(404, "Unknown source")
