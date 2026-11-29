"""Optional AI text generation.

The support service works fully without AI. When a provider is set, AI only
rewords text; every caller must keep a non-AI fallback for when this fails.
"""

import asyncio
import json
import os
import tempfile
from pathlib import Path

import httpx

from .config import Settings


class AIUnavailable(Exception):
    """AI is turned off, failed, or returned nothing usable."""


async def complete(settings: Settings, system: str, user: str, max_tokens: int = 350) -> str:
    if not settings.ai_enabled:
        raise AIUnavailable("AI is turned off.")
    if settings.ai_provider == "openai":
        return await _openai(settings, system, user, max_tokens)
    return await _opencode(settings, system, user)


async def _openai(settings: Settings, system: str, user: str, max_tokens: int) -> str:
    headers = {"Authorization": f"Bearer {settings.ai_api_key}"} if settings.ai_api_key else {}
    try:
        async with httpx.AsyncClient(timeout=settings.ai_timeout) as client:
            response = await client.post(
                f"{settings.ai_base_url.rstrip('/')}/chat/completions",
                headers=headers,
                json={
                    "model": settings.ai_model,
                    "messages": [
                        {"role": "system", "content": system},
                        {"role": "user", "content": user},
                    ],
                    "temperature": 0.1,
                    "max_tokens": max_tokens,
                },
            )
            response.raise_for_status()
            text = response.json()["choices"][0]["message"]["content"]
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
        raise AIUnavailable(str(exc)) from None
    if not isinstance(text, str) or not text.strip():
        raise AIUnavailable("Empty AI reply.")
    return text.strip()


# The opencode agent is given no tools, so customer text can never make it run
# commands, edit files or browse. It runs in an empty folder with a private server.
_OPENCODE_AGENT = "support-answer"
_opencode_home: Path | None = None


def _opencode_dir() -> Path:
    global _opencode_home
    if _opencode_home is None:
        _opencode_home = Path(tempfile.mkdtemp(prefix="support-opencode-"))
    return _opencode_home


async def _opencode(settings: Settings, system: str, user: str) -> str:
    folder = _opencode_dir()
    config = folder / "opencode.json"
    no_tools = {
        name: False
        for name in (
            "*",
            "bash",
            "edit",
            "write",
            "read",
            "grep",
            "glob",
            "list",
            "patch",
            "webfetch",
            "websearch",
            "task",
            "todowrite",
            "todoread",
        )
    }
    config.write_text(
        json.dumps(
            {
                "$schema": "https://opencode.ai/config.json",
                "mcp": {},
                "agent": {
                    _OPENCODE_AGENT: {
                        "mode": "primary",
                        "description": "Text-only support writer with no tools",
                        "prompt": system,
                        "tools": no_tools,
                        "permission": {"edit": "deny", "bash": "deny", "webfetch": "deny"},
                    }
                },
            }
        )
    )
    try:
        process = await asyncio.create_subprocess_exec(
            settings.opencode_command,
            "run",
            "--standalone",
            "--archived",
            "--format",
            "json",
            "--agent",
            _OPENCODE_AGENT,
            "-m",
            settings.opencode_model,
            user,
            cwd=folder,
            env={**_safe_env(), "OPENCODE_CONFIG": str(config)},
            stdin=asyncio.subprocess.DEVNULL,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
        )
    except OSError as exc:
        raise AIUnavailable(f"opencode could not start: {exc}") from None
    try:
        output, _ = await asyncio.wait_for(process.communicate(), settings.ai_timeout)
    except TimeoutError:
        process.kill()
        await process.wait()
        raise AIUnavailable("opencode took too long.") from None
    except asyncio.CancelledError:
        process.kill()
        raise
    parts: list[str] = []
    for line in output.decode(errors="replace").splitlines():
        try:
            event = json.loads(line)
        except ValueError:
            continue
        if event.get("type") == "error":
            raise AIUnavailable(str(event.get("error", {}).get("message", "opencode error")))
        if event.get("type") == "tool_use":
            raise AIUnavailable("opencode tried to use a tool; reply discarded.")
        if event.get("type") == "text":
            parts.append(event.get("part", {}).get("text", ""))
    text = "".join(parts).strip()
    if not text:
        raise AIUnavailable("Empty opencode reply.")
    return text


def _safe_env() -> dict[str, str]:
    """Pass only what opencode needs, never this app's own secrets."""
    keep = ("PATH", "HOME", "USER", "LANG", "TMPDIR", "XDG_CONFIG_HOME", "XDG_DATA_HOME")
    return {key: os.environ[key] for key in keep if key in os.environ}
