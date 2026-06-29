"""
Working Memory — sliding window of recent conversation turns.
Stored in Supabase (working_memory table) as a JSONB array per session.
"""
from __future__ import annotations

import json

import tiktoken

from config import settings
from db import get_db

_enc = tiktoken.get_encoding("cl100k_base")


def _count_tokens(text: str) -> int:
    return len(_enc.encode(text))


async def append_turn(session_id: str, role: str, content: str) -> None:
    pool = await get_db()
    async with pool.acquire() as conn:
        # Upsert session row, then append turn
        await conn.execute(
            """
            insert into working_memory (session_id, turns)
            values ($1, $2::jsonb)
            on conflict (session_id) do update
            set turns = working_memory.turns || $2::jsonb,
                updated_at = now()
            """,
            session_id,
            json.dumps([{"role": role, "content": content}]),
        )
    await _trim(session_id)


async def get_turns(session_id: str) -> list[dict]:
    pool = await get_db()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "select turns from working_memory where session_id = $1", session_id
        )
    if row is None:
        return []
    turns = row["turns"]
    return turns if isinstance(turns, list) else json.loads(turns)


async def _trim(session_id: str) -> None:
    turns = await get_turns(session_id)
    total = sum(_count_tokens(t["content"]) for t in turns)
    while total > settings.working_memory_max_tokens and turns:
        removed = turns.pop(0)
        total -= _count_tokens(removed["content"])

    pool = await get_db()
    async with pool.acquire() as conn:
        await conn.execute(
            "update working_memory set turns = $1::jsonb, updated_at = now() where session_id = $2",
            json.dumps(turns),
            session_id,
        )
