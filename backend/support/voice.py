"""Streaming STT -> grounded support service -> LiveKit Inference speech.

The support service selects a source and optionally rewords it with AI.
Ticket creation stays in the review form; voice cannot perform a hidden Jira write.
"""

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
from livekit.plugins import deepgram, silero

from .config import Settings

load_dotenv(".env")
settings = Settings()
server = AgentServer()
logger = logging.getLogger("support.voice")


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
        try:
            async with httpx.AsyncClient(timeout=55) as client:
                response = await client.post(
                    f"{settings.support_api_url}/internal/voice/{self.session_id}/chat",
                    headers={"Authorization": f"Bearer {settings.worker_secret}"},
                    json={"text": question},
                )
                response.raise_for_status()
                answer = response.json()
        except httpx.HTTPStatusError as exc:
            self.session.say(spoken_error(exc.response))
            raise StopResponse() from None
        except (httpx.HTTPError, ValueError):
            self.session.say("I couldn't reach support just now. Please try typing your question.")
            raise StopResponse() from None
        try:
            await self.context.room.local_participant.publish_data(
                json.dumps({"question": question, "answer": answer}).encode(),
                reliable=True,
                topic="support.answer",
            )
        except Exception:
            # The on-screen transcript is a bonus; still speak the answer.
            logger.warning("Could not publish the answer to the room", exc_info=True)
        self.session.say(
            answer.get("text") or "Sorry, I don't have an answer for that.",
            allow_interruptions=True,
        )
        raise StopResponse()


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


@server.rtc_session(agent_name="august-support")
async def entrypoint(context: JobContext):
    metadata = json.loads(context.job.metadata or "{}")
    identity = metadata.get("session_id")
    if not identity or context.room.name != f"support-{identity}":
        raise ValueError("Voice dispatch must include a server-issued support session.")
    session = AgentSession(
        stt=speech_recognizer(),
        tts=inference.TTS(
            model=settings.tts_model,
            voice=settings.tts_voice,
            api_key=settings.livekit_api_key,
            api_secret=settings.livekit_api_secret,
        ),
        vad=silero.VAD.load(),
        allow_interruptions=True,
    )
    await session.start(room=context.room, agent=SupportVoice(identity, context))
    await session.say("Hi. Tell me what you need help with.", allow_interruptions=True)


if __name__ == "__main__":
    cli.run_app(server)
