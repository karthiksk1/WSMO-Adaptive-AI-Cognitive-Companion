"""Unit tests for input/llava_adapter.py."""
from __future__ import annotations

import asyncio
import base64
import sys
import types
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest

# ---------------------------------------------------------------------------
# Stub out config so pydantic_settings is not required in the test environment
# ---------------------------------------------------------------------------
_fake_settings = MagicMock()
_fake_settings.llava_endpoint = "http://localhost:9001/describe"
_fake_config = types.ModuleType("config")
_fake_config.settings = _fake_settings
sys.modules.setdefault("config", _fake_config)

from input.llava_adapter import VisionError, describe  # noqa: E402

FAKE_IMAGE = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16  # minimal fake PNG bytes


def _mock_response(status_code: int, body: dict | None = None, text: str = "") -> MagicMock:
    resp = MagicMock(spec=httpx.Response)
    resp.status_code = status_code
    if body is not None:
        resp.json.return_value = body
    if status_code >= 400:
        resp.raise_for_status.side_effect = httpx.HTTPStatusError(
            message=f"HTTP {status_code}",
            request=MagicMock(),
            response=MagicMock(status_code=status_code, text=text),
        )
    else:
        resp.raise_for_status.return_value = None
    return resp


def _make_client(response: MagicMock) -> MagicMock:
    client = MagicMock()
    client.post = AsyncMock(return_value=response)
    client.__aenter__ = AsyncMock(return_value=client)
    client.__aexit__ = AsyncMock(return_value=False)
    return client


def run(coro):
    return asyncio.get_event_loop().run_until_complete(coro)


# ── happy path ────────────────────────────────────────────────────────────────

def test_describe_returns_description_key():
    client = _make_client(_mock_response(200, {"description": "a cat on a mat"}))
    with patch("input.llava_adapter.httpx.AsyncClient", return_value=client):
        result = run(describe(FAKE_IMAGE))
    assert result == "a cat on a mat"


def test_describe_falls_back_to_text_key():
    client = _make_client(_mock_response(200, {"text": "a dog in the park"}))
    with patch("input.llava_adapter.httpx.AsyncClient", return_value=client):
        result = run(describe(FAKE_IMAGE))
    assert result == "a dog in the park"


def test_describe_sends_base64_encoded_image():
    client = _make_client(_mock_response(200, {"description": "ok"}))
    with patch("input.llava_adapter.httpx.AsyncClient", return_value=client):
        run(describe(FAKE_IMAGE))
    _, kwargs = client.post.call_args
    sent_json = kwargs.get("json") or client.post.call_args[0][1]
    # post called as post(url, json=...)
    call_kwargs = client.post.call_args.kwargs
    assert call_kwargs["json"]["image"] == base64.b64encode(FAKE_IMAGE).decode()


# ── failure cases ─────────────────────────────────────────────────────────────

def test_describe_raises_vision_error_on_http_error():
    client = _make_client(_mock_response(500, text="internal error"))
    with patch("input.llava_adapter.httpx.AsyncClient", return_value=client):
        with pytest.raises(VisionError, match="HTTP 500"):
            run(describe(FAKE_IMAGE))


def test_describe_raises_vision_error_on_timeout():
    client = MagicMock()
    client.post = AsyncMock(side_effect=httpx.TimeoutException("timed out"))
    client.__aenter__ = AsyncMock(return_value=client)
    client.__aexit__ = AsyncMock(return_value=False)
    with patch("input.llava_adapter.httpx.AsyncClient", return_value=client):
        with pytest.raises(VisionError, match="timed out"):
            run(describe(FAKE_IMAGE))


def test_describe_raises_vision_error_on_request_error():
    client = MagicMock()
    client.post = AsyncMock(
        side_effect=httpx.RequestError("connection refused", request=MagicMock())
    )
    client.__aenter__ = AsyncMock(return_value=client)
    client.__aexit__ = AsyncMock(return_value=False)
    with patch("input.llava_adapter.httpx.AsyncClient", return_value=client):
        with pytest.raises(VisionError, match="connection refused"):
            run(describe(FAKE_IMAGE))


def test_describe_raises_vision_error_on_empty_result():
    client = _make_client(_mock_response(200, {"description": "   "}))
    with patch("input.llava_adapter.httpx.AsyncClient", return_value=client):
        with pytest.raises(VisionError, match="empty description"):
            run(describe(FAKE_IMAGE))


def test_describe_raises_vision_error_on_empty_bytes():
    with pytest.raises(VisionError, match="must not be empty"):
        run(describe(b""))
