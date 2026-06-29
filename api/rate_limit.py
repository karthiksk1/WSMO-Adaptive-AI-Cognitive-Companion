"""
Rate limiter — Redis sliding window when REDIS_URL is set, in-memory fallback otherwise.
Set REDIS_URL='' in .env to skip Redis entirely (fine for dev/single-process).
"""
from __future__ import annotations

import time
from collections import defaultdict, deque

from fastapi import HTTPException, status

from config import settings

# ── In-memory fallback ────────────────────────────────────────────────────────
_memory_store: dict[str, deque] = defaultdict(deque)


def _check_memory(user_id: str) -> None:
    now = time.time()
    window = 60.0
    q = _memory_store[user_id]
    while q and q[0] < now - window:
        q.popleft()
    if len(q) >= settings.rate_limit_requests_per_minute:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded: {settings.rate_limit_requests_per_minute} req/min",
        )
    q.append(now)


# ── Redis path ────────────────────────────────────────────────────────────────
_redis_client = None


def _get_redis():
    global _redis_client
    if _redis_client is None:
        import redis.asyncio as aioredis
        _redis_client = aioredis.from_url(settings.redis_url, decode_responses=True)
    return _redis_client


async def _check_redis(user_id: str) -> None:
    r = _get_redis()
    now = time.time()
    key = f"rate:{user_id}"
    window = 60

    pipe = r.pipeline()
    pipe.zremrangebyscore(key, 0, now - window)
    pipe.zadd(key, {str(now): now})
    pipe.zcard(key)
    pipe.expire(key, window)
    results = await pipe.execute()

    if results[2] > settings.rate_limit_requests_per_minute:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded: {settings.rate_limit_requests_per_minute} req/min",
        )


# ── Public entry point ────────────────────────────────────────────────────────
async def check_rate_limit(user_id: str) -> None:
    if settings.redis_url:
        await _check_redis(user_id)
    else:
        _check_memory(user_id)
