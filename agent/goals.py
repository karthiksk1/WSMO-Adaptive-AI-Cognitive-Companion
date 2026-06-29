"""
Goal Tracking — extracts goals from user messages, stores with deadline/status.
Checks in proactively in future sessions.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone

from db import get_db
from llm.backend import get_llm_backend


async def extract_and_save_goal(user_id: str, message: str, turn_id: str) -> dict | None:
    """Use LLM to extract a goal from the message. Returns goal dict or None."""
    prompt = f"""Analyze this message and determine if the user has stated a goal, task, or deadline.
If yes, extract it. If no goal is present, return null.

Message: "{message}"

Return ONLY valid JSON in this exact format (or the word null):
{{"goal": "description", "deadline": "YYYY-MM-DD or null", "topic": "subject area"}}"""

    try:
        backend = get_llm_backend()
        resp = await backend.generate([
            {"role": "system", "content": "You extract goals from messages. Return only JSON or null."},
            {"role": "user", "content": prompt},
        ], max_tokens=100)

        text = resp.text.strip()
        if text.lower() == "null" or not text.startswith("{"):
            return None

        import re
        match = re.search(r"\{[^}]+\}", text)
        if not match:
            return None

        data = json.loads(match.group())
        if not data.get("goal"):
            return None

        pool = await get_db()
        async with pool.acquire() as conn:
            await conn.execute(
                """
                insert into goals (user_id, goal_text, deadline, topic, status, source_turn_id, created_at)
                values ($1,$2,$3,$4,'active',$5,now())
                """,
                user_id,
                data["goal"],
                data.get("deadline"),
                data.get("topic", "general"),
                turn_id,
            )
        return data
    except Exception:
        return None


async def get_active_goals(user_id: str) -> list[dict]:
    """Return active goals for user."""
    pool = await get_db()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            "select * from goals where user_id=$1 and status='active' order by created_at desc limit 10",
            user_id,
        )
    return [dict(r) for r in rows]


async def check_overdue_goals(user_id: str) -> list[dict]:
    """Return goals past their deadline."""
    pool = await get_db()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """select * from goals where user_id=$1 and status='active'
               and deadline is not null and deadline::date < current_date""",
            user_id,
        )
    return [dict(r) for r in rows]
