"""Voice worker: speech to text -> support service -> text to speech.

With a Sarvam key the caller can speak any Indian language. Each turn is
translated to English for the support service, and the answer is translated
back and spoken in the caller's language, so switching language mid-call works.
Ticket creation stays in the review form; voice cannot perform a hidden Jira write.
"""

import asyncio
import json
import logging
import time

import httpx
from dotenv import load_dotenv
from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    JobContext,
    JobProcess,
    StopResponse,
    cli,
    inference,
    llm,
    room_io,
    stt,
)
from livekit.plugins import deepgram, noise_cancellation, sarvam, silero

from .config import Settings

load_dotenv(".env")
settings = Settings()
# Keep one process loaded and waiting, so a call doesn't wait for Python to start.
server = AgentServer(num_idle_processes=1)
logger = logging.getLogger("support.voice")

# End the call after this many seconds without a clear question. Noise doesn't count.
SILENCE_TIMEOUT = 30

# Sarvam scores each sentence from 0 to 1.
NOISE_CONFIDENCE = 0.3  # below this it's background noise and is ignored completely
MIN_CONFIDENCE = 0.5  # below this it's a voice we couldn't make out, so we ask again
NOT_CLEAR = "Sorry, I didn't catch that clearly. Could you please say it again?"

# Words callers are likely to say, so Sarvam hears product names correctly.
STT_HINT = (
    "Customer support call for August software. Common words: password, sign in, "
    "account, invoice, payment, subscription, workspace, Salesforce, monday.com, "
    "Freshworks, webhook, integration, CSV, export, import, notifications."
)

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
        # (confidence, language, text) for each sentence heard in the current turn.
        self.heard: list[tuple[float, str, str]] = []
        # True from taking a question until the answer has been spoken. The first
        # question wins: other voices in that time are ignored, not queued.
        self.busy = False
        # When the caller last said something clearly, or Pooja last finished an answer.
        self.quiet_since = time.monotonic()

    async def stt_node(self, audio, model_settings):
        async for event in Agent.default.stt_node(self, audio, model_settings):
            if self.busy:
                continue
            if event.type == stt.SpeechEventType.FINAL_TRANSCRIPT and event.alternatives:
                sentence = event.alternatives[0]
                if is_noise(sentence.confidence):
                    continue
                if sentence.confidence >= MIN_CONFIDENCE:
                    self.quiet_since = time.monotonic()
                if sentence.text.strip():
                    self.heard.append(
                        (sentence.confidence, str(sentence.language), sentence.text.strip())
                    )
            yield event

    async def on_user_turn_completed(
        self,
        turn_ctx: llm.ChatContext,
        new_message: llm.ChatMessage,
    ) -> None:
        # Without an LLM, the SDK skips llm_node. Handle the completed turn here
        # and schedule explicit speech, then suppress automatic generation.
        question = new_message.text_content or ""
        heard, self.heard = self.heard, []
        if self.busy or not question.strip():
            raise StopResponse()
        question = clear_part(question, heard)
        self.busy = True
        try:
            await self.reply_to(question, heard)
        except Exception:
            # Never stay deaf for the rest of the call because one turn failed.
            self.busy = False
            raise
        raise StopResponse()

    async def reply_to(self, question: str, heard: list[tuple[float, str, str]]) -> None:
        if unclear(heard):
            reply, language = await self.from_english(NOT_CLEAR, heard[-1][1])
            # Asking again doesn't restart the 30 seconds; only a clear question does.
            self.speak(reply, language, clear=False)
            return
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
            self.speak(spoken_error(exc.response), "en-IN")
            return
        except (httpx.HTTPError, ValueError):
            self.speak(
                "I couldn't reach support just now. Please try typing your question.", "en-IN"
            )
            return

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
        self.speak(reply, language)

    def speak(self, text: str, language: str, clear: bool = True) -> None:
        self.busy = True
        if settings.sarvam_api_key:
            self.session.tts.update_options(target_language_code=language)
        # Not interruptible, so other voices or noise can't cut the answer short.
        handle = self.session.say(text, allow_interruptions=False)
        handle.add_done_callback(lambda _: self.done_speaking(clear))

    def done_speaking(self, clear: bool) -> None:
        self.busy = False
        if clear:
            self.quiet_since = time.monotonic()

    def gone_quiet(self) -> bool:
        """True after 30 seconds with no clear question, while nobody is talking."""
        return (
            not self.busy
            and self.session.user_state != "speaking"
            and time.monotonic() - self.quiet_since >= SILENCE_TIMEOUT
        )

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


def is_noise(confidence: float) -> bool:
    return bool(settings.sarvam_api_key) and confidence < NOISE_CONFIDENCE


def unclear(heard: list[tuple[float, str, str]]) -> bool:
    """True when Sarvam was unsure about every sentence in the turn."""
    if not settings.sarvam_api_key or not heard:
        return False
    return max(confidence for confidence, _, _ in heard) < MIN_CONFIDENCE


def clear_part(question: str, heard: list[tuple[float, str, str]]) -> str:
    """Keep only the sentences Sarvam heard clearly, dropping muddled background bits."""
    if not settings.sarvam_api_key:
        return question
    clear = [text for confidence, _, text in heard if confidence >= MIN_CONFIDENCE]
    if not clear or len(clear) == len(heard):
        return question
    return " ".join(clear)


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
        return sarvam.STTRealtime(language="auto", prompt=STT_HINT, api_key=settings.sarvam_api_key)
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


def preload(process: JobProcess):
    process.userdata["vad"] = silero.VAD.load()


server.setup_fnc = preload


@server.rtc_session(agent_name="august-support")
async def entrypoint(context: JobContext):
    metadata = json.loads(context.job.metadata or "{}")
    identity = metadata.get("session_id")
    if not identity or not context.room.name.startswith(f"support-{identity}-"):
        raise ValueError("Voice dispatch must include a server-issued support session.")
    session = AgentSession(
        stt=speech_recognizer(),
        tts=speech_voice(),
        vad=context.proc.userdata["vad"],
        allow_interruptions=False,
        # LiveKit's own away timer resets on any sound, so we use our own (below).
        user_away_timeout=None,
    )
    agent = SupportVoice(identity, context)

    async def end_for_silence():
        agent.busy = True
        # Tell the page first, so it shows "try again" instead of a connection error.
        await context.room.local_participant.publish_data(b"{}", reliable=True, topic="support.end")
        goodbye = session.say(
            "I didn't hear anything, so I'm ending this call. "
            "Please try again later, or start a new call when you're ready.",
            allow_interruptions=False,
        )
        await goodbye.wait_for_playout()
        context.shutdown(reason="no speech for 30 seconds")

    @session.on("close")
    def on_close(_event):
        # Leave the room as soon as the call ends, so nothing is left listening.
        context.shutdown(reason="call ended")

    await session.start(
        room=context.room,
        agent=agent,
        # Filters out background voices and noise, keeping the main speaker.
        room_options=room_io.RoomOptions(
            audio_input=room_io.AudioInputOptions(noise_cancellation=noise_cancellation.BVC())
        ),
    )
    greeting = "Hi, I'm Pooja from August support. Tell me what you need help with."
    if settings.sarvam_api_key:
        greeting += " You can speak in English, Hindi or any Indian language."
    await session.say(greeting, allow_interruptions=False).wait_for_playout()
    agent.quiet_since = time.monotonic()

    while not agent.gone_quiet():
        await asyncio.sleep(1)
    await end_for_silence()


if __name__ == "__main__":
    cli.run_app(server)
