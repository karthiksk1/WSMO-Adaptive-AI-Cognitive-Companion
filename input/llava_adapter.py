"""
LLaVA adapter — wraps the LLaVA HTTP vision endpoint.
Raises VisionError on any failure (HTTP error, timeout, empty result).
"""
from __future__ import annotations

import base64

import httpx

from config import settings


class VisionError(Exception):
    """Raised when image description fails for any reason."""


async def describe(image: bytes) -> str:
    """Send *image* bytes to the LLaVA endpoint and return the description.

    Args:
        image: Raw image bytes to describe.

    Returns:
        Non-empty description string.

    Raises:
        VisionError: On HTTP error, timeout, or empty result.
    """
    if not image:
        raise VisionError("Image bytes must not be empty")

    encoded = base64.b64encode(image).decode("utf-8")

    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                settings.llava_endpoint,
                json={"image": encoded},
                timeout=30.0,
            )
            response.raise_for_status()
    except httpx.TimeoutException as exc:
        raise VisionError(f"LLaVA request timed out: {exc}") from exc
    except httpx.HTTPStatusError as exc:
        raise VisionError(
            f"LLaVA returned HTTP {exc.response.status_code}: {exc.response.text}"
        ) from exc
    except httpx.RequestError as exc:
        raise VisionError(f"LLaVA request failed: {exc}") from exc

    try:
        data = response.json()
        description: str = data.get("description") or data.get("text") or ""
    except Exception as exc:
        raise VisionError(f"Failed to parse LLaVA response: {exc}") from exc

    if not description.strip():
        raise VisionError("LLaVA returned an empty description")

    return description.strip()
