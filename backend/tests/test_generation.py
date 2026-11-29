import asyncio
import json

import httpx
import pytest

from support.config import Settings
from support.generation import phrase_answer

ARTICLE = {"id": "kb-001", "title": "Reset password", "body": "Select Forgot password."}
AI = {"_env_file": None, "ai_provider": "openai", "ai_model": "test-model"}


def mock_ai(monkeypatch, handler):
    original_client = httpx.AsyncClient
    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda **kwargs: original_client(transport=httpx.MockTransport(handler), **kwargs),
    )


def test_no_ai_returns_article_without_any_network_call(monkeypatch):
    def handler(request):
        raise AssertionError("AI must not be called when it is turned off")

    mock_ai(monkeypatch, handler)
    result = asyncio.run(phrase_answer(Settings(_env_file=None), "reset password", ARTICLE))
    assert result == {"text": ARTICLE["body"], "answer_source": "article"}


@pytest.mark.parametrize(
    "content, expected_source",
    [
        (
            json.dumps({"answer": "Select Forgot password on sign-in.", "article_id": "kb-001"}),
            "openai",
        ),
        (
            "Sure! ```json\n"
            + json.dumps({"answer": "Use Forgot password.", "article_id": "kb-001"})
            + "\n```",
            "openai",
        ),
        (json.dumps({"answer": "Invented unsupported answer", "article_id": "kb-999"}), "article"),
        ("not valid JSON", "article"),
    ],
)
def test_ai_answer_must_cite_the_retrieved_article(monkeypatch, content, expected_source):
    def handler(request):
        payload = json.loads(request.content)
        assert request.url.path.endswith("/chat/completions")
        assert "tools" not in payload
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    mock_ai(monkeypatch, handler)
    result = asyncio.run(phrase_answer(Settings(**AI), "reset password", ARTICLE))
    assert result["answer_source"] == expected_source
    if expected_source == "article":
        assert result["text"] == ARTICLE["body"]


def test_ai_failure_returns_article_and_notice(monkeypatch):
    mock_ai(monkeypatch, lambda request: httpx.Response(503))
    result = asyncio.run(phrase_answer(Settings(**AI), "reset password", ARTICLE))
    assert result["text"] == ARTICLE["body"]
    assert "notice" in result


def test_missing_opencode_falls_back_to_article():
    settings = Settings(
        _env_file=None, ai_provider="opencode", opencode_command="/nonexistent/opencode"
    )
    result = asyncio.run(phrase_answer(settings, "reset password", ARTICLE))
    assert result["text"] == ARTICLE["body"]
    assert "notice" in result
