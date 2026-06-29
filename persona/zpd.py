"""
Zone of Proximal Development (ZPD) — stored in Supabase user_profiles table.
"""
from __future__ import annotations

from typing import Literal

from db import get_db

ZPDLevel = Literal["beginner", "intermediate", "advanced", "expert"]


async def get_zpd_level(user_id: str) -> ZPDLevel:
    pool = await get_db()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "select mastery_score from user_profiles where user_id=$1", user_id
        )
    score: float = float((row or {}).get("mastery_score") or 0.0)

    if score < 25:
        return "beginner"
    elif score < 50:
        return "intermediate"
    elif score < 75:
        return "advanced"
    return "expert"


async def update_mastery(user_id: str, delta: float) -> None:
    pool = await get_db()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "select mastery_score from user_profiles where user_id=$1", user_id
        )
        current = float((row or {}).get("mastery_score") or 0.0)
        new_score = max(0.0, min(100.0, current + delta))
        await conn.execute(
            """
            insert into user_profiles (user_id, mastery_score)
            values ($1, $2)
            on conflict (user_id) do update set mastery_score=$2, updated_at=now()
            """,
            user_id, new_score,
        )
