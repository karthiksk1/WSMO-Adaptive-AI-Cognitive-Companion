"""
Response cache — in-memory LRU cache for identical queries.

Caches (user_id, query_hash) → EnrichedResponse for 1 hour.
Saves tokens and speeds up repeated questions.
"""
from __future__ import annotations

import hashlib
import time
from collections import OrderedDict

_CACHE_TTL = 3600  # 1 hour
_CACHE_MAX = 500   # max entries per user

# Structure: {cache_key: (response_dict, timestamp)}
_cache: OrderedDict = OrderedDict()


def _make_key(user_id: str, query: str, persona: str | None, language: str) -> str:
    raw = f"{user_id}|{query.strip().lower()}|{persona}|{language}"
    return hashlib.md5(raw.encode()).hexdigest()


def get_cached(user_id: str, query: str, persona: str | None, language: str) -> dict | None:
    key = _make_key(user_id, query, persona, language)
    entry = _cache.get(key)
    if entry is None:
        return None
    response, ts = entry
    if time.time() - ts > _CACHE_TTL:
        del _cache[key]
        return None
    # Move to end (LRU)
    _cache.move_to_end(key)
    return response


def set_cached(user_id: str, query: str, persona: str | None, language: str, response: dict) -> None:
    key = _make_key(user_id, query, persona, language)
    _cache[key] = (response, time.time())
    _cache.move_to_end(key)
    # Evict oldest if over limit
    while len(_cache) > _CACHE_MAX:
        _cache.popitem(last=False)


def clear_cache(user_id: str | None = None) -> int:
    """Clear cache for a user or all users."""
    if user_id is None:
        count = len(_cache)
        _cache.clear()
        return count
    keys = [k for k in _cache if _cache[k][0].get("_user_id") == user_id]
    for k in keys:
        del _cache[k]
    return len(keys)


def cache_stats() -> dict:
    now = time.time()
    valid = sum(1 for _, (_, ts) in _cache.items() if now - ts <= _CACHE_TTL)
    return {"total_entries": len(_cache), "valid_entries": valid, "ttl_seconds": _CACHE_TTL}
