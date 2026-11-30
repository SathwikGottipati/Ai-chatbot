"""Voice worker: speech to text -> support service -> text to speech.

With a Sarvam key the caller can speak any Indian language. Each turn is
translated to English for the support service, and the answer is translated
back and spoken in the caller's language, so switching language mid-call works.
Ticket creation stays in the review form; voice cannot perform a hidden Jira write.
"""

import asyncio
import json
import logging

import httpx
from dotenv import load_dotenv
from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    JobContext,
    StopResponse,
    cli,
    inference,
    llm,
)
from livekit.plugins import deepgram, sarvam, silero

from .config import Settings

load_dotenv(".env")
settings = Settings()
server = AgentServer()
logger = logging.getLogger("support.voice")

# End the call when nothing is heard for this long after the agent stops talking.
SILENCE_TIMEOUT = 30

# Languages Sarvam can speak. Anything else is answered in English.
SPOKEN_LANGUAGES = {
    "bn-IN",
    "en-IN",
    "gu-IN",
    "hi-IN",
    "kn-IN",
    "ml-IN",
    "mr-IN",
    "od-IN",
    "pa-IN",
    "ta-IN",
    "te-IN",
}


async def translate(text: str, target: str, source: str = "auto") -> tuple[str, str]:
    """Return the translated text and the source language Sarvam detected."""
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.post(
            "https://api.sarvam.ai/translate",
            headers={"api-subscription-key": settings.sarvam_api_key},
            json={
                "input": text,
                "source_language_code": source,
                "target_language_code": target,
                "model": "mayura:v1",
            },
        )
        response.raise_for_status()
        data = response.json()
    return data["translated_text"], data.get("source_language_code") or source


class SupportVoice(Agent):
    def __init__(self, session_id: str, context: JobContext):
        super().__init__(instructions="Answer from the support service only.")
        self.session_id = session_id
        self.context = context

    async def on_user_turn_completed(
        self,
        turn_ctx: llm.ChatContext,
        new_message: llm.ChatMessage,
    ) -> None:
        # Without an LLM, the SDK skips llm_node. Handle the completed turn here
        # and schedule explicit speech, then suppress automatic generation.
        question = new_message.text_content or ""
        if not question.strip():
            raise StopResponse()
        english, language = await self.to_english(question)
        try:
            async with httpx.AsyncClient(timeout=55) as client:
                response = await client.post(
                    f"{settings.support_api_url}/internal/voice/{self.session_id}/chat",
                    headers={"Authorization": f"Bearer {settings.worker_secret}"},
                    json={"text": english},
                )
                response.raise_for_status()
                answer = response.json()
        except httpx.HTTPStatusError as exc:
            self.session.say(spoken_error(exc.response))
            raise StopResponse() from None
        except (httpx.HTTPError, ValueError):
            self.session.say("I couldn't reach support just now. Please try typing your question.")
            raise StopResponse() from None

        reply = answer.get("text") or "Sorry, I don't have an answer for that."
        if answer.get("kind") == "handoff":
            reply += " Tap Raise a support request on your screen to send it."
        reply, language = await self.from_english(reply, language)
        try:
            await self.context.room.local_participant.publish_data(
                json.dumps({"question": question, "answer": {**answer, "text": reply}}).encode(),
                reliable=True,
                topic="support.answer",
            )
        except Exception:
            # The on-screen transcript is a bonus; still speak the answer.
            logger.warning("Could not publish the answer to the room", exc_info=True)
        if settings.sarvam_api_key:
            self.session.tts.update_options(target_language_code=language)
        self.session.say(reply, allow_interruptions=True)
        raise StopResponse()

    async def to_english(self, text: str) -> tuple[str, str]:
        if not settings.sarvam_api_key:
            return text, "en-IN"
        try:
            english, language = await translate(text, "en-IN")
        except (httpx.HTTPError, ValueError, KeyError):
            logger.warning("Translation to English failed; using the original text")
            return text, "en-IN"
        if language == "en-IN":
            return text, language
        return english, language

    async def from_english(self, text: str, language: str) -> tuple[str, str]:
        if language == "en-IN" or language not in SPOKEN_LANGUAGES:
            return text, "en-IN"
        try:
            translated, _ = await translate(text, language, source="en-IN")
            return translated, language
        except (httpx.HTTPError, ValueError, KeyError):
            logger.warning("Translation to %s failed; answering in English", language)
            return text, "en-IN"


def spoken_error(response: httpx.Response) -> str:
    """Speak the backend's own message for normal 4xx replies; it is written for users."""
    if response.status_code == 429:
        return "Too many requests right now. Please wait a moment and try again."
    if 400 <= response.status_code < 500 and response.status_code != 401:
        try:
            detail = response.json().get("detail")
        except ValueError:
            detail = None
        if isinstance(detail, str) and detail:
            return detail
    return "I couldn't reach support just now. Please try typing your question."


def speech_recognizer():
    if settings.sarvam_api_key:
        return sarvam.STTRealtime(language="auto", api_key=settings.sarvam_api_key)
    if settings.stt_provider == "deepgram":
        if not settings.deepgram_api_key:
            raise ValueError("Deepgram speech recognition requires DEEPGRAM_API_KEY.")
        return deepgram.STT(
            model=settings.deepgram_model,
            language="en",
            api_key=settings.deepgram_api_key,
        )
    return inference.STT(
        model=settings.stt_model,
        language="en",
        api_key=settings.livekit_api_key,
        api_secret=settings.livekit_api_secret,
    )


def speech_voice():
    if settings.sarvam_api_key:
        return sarvam.TTS(
            target_language_code="en-IN",
            model="bulbul:v3",
            speaker=settings.sarvam_speaker,
            api_key=settings.sarvam_api_key,
        )
    return inference.TTS(
        model=settings.tts_model,
        voice=settings.tts_voice,
        api_key=settings.livekit_api_key,
        api_secret=settings.livekit_api_secret,
    )


@server.rtc_session(agent_name="august-support")
async def entrypoint(context: JobContext):
    metadata = json.loads(context.job.metadata or "{}")
    identity = metadata.get("session_id")
    if not identity or context.room.name != f"support-{identity}":
        raise ValueError("Voice dispatch must include a server-issued support session.")
    session = AgentSession(
        stt=speech_recognizer(),
        tts=speech_voice(),
        vad=silero.VAD.load(),
        allow_interruptions=True,
        user_away_timeout=SILENCE_TIMEOUT,
    )

    async def end_for_silence():
        # Tell the page first, so it shows "try again" instead of a connection error.
        await context.room.local_participant.publish_data(b"{}", reliable=True, topic="support.end")
        goodbye = session.say(
            "I didn't hear anything, so I'm ending this call. "
            "Please try again later, or start a new call when you're ready.",
            allow_interruptions=False,
        )
        await goodbye.wait_for_playout()
        context.shutdown(reason="no speech for 30 seconds")

    @session.on("user_state_changed")
    def on_user_state(event):
        if event.new_state == "away":
            asyncio.create_task(end_for_silence())

    await session.start(room=context.room, agent=SupportVoice(identity, context))
    greeting = "Hi, I'm Pooja from August support. Tell me what you need help with."
    if settings.sarvam_api_key:
        greeting += " You can speak in English, Hindi or any Indian language."
    await session.say(greeting, allow_interruptions=True)


if __name__ == "__main__":
    cli.run_app(server)
