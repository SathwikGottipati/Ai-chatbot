import json
import re
import secrets
import time
from collections import defaultdict, deque
from datetime import timedelta
from pathlib import Path
from typing import Annotated

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from livekit import api as livekit_api

from .config import Settings
from .models import CreateTicket, Feedback, Question
from .service import Support


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    support = Support(settings)
    app = FastAPI(title="August Support", version="0.1.0")
    app.state.support = support
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Authorization", "Content-Type"],
    )
    buckets: dict[str, deque] = defaultdict(deque)

    @app.middleware("http")
    async def headers_and_limits(request: Request, call_next):
        # Single-process demo limit. Use a shared edge/Redis limiter for multi-worker deployments.
        now = time.monotonic()
        voice = re.fullmatch(r"/internal/voice/([^/]+)/chat", request.url.path)
        if voice:
            # All voice turns arrive from the one worker host; limit per caller session.
            key = f"voice:{voice.group(1)}"
        else:
            key = request.client.host if request.client else "unknown"
            forwarded = request.headers.get("x-forwarded-for", "")
            if settings.trust_proxy_headers and forwarded:
                key = forwarded.split(",")[0].strip()
        bucket = buckets[key]
        while bucket and bucket[0] < now - 60:
            bucket.popleft()
        if len(bucket) >= 120:
            from fastapi.responses import JSONResponse

            return JSONResponse({"detail": "Too many requests. Try again shortly."}, 429)
        bucket.append(now)
        if len(buckets) > 10000:
            for key in list(buckets):
                if not buckets[key] or buckets[key][-1] < now - 60:
                    del buckets[key]
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Cache-Control"] = "no-store"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Content-Security-Policy"] = f"frame-ancestors {settings.frame_ancestors}"
        return response

    def session(authorization: Annotated[str | None, Header()] = None) -> str:
        token = (authorization or "").removeprefix("Bearer ")
        identity = support.store.session(token)
        if not identity:
            raise HTTPException(401, "Your support session has expired. Start a new session.")
        return identity

    Session = Annotated[str, Depends(session)]

    @app.get("/api/health")
    def health():
        return {
            "status": "ok",
            "jira_mode": settings.jira_mode,
            "jira_project_key": settings.jira_project_key if settings.jira_mode == "live" else None,
            "voice_configured": settings.voice_configured,
            "ai_provider": settings.ai_provider if settings.ai_enabled else "none",
            "summaries_enabled": settings.ai_enabled,
            "data": "synthetic",
        }

    @app.post("/api/sessions")
    def new_session():
        return support.store.new_session()

    @app.get("/api/articles")
    def articles():
        return support.kb.articles

    @app.get("/api/articles/{article_id}")
    def article(article_id: str):
        item = next((a for a in support.kb.articles if a["id"] == article_id), None)
        if not item:
            raise HTTPException(404, "Article not found.")
        return item

    @app.post("/api/chat")
    async def chat(question: Question, identity: Session):
        return await support.answer(identity, question.text)

    @app.post("/api/feedback")
    def feedback(body: Feedback, identity: Session):
        with support.store.connect() as db:
            updated = db.execute(
                "UPDATE answers SET solved=? WHERE id=? AND session_id=?",
                (body.solved, body.answer_id, identity),
            )
            if not updated.rowcount:
                raise HTTPException(404, "Answer not found in this session.")
        return {"saved": True}

    @app.post("/api/tickets")
    async def create_ticket(body: CreateTicket, identity: Session):
        return await support.create_ticket(identity, body)

    @app.get("/api/tickets")
    def list_tickets(identity: Session):
        return support.store.tickets(identity)

    @app.get("/api/tickets/{key}")
    async def ticket_status(key: str, identity: Session):
        if not re.fullmatch(r"[A-Z][A-Z0-9]+-\d+", key):
            raise HTTPException(422, "Use a ticket number such as DEMO-1.")
        return await support.status(identity, key)

    @app.post("/api/tickets/{key}/attachments")
    async def attach(key: str, file: UploadFile, identity: Session):
        await support.status(identity, key)
        content = await file.read(5 * 1024 * 1024 + 1)
        is_png = content.startswith(b"\x89PNG\r\n\x1a\n")
        is_jpeg = content.startswith(b"\xff\xd8\xff")
        if len(content) > 5 * 1024 * 1024 or not (is_png or is_jpeg):
            raise HTTPException(422, "Choose a PNG or JPEG screenshot under 5 MB.")
        if settings.jira_mode == "demo":
            raise HTTPException(409, "Screenshot uploads require a live Jira connection.")
        filename = Path(file.filename or "screenshot.png").name
        try:
            await support.jira.attach(
                key, filename, content, "image/png" if is_png else "image/jpeg"
            )
        except (httpx.HTTPError, ValueError):
            raise HTTPException(502, "Ticket saved, but the screenshot upload failed.") from None
        return {"uploaded": True}

    @app.post("/api/summary")
    async def summary(identity: Session):
        return await support.summarize(identity)

    @app.post("/api/voice/token")
    def voice_token(identity: Session):
        if not settings.voice_configured:
            raise HTTPException(
                503, "Voice isn't configured yet. You can still type your question."
            )
        # A new room for every call. Reusing one room means a quick restart can land
        # in the old room before the old agent has left, and no new agent joins.
        room = f"support-{identity}-{secrets.token_hex(4)}"
        token = (
            livekit_api.AccessToken(settings.livekit_api_key, settings.livekit_api_secret)
            .with_identity(identity)
            .with_ttl(timedelta(minutes=10))
            .with_grants(
                livekit_api.VideoGrants(
                    room_join=True,
                    room=room,
                    can_publish=True,
                    can_subscribe=True,
                    can_publish_data=True,
                )
            )
            .with_room_config(
                livekit_api.RoomConfiguration(
                    agents=[
                        livekit_api.RoomAgentDispatch(
                            agent_name="august-support",
                            metadata=json.dumps({"session_id": identity}),
                        )
                    ]
                )
            )
        )
        return {"token": token.to_jwt(), "url": settings.livekit_url, "room": room}

    @app.post("/internal/voice/{identity}/chat")
    async def voice_chat(
        identity: str, question: Question, authorization: Annotated[str | None, Header()] = None
    ):
        supplied = (authorization or "").removeprefix("Bearer ")
        if not settings.worker_secret or not secrets.compare_digest(
            supplied, settings.worker_secret
        ):
            raise HTTPException(401, "Unauthorized worker.")
        with support.store.connect() as db:
            row = db.execute(
                "SELECT id FROM sessions WHERE id=? AND expires>?", (identity, time.time())
            ).fetchone()
        if not row:
            raise HTTPException(401, "Session expired.")
        return await support.answer(identity, question.text)

    return app
