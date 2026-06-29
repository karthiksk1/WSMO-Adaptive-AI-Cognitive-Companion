"""
Persona Archetype Matcher — stored in Supabase user_profiles table.
"""
from __future__ import annotations

from typing import Literal

from db import get_db

Archetype = Literal["explorer", "achiever", "analyst", "creator"]

_ARCHETYPE_CUES: dict[str, list[str]] = {
    "explorer": ["what if", "curious", "wonder", "explore", "discover", "why"],
    "achiever": ["how to", "best way", "fastest", "optimize", "goal", "achieve"],
    "analyst": ["explain", "compare", "difference", "pros", "cons", "analysis", "data"],
    "creator": ["build", "create", "design", "make", "write", "generate", "code"],
}


def _score(text: str) -> Archetype:
    lower = text.lower()
    scores: dict[str, int] = {k: 0 for k in _ARCHETYPE_CUES}
    for archetype, cues in _ARCHETYPE_CUES.items():
        for cue in cues:
            if cue in lower:
                scores[archetype] += 1
    return max(scores, key=lambda k: scores[k])  # type: ignore[return-value]


async def match_archetype(user_id: str, first_message: str) -> Archetype:
    pool = await get_db()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "select archetype from user_profiles where user_id=$1", user_id
        )
        if row and row["archetype"]:
            return row["archetype"]

        archetype = _score(first_message)
        await conn.execute(
            """
            insert into user_profiles (user_id, archetype)
            values ($1, $2)
            on conflict (user_id) do update set archetype=$2
            """,
            user_id, archetype,
        )
        return archetype
