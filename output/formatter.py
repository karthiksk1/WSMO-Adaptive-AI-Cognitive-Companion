"""
Output Formatter.

Assembles the final EnrichedResponse from all layer outputs.
Optionally attaches a LearningOverlay for educational mode.
"""
from __future__ import annotations

import uuid

from models import (
    ConfidenceScore,
    EnrichedResponse,
    JudgeScores,
    LearningOverlay,
)
from persona.zpd import ZPDLevel


_LEARNING_MODE_THRESHOLD = 0.6  # feedback_positive_rate below this triggers overlay


def build_learning_overlay(
    response_text: str,
    zpd_level: ZPDLevel,
) -> LearningOverlay:
    """Extract key concepts from the response for the learning overlay."""
    # Simple heuristic: pull capitalised noun phrases as key concepts
    import re
    words = re.findall(r"\b[A-Z][a-z]{3,}\b", response_text)
    seen: dict[str, int] = {}
    for w in words:
        seen[w] = seen.get(w, 0) + 1
    key_concepts = [w for w, _ in sorted(seen.items(), key=lambda x: -x[1])][:5]

    related_topics: list[str] = []
    if zpd_level in ("beginner", "intermediate"):
        related_topics = ["Try asking a follow-up question", "Request an example"]
    else:
        related_topics = ["Explore edge cases", "Ask for implementation details"]

    prompt_map = {
        "beginner": "Can you explain this in your own words?",
        "intermediate": "What aspect would you like to explore further?",
        "advanced": "What are the trade-offs you see here?",
        "expert": "How would you extend or challenge this approach?",
    }

    return LearningOverlay(
        key_concepts=key_concepts or ["(none detected)"],
        related_topics=related_topics,
        self_assessment_prompt=prompt_map.get(zpd_level, "What did you learn?"),
    )


def format_response(
    response_text: str,
    confidence: ConfidenceScore,
    hallucination_score: float,
    judge_scores: JudgeScores,
    zpd_level: ZPDLevel,
    learning_mode: bool = False,
    turn_id: str | None = None,
    drift_warning: bool = False,
) -> EnrichedResponse:
    """Assemble the final EnrichedResponse."""
    overlay = build_learning_overlay(response_text, zpd_level) if learning_mode else None

    return EnrichedResponse(
        turn_id=turn_id or str(uuid.uuid4()),
        response_text=response_text,
        confidence=confidence,
        hallucination_score=hallucination_score,
        hallucination_warning=hallucination_score > 0.5 or drift_warning,
        judge_scores=judge_scores,
        learning_overlay=overlay,
    )
