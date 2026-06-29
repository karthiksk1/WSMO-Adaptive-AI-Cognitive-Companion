"""
Graph Memory — entity/relationship triples stored in Supabase (graph_memory table).
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from db import get_db
from models import MemoryNode


async def store_node(
    user_id: str,
    entity: str,
    relation: str | None = None,
    target: str | None = None,
    source_turn_id: str | None = None,
) -> MemoryNode:
    node = MemoryNode(
        memory_id=str(uuid.uuid4()),
        user_id=user_id,
        type="edge" if relation else "node",
        entity=entity,
        relation=relation,
        target=target,
        source_turn_id=source_turn_id,
    )
    pool = await get_db()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            insert into graph_memory
                (memory_id, user_id, type, entity, relation, target, source_turn_id)
            values ($1,$2,$3,$4,$5,$6,$7)
            on conflict (user_id, entity, relation, target) do update
            set decay_score = 1.0, is_stale = false,
                last_reinforced_at = now()
            """,
            node.memory_id, user_id, node.type, entity, relation, target, source_turn_id,
        )
    return node


async def query_nodes(user_id: str, entity: str, limit: int = 10) -> list[MemoryNode]:
    pool = await get_db()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            select * from graph_memory
            where user_id = $1
              and is_stale = false
              and (entity ilike $2 or target ilike $2)
            limit $3
            """,
            user_id, f"%{entity}%", limit,
        )
    return [_row_to_node(r) for r in rows]


def _row_to_node(row) -> MemoryNode:
    return MemoryNode(
        memory_id=row["memory_id"],
        user_id=row["user_id"],
        type=row["type"],
        entity=row["entity"],
        relation=row["relation"],
        target=row["target"],
        decay_score=row["decay_score"],
        stability_factor=row["stability_factor"],
        is_stale=row["is_stale"],
        created_at=row["created_at"],
        last_reinforced_at=row["last_reinforced_at"],
        source_turn_id=row["source_turn_id"],
    )
