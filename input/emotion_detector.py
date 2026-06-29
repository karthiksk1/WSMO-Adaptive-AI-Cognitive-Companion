"""
Emotion Detector — wraps a HuggingFace sentiment pipeline.

The pipeline is loaded lazily on first use (singleton) and runs on CPU.
Returns an EmotionSignal with effective_label set to "neutral" when
confidence < 0.5.
"""
from __future__ import annotations

from typing import Any

from config import settings
from models import EmotionSignal

# Module-level singleton; populated on first call to detect().
_pipeline: Any = None


def _get_pipeline() -> Any:
    """Load and cache the HuggingFace sentiment pipeline (CPU, lazy)."""
    global _pipeline
    if _pipeline is None:
        from transformers import pipeline  # type: ignore[import-untyped]

        _pipeline = pipeline(
            "sentiment-analysis",
            model=settings.huggingface_model_name,
            device=-1,  # CPU
        )
    return _pipeline


async def detect(text: str) -> EmotionSignal:
    """Classify the emotional tone of *text*.

    Args:
        text: The user message to analyse.

    Returns:
        EmotionSignal with label, confidence, and effective_label.
        Falls back to a neutral signal when the pipeline returns no results
        or when confidence < 0.5.
    """
    pipe = _get_pipeline()

    try:
        results: list[dict[str, Any]] = pipe(text) or []
    except Exception:
        results = []

    if not results:
        return EmotionSignal(label="neutral", confidence=0.0, effective_label="neutral")

    result = results[0]
    label: str = str(result.get("label", "neutral")).lower()
    confidence: float = float(result.get("score", 0.0))

    effective_label = "neutral" if confidence < 0.5 else label

    return EmotionSignal(label=label, confidence=confidence, effective_label=effective_label)
