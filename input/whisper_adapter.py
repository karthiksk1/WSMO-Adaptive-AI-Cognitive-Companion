"""
Whisper adapter — wraps the Whisper HTTP transcription endpoint.
Raises TranscriptionError on any failure (HTTP error, timeout, empty result).
"""
from __future__ import annotations

import httpx

from config import settings


class TranscriptionError(Exception):
    """Raised when audio transcription fails for any reason."""


async def transcribe(audio: bytes) -> str:
    """Send *audio* bytes to the Whisper endpoint and return the transcript.

    Args:
        audio: Raw audio bytes to transcribe.

    Returns:
        Non-empty transcript string.

    Raises:
        TranscriptionError: On HTTP error, timeout, or empty result.
    """
    if not audio:
        raise TranscriptionError("Audio bytes must not be empty")

    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                settings.whisper_endpoint,
                content=audio,
                headers={"Content-Type": "application/octet-stream"},
                timeout=30.0,
            )
            response.raise_for_status()
    except httpx.TimeoutException as exc:
        raise TranscriptionError(f"Whisper request timed out: {exc}") from exc
    except httpx.HTTPStatusError as exc:
        raise TranscriptionError(
            f"Whisper returned HTTP {exc.response.status_code}: {exc.response.text}"
        ) from exc
    except httpx.RequestError as exc:
        raise TranscriptionError(f"Whisper request failed: {exc}") from exc

    try:
        data = response.json()
        transcript: str = data.get("text") or data.get("transcript") or ""
    except Exception as exc:
        raise TranscriptionError(f"Failed to parse Whisper response: {exc}") from exc

    if not transcript.strip():
        raise TranscriptionError("Whisper returned an empty transcript")

    return transcript.strip()
