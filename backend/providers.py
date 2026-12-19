"""Provider adapters for authenticated model discovery and text generation."""

from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException

# provider id: display name, API base, initial model suggestion
CATALOG = {
    "gateway": ("Gateway", "https://api.gw.opencompany.sh/v1", ""),
    "cerebras": ("Cerebras", "https://api.cerebras.ai/v1", ""),
    "openrouter": ("OpenRouter", "https://openrouter.ai/api/v1", ""),
    "sarvam": ("Sarvam AI", "https://api.sarvam.ai/v1", "sarvam-105b"),
    "ollama": ("Ollama", "http://127.0.0.1:11434/v1", ""),
    "lmstudio": ("LM Studio", "http://127.0.0.1:1234/v1", ""),
    "compatible": ("OpenAI-compatible", "", ""),
    "openai": ("OpenAI", "https://api.openai.com/v1", "gpt-4o-mini"),
    "anthropic": (
        "Anthropic · Claude",
        "https://api.anthropic.com/v1",
        "claude-sonnet-4-5",
    ),
    "google": (
        "Google · Gemini",
        "https://generativelanguage.googleapis.com/v1beta/openai",
        "gemini-2.5-flash",
    ),
    "groq": ("Groq", "https://api.groq.com/openai/v1", "llama-3.3-70b-versatile"),
    "moonshot": ("Moonshot · Kimi", "https://api.moonshot.ai/v1", "kimi-k2.5"),
    "deepseek": ("DeepSeek", "https://api.deepseek.com", "deepseek-chat"),
    "xai": ("xAI · Grok", "https://api.x.ai/v1", "grok-4"),
    "mistral": ("Mistral", "https://api.mistral.ai/v1", "mistral-small-latest"),
    "perplexity": ("Perplexity", "https://api.perplexity.ai", "sonar"),
    "cohere": ("Cohere", "https://api.cohere.ai/compatibility/v1", "command-a-03-2025"),
}


async def call(provider, key, method, url, **kwargs):
    headers = {"Authorization": f"Bearer {key}"} if key else {}
    if provider == "sarvam":
        headers = {"api-subscription-key": key}
    if provider == "anthropic":
        headers = {"x-api-key": key, "anthropic-version": "2023-06-01"}
    try:
        async with httpx.AsyncClient(timeout=120) as client:
            res = await client.request(method, url, headers=headers, **kwargs)
    except (httpx.HTTPError, ValueError):
        raise HTTPException(
            502, "Could not reach the provider. Check the connection and key format."
        )
    # Some reasoning models fix sampling internally. Retry only explicit 400
    # parameter rejections, before a completion was accepted.
    payload = kwargs.get("json", {})
    if res.status_code == 400 and "temperature" in payload and "temperature" in res.text.lower():
        return await call(provider, key, method, url, json={k:v for k,v in payload.items() if k != "temperature"})
    if res.status_code >= 400:
        raise HTTPException(
            res.status_code,
            f"{CATALOG[provider][0]} returned HTTP {res.status_code}. Check the key, model access and billing.",
        )
    return res.json()


def endpoint(provider, override):
    if provider != "compatible":
        return CATALOG[provider][1]
    parts = urlsplit(override)
    if (not parts.hostname or parts.username or parts.password or parts.query or parts.fragment
            or not (parts.scheme == "https" or (parts.scheme == "http" and parts.hostname in ("localhost", "127.0.0.1", "::1")))):
        raise HTTPException(400, "Use an HTTPS model server or a local HTTP endpoint.")
    return override.rstrip("/")


async def generate(provider, key, model, system, prompt, base_url=""):
    base = endpoint(provider, base_url)
    if provider == "anthropic":
        data = await call(
            provider,
            key,
            "POST",
            base + "/messages",
            json={
                "model": model,
                "temperature": min(2.0, {"anthropic":1.0,"moonshot":1.0,"mistral":1.5,"cerebras":1.5,"cohere":1.0}.get(provider,2.0)),
                "system": system,
                "max_tokens": 4096,
                "messages": [{"role": "user", "content": prompt}],
            },
        )
        answer = "\n".join(x["text"] for x in data["content"] if x["type"] == "text")
    else:
        data = await call(
            provider,
            key,
            "POST",
            base + "/chat/completions",
            json={
                "model": model,
                "temperature": min(2.0, {"anthropic":1.0,"moonshot":1.0,"mistral":1.5,"cerebras":1.5,"cohere":1.0}.get(provider,2.0)),
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": prompt},
                ],
            },
        )
        answer = data["choices"][0]["message"]["content"]
    if not answer:
        raise HTTPException(
            502, "The model returned no text. Choose a text generation model."
        )
    return answer


async def discover(provider, key, base_url=""):
    from hosting import MULTI
    if MULTI and provider in ("compatible","ollama","lmstudio"):
        raise HTTPException(400,"Local or custom model servers are available in the desktop app.")
    if provider not in CATALOG:
        raise HTTPException(400, "Unknown provider.")
    if provider not in ("ollama", "lmstudio", "compatible") and not key.strip():
        raise HTTPException(422, "Enter a provider API key.")
    if provider == "sarvam":
        await generate(provider, key, "sarvam-105b", "Respond briefly.", "Reply OK.")
        return ["sarvam-105b", "sarvam-30b"]
    if provider == "openrouter":
        await call(provider, key, "GET", CATALOG[provider][1] + "/key")
    if provider == "perplexity":
        await generate(provider, key, "sonar", "Respond briefly.", "Reply OK.")
        return ["sonar", "sonar-pro"]
    url = endpoint(provider, base_url) + "/models"
    if provider == "cohere":
        data = await call(
            provider,
            key,
            "GET",
            "https://api.cohere.ai/v1/models",
            params={"endpoint": "chat"},
        )
        return [m["name"] for m in data["models"]]
    data = await call(provider, key, "GET", url)
    return sorted(m["id"].removeprefix("models/") for m in data["data"])
