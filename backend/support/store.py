import hashlib
import json
import secrets
import sqlite3
import time
from contextlib import contextmanager


class Store:
    def __init__(self, path: str):
        self.path = path
        with self.connect() as db:
            db.executescript("""
                PRAGMA journal_mode=WAL;
                CREATE TABLE IF NOT EXISTS sessions (
                    id TEXT PRIMARY KEY, token_hash TEXT UNIQUE, expires REAL);
                CREATE TABLE IF NOT EXISTS tickets (
                    id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT,
                    request_id TEXT, issue_key TEXT, payload TEXT, state TEXT,
                    created REAL, UNIQUE(session_id, request_id));
                CREATE TABLE IF NOT EXISTS answers (
                    id TEXT PRIMARY KEY, session_id TEXT, article_id TEXT,
                    query TEXT, solved INTEGER, created REAL);
            """)

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            with db:
                yield db
        finally:
            db.close()

    def new_session(self) -> dict:
        token = secrets.token_urlsafe(32)
        identity = secrets.token_hex(16)
        with self.connect() as db:
            db.execute(
                "INSERT INTO sessions VALUES (?, ?, ?)",
                (identity, hashlib.sha256(token.encode()).hexdigest(), time.time() + 86400),
            )
        return {"token": token, "id": identity}

    def session(self, token: str) -> str | None:
        with self.connect() as db:
            row = db.execute(
                "SELECT id FROM sessions WHERE token_hash=? AND expires>?",
                (hashlib.sha256(token.encode()).hexdigest(), time.time()),
            ).fetchone()
        return row["id"] if row else None

    def record_answer(self, session_id: str, query: str, article_id: str | None) -> str:
        identity = secrets.token_hex(12)
        with self.connect() as db:
            db.execute(
                "INSERT INTO answers VALUES (?, ?, ?, ?, NULL, ?)",
                (identity, session_id, article_id, query, time.time()),
            )
        return identity

    def tickets(self, session_id: str) -> list[dict]:
        with self.connect() as db:
            rows = db.execute(
                "SELECT * FROM tickets WHERE session_id=? ORDER BY created DESC", (session_id,)
            ).fetchall()
        return [{**dict(row), "payload": json.loads(row["payload"])} for row in rows]
