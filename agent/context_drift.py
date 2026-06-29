"""
Context Drift Detector.

Tracks cosine similarity between the original intent embedding (turn 1)
and the current turn embedding. Alerts when conversation drifts off-topic.
"""
from __future__ import annotations

import math


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    mag_a = math.sqrt(sum(x * x for x in a))
    mag_b = math.sqrt(sum(x * x for x in b))
    if mag_a == 0 or mag_b == 0:
        return 1.0
    return dot / (mag_a * mag_b)


def detect_drift(
    intent_embedding: list[float],
    current_embedding: list[float],
    threshold: float = 0.45,
) -> tuple[bool, float]:
    """Return (is_drifted, similarity_score)."""
    sim = _cosine_similarity(intent_embedding, current_embedding)
    return sim < threshold, round(sim, 4)


def get_embedder():
    from memory.rag import _get_embedder
    return _get_embedder()


def embed_text(text: str) -> list[float]:
    embedder = get_embedder()
    return embedder.encode([text])[0].tolist()
