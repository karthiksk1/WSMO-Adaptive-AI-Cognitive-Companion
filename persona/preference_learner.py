"""
Implicit Preference Learner — stored in Supabase user_profiles.preferences (JSONB).
"""
from __future__ import annotations

import json
from datetime import datetime, timezone

from db import get_db
from models import UserPreferenceProfile


async def get_preferences(user_id: str) -> UserPreferenceProfile:
    pool = await get_db()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "select preferences from user_profiles where user_id=$1", user_id
        )
    if row and row["preferences"]:
        data = row["preferences"]
        if isinstance(data, str):
            data = json.loads(data)
        return UserPreferenceProfile(**data)
    return UserPreferenceProfile()


async def update_preferences(
    user_id: str,
    message: str,
    topics: list[str],
    feedback_positive: bool | None = None,
) -> None:
    prefs = await get_preferences(user_id)

    alpha = 0.1
    prefs.avg_message_length = (1 - alpha) * prefs.avg_message_length + alpha * len(message)
    combined = list(dict.fromkeys(topics + prefs.top_topics))[:10]
    prefs.top_topics = combined

    if feedback_positive is not None:
        signal = 1.0 if feedback_positive else 0.0
        prefs.feedback_positive_rate = (1 - alpha) * prefs.feedback_positive_rate + alpha * signal

    prefs.updated_at = datetime.now(timezone.utc)

    pool = await get_db()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            insert into user_profiles (user_id, preferences)
            values ($1, $2::jsonb)
            on conflict (user_id) do update
            set preferences=$2::jsonb, updated_at=now()
            """,
            user_id, json.dumps(prefs.model_dump(mode="json")),
        )
