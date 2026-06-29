"""
Lesson Buffer — stored in Supabase lesson_buffer table.
FIFO eviction when over per-user cap.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from config import settings
from db import get_db
from models import LessonRecord


async def save_lesson(
    user_id: str,
    lesson_text: str,
    source_turn_id: str,
    topic_tags: list[str] | None = None,
) -> LessonRecord:
    record = LessonRecord(
        lesson_id=str(uuid.uuid4()),
        user_id=user_id,
        lesson_text=lesson_text,
        source_turn_id=source_turn_id,
        timestamp=datetime.now(timezone.utc),
        topic_tags=topic_tags or [],
    )
    pool = await get_db()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            insert into lesson_buffer (lesson_id, user_id, lesson_text, source_turn_id, timestamp, topic_tags)
            values ($1,$2,$3,$4,$5,$6)
            """,
            record.lesson_id, user_id, lesson_text, source_turn_id,
            record.timestamp, record.topic_tags,
        )
        # Evict oldest if over cap
        count = await conn.fetchval(
            "select count(*) from lesson_buffer where user_id=$1", user_id
        )
        if count > settings.lesson_buffer_max_per_user:
            await conn.execute(
                """
                delete from lesson_buffer where lesson_id = (
                    select lesson_id from lesson_buffer
                    where user_id=$1 order by timestamp asc limit 1
                )
                """,
                user_id,
            )
    return record


async def get_recent_lessons(user_id: str, limit: int = 5) -> list[LessonRecord]:
    pool = await get_db()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            "select * from lesson_buffer where user_id=$1 order by timestamp desc limit $2",
            user_id, limit,
        )
    return [
        LessonRecord(
            lesson_id=r["lesson_id"],
            user_id=r["user_id"],
            lesson_text=r["lesson_text"],
            source_turn_id=r["source_turn_id"],
            timestamp=r["timestamp"],
            topic_tags=list(r["topic_tags"] or []),
        )
        for r in rows
    ]
