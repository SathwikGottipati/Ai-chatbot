import hashlib
import hmac
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_path: str = "support.db"
    articles_path: Path = Path(__file__).resolve().parents[2] / "data" / "articles.json"
    allowed_origins: list[str] = ["http://localhost:5173"]
    frame_ancestors: str = "'self' http://localhost:5173"
    jira_mode: Literal["demo", "live"] = "demo"
    jira_base_url: str = ""
    jira_email: str = ""
    jira_api_token: str = ""
    jira_project_key: str = ""
    jira_issue_type: str = "Task"
    jira_component: str = ""
    # AI is optional. "none" answers only from help articles and fixed replies.
    # "openai" works with any OpenAI-compatible API: OpenCode Zen, OpenRouter, Groq,
    # or a local Ollama at http://localhost:11434/v1. "opencode" uses the opencode CLI.
    ai_provider: Literal["none", "openai", "opencode"] = "none"
    ai_base_url: str = "https://opencode.ai/zen/v1"
    ai_api_key: str = ""
    ai_model: str = ""
    ai_timeout: float = 20
    opencode_command: str = "opencode"
    opencode_model: str = "opencode/deepseek-v4.1-flash-free"
    # Only enable behind a trusted reverse proxy that sets X-Forwarded-For.
    trust_proxy_headers: bool = False
    livekit_url: str = ""
    livekit_api_key: str = ""
    livekit_api_secret: str = ""
    voice_enabled: bool = True
    support_api_url: str = "http://localhost:8000"
    voice_service_secret: str = ""
    stt_provider: Literal["livekit", "deepgram"] = "livekit"
    deepgram_api_key: str = ""
    deepgram_model: str = "nova-3"
    stt_model: str = "assemblyai/universal-3-6-pro"
    tts_model: str = "fishaudio/s2.1-pro"
    tts_voice: str = "fa4c9eb3dccc4806b382b40d61c6b10a"
    # With a Sarvam key, voice uses Sarvam for listening, speaking and translation,
    # so callers can talk in English, Hindi or other Indian languages.
    sarvam_api_key: str = ""
    sarvam_speaker: str = "ishita"

    @property
    def worker_secret(self) -> str:
        if self.voice_service_secret:
            return self.voice_service_secret
        if not self.livekit_api_secret:
            return ""
        return hmac.new(
            self.livekit_api_secret.encode(), b"august-support-internal-worker", hashlib.sha256
        ).hexdigest()

    @property
    def ai_enabled(self) -> bool:
        if self.ai_provider == "openai":
            return bool(self.ai_base_url and self.ai_model)
        return self.ai_provider == "opencode"

    @property
    def voice_configured(self) -> bool:
        return bool(
            self.voice_enabled
            and self.livekit_url
            and self.livekit_api_key
            and self.livekit_api_secret
            and self.worker_secret
            and (self.sarvam_api_key or self.stt_provider != "deepgram" or self.deepgram_api_key)
        )
