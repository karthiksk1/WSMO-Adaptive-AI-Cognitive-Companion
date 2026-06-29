"""
Async database client for Supabase (PostgreSQL via asyncpg).

Usage
-----
    from db import get_db, close_db

get_db() returns an asyncpg connection pool. All queries use plain SQL.
"""
from __future__ import annotations

import logging
import ssl

import asyncpg

from config import settings

logger = logging.getLogger(__name__)
_pool: asyncpg.Pool | None = None
_pool_failed: bool = False  # don't retry a permanently broken pool

# SSL context — encrypt but skip cert verification (Supabase pooler)
_ssl_ctx = ssl.create_default_context()
_ssl_ctx.check_hostname = False
_ssl_ctx.verify_mode = ssl.CERT_NONE


async def get_db() -> asyncpg.Pool:
    """Return (or lazily create) the shared asyncpg connection pool."""
    global _pool, _pool_failed
    if _pool is not None:
        return _pool
    if _pool_failed:
        raise RuntimeError("Database pool previously failed to initialise — check DB credentials/connectivity")
    try:
        _pool = await asyncpg.create_pool(
            dsn=settings.supabase_db_url,
            min_size=1,
            max_size=10,
            command_timeout=30,
            timeout=10,
            ssl=_ssl_ctx,
            statement_cache_size=0,  # required for Supabase pooler (pgbouncer)
        )
        logger.info("Database pool created successfully")
    except Exception as e:
        _pool_failed = True
        logger.error("Failed to connect to database: %s", e)
        raise
    return _pool


async def close_db() -> None:
    """Gracefully close the connection pool (call on app shutdown)."""
    global _pool, _pool_failed
    if _pool is not None:
        await _pool.close()
        _pool = None
    _pool_failed = False


async def reset_db() -> None:
    """Reset pool — useful in tests."""
    await close_db()
