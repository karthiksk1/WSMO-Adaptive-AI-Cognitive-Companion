"""
Proactive Inner Thoughts Engine.

Every 3 turns, silently checks if the AI has something useful to proactively offer.
Returns a suggestion string or None.
"""
from __future__ import annotations

from llm.backend import get_llm_backend


async def check_proactive_suggestion(
    history: list[dict],
    user_id: str,
) -> str | None:
    """
    Runs every 3 turns. Returns a proactive suggestion or None.
    history: list of {role, content} dicts
    """
    if len(history) < 3:
        return None

    # Only run every 3 turns
    if len(history) % 3 != 0:
        return None

    # Build a summary of recent turns
    recent = history[-6:]  # last 3 exchanges
    convo_summary = "\n".join(
        f"{t['role'].upper()}: {t['content'][:200]}" for t in recent
    )

    prompt = f"""You are an AI assistant reviewing a conversation to decide if you should proactively help.

Recent conversation:
{convo_summary}

Should you proactively offer something useful RIGHT NOW that the user hasn't asked for yet?
Think: related resources, potential next steps, warnings, or helpful context.

If YES: respond with ONE short, helpful suggestion (max 20 words). Start with "💡"
If NO: respond with exactly the word "null"

Your response:"""

    try:
        backend = get_llm_backend()
        resp = await backend.generate([
            {"role": "user", "content": prompt}
        ], max_tokens=60)

        text = resp.text.strip()
        if text.lower() == "null" or not text.startswith("💡"):
            return None
        return text
    except Exception:
        return None
