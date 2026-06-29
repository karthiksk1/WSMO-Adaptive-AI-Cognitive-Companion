"""
Ebbinghaus Decay Engine — runs against Supabase graph_memory table.

Decay formula: R = e^(-t / S)
"""
from __future__ import annotations

import math
from datetime import datetime, timezone

from config import settings
from db import get_db


async def run_decay_pass() -> int:
    pool = await get_db()
    updated = 0
    now = datetime.now(timezone.utc)

    async with pool.acquire() as conn:
        rows = await conn.fetch(
            "select memory_id, last_reinforced_at, created_at, stability_factor from graph_memory where is_stale = false"
        )
        for row in rows:
            last = row["last_reinforced_at"] or row["created_at"]
            if last is None:
                continue
            if last.tzinfo is None:
                last = last.replace(tzinfo=timezone.utc)

            hours_elapsed = (now - last).total_seconds() / 3600
            stability = row["stability_factor"] or 2.0
            retention = math.exp(-hours_elapsed / max(stability, 0.1))
            is_stale = retention < settings.decay_stale_threshold

            await conn.execute(
                "update graph_memory set decay_score=$1, is_stale=$2 where memory_id=$3",
                round(retention, 4), is_stale, row["memory_id"],
            )
            updated += 1

    return updated


async def reinforce(memory_id: str) -> None:
    pool = await get_db()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            update graph_memory
            set last_reinforced_at = now(),
                decay_score = 1.0,
                is_stale = false,
                stability_factor = stability_factor + 0.5
            where memory_id = $1
            """,
            memory_id,
        )
