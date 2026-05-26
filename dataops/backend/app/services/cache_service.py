import json
import time
import hashlib
import logging
import redis.asyncio as aioredis
from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.models.models import CacheMetric
from app.core.config import settings
from app.db.database import AsyncSessionLocal

logger = logging.getLogger(__name__)

_redis: aioredis.Redis | None = None


async def get_redis() -> aioredis.Redis:
    global _redis
    if _redis is None:
        _redis = await aioredis.from_url(settings.REDIS_URL, decode_responses=True)
    return _redis


def make_cache_key(query: str, params: dict = None) -> str:
    raw = query + str(params or {})
    return "dataops:query:" + hashlib.md5(raw.encode()).hexdigest()


async def cached_query(query_func, cache_key: str, ttl: int = None):
    """Execute query with Redis cache. Returns (result, hit: bool, duration_ms: float)."""
    ttl = ttl or settings.CACHE_TTL
    r = await get_redis()
    start = time.perf_counter()

    cached = await r.get(cache_key)
    if cached:
        duration_ms = (time.perf_counter() - start) * 1000
        await _log_cache_metric(cache_key, hit=True, duration_ms=duration_ms, source="cache")
        return json.loads(cached), True, round(duration_ms, 2)

    result = await query_func()
    duration_ms = (time.perf_counter() - start) * 1000

    # Serialize to JSON
    if hasattr(result, "__iter__") and not isinstance(result, (str, dict)):
        serializable = [r.__dict__ if hasattr(r, "__dict__") else r for r in result]
        # Remove SQLAlchemy state
        for item in serializable:
            if isinstance(item, dict):
                item.pop("_sa_instance_state", None)
        await r.setex(cache_key, ttl, json.dumps(serializable, default=str))
    else:
        await r.setex(cache_key, ttl, json.dumps(result, default=str))

    await _log_cache_metric(cache_key, hit=False, duration_ms=duration_ms, source="db")
    return result, False, round(duration_ms, 2)


async def invalidate_cache(pattern: str = "dataops:query:*"):
    r = await get_redis()
    keys = await r.keys(pattern)
    if keys:
        await r.delete(*keys)
    return {"invalidated_keys": len(keys)}


async def _log_cache_metric(key: str, hit: bool, duration_ms: float, source: str):
    try:
        async with AsyncSessionLocal() as db:
            metric = CacheMetric(
                cache_key=key[:500],
                hit=hit,
                duration_ms=duration_ms,
                source=source,
            )
            db.add(metric)
            await db.commit()
    except Exception as e:
        logger.warning(f"Could not log cache metric: {e}")


async def get_cache_stats(db: AsyncSession) -> dict:
    result = await db.execute(
        select(CacheMetric.hit, func.count().label("count"),
               func.avg(CacheMetric.duration_ms).label("avg_ms"))
        .group_by(CacheMetric.hit)
    )
    rows = result.all()
    hits = next((r.count for r in rows if r.hit), 0)
    misses = next((r.count for r in rows if not r.hit), 0)
    avg_cache_ms = next((r.avg_ms for r in rows if r.hit), 0) or 0
    avg_db_ms = next((r.avg_ms for r in rows if not r.hit), 0) or 0
    total = hits + misses
    return {
        "hits": hits,
        "misses": misses,
        "total": total,
        "hit_ratio": round(hits / total * 100, 2) if total else 0,
        "avg_cache_ms": round(avg_cache_ms, 2),
        "avg_db_ms": round(avg_db_ms, 2),
        "speedup": round(avg_db_ms / avg_cache_ms, 1) if avg_cache_ms > 0 else 0,
    }


async def get_redis_info() -> dict:
    try:
        r = await get_redis()
        info = await r.info()
        return {
            "used_memory_human": info.get("used_memory_human", "N/A"),
            "connected_clients": info.get("connected_clients", 0),
            "total_commands_processed": info.get("total_commands_processed", 0),
            "keyspace_hits": info.get("keyspace_hits", 0),
            "keyspace_misses": info.get("keyspace_misses", 0),
            "uptime_in_seconds": info.get("uptime_in_seconds", 0),
        }
    except Exception as e:
        return {"error": str(e)}
