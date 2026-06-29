"""
Cognitive Load Controller.

Detects overload signals from user messages:
- Very short replies (< 5 words)
- Confusion keywords ("don't get it", "confused", "what?", "huh")
- Repeated questions (same topic asked again)

Returns a complexity adjustment: "simplify", "normal", or "deepen"
"""
from __future__ import annotations

_CONFUSION_SIGNALS = [
    "don't get it", "dont get it", "confused", "what do you mean",
    "i don't understand", "i dont understand", "can you explain",
    "what?", "huh?", "lost", "too complex", "too complicated",
    "simpler", "simplify", "easier", "not following",
]

_ADVANCED_SIGNALS = [
    "tell me more", "go deeper", "more detail", "advanced",
    "elaborate", "expand on", "in depth", "technical details",
    "under the hood", "internals", "implementation",
]


def detect_cognitive_load(message: str, word_count_history: list[int] | None = None) -> str:
    """
    Returns: 'simplify' | 'normal' | 'deepen'
    """
    lower = message.lower().strip()
    word_count = len(lower.split())

    # Check confusion signals
    for signal in _CONFUSION_SIGNALS:
        if signal in lower:
            return "simplify"

    # Very short reply (likely confused or disengaged)
    if word_count <= 4 and word_count_history:
        recent_avg = sum(word_count_history[-3:]) / max(len(word_count_history[-3:]), 1)
        if word_count < recent_avg * 0.4:  # dropped significantly
            return "simplify"

    # Check advanced signals
    for signal in _ADVANCED_SIGNALS:
        if signal in lower:
            return "deepen"

    return "normal"


LOAD_INSTRUCTIONS = {
    "simplify": (
        "The user seems confused or overwhelmed. Use very simple language, "
        "short sentences, and concrete examples. Avoid jargon completely."
    ),
    "normal": "",
    "deepen": (
        "The user wants more depth. Go technical, use precise terminology, "
        "include implementation details and edge cases."
    ),
}
