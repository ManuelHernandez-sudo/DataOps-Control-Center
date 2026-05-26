from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import get_db
from app.core.security import get_current_user
from app.services.cache_service import get_cache_stats, get_redis_info, invalidate_cache, cached_query, make_cache_key
from app.services.query_service import get_slow_queries

router = APIRouter()


@router.get("/stats")
async def cache_stats(db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    stats = await get_cache_stats(db)
    redis_info = await get_redis_info()
    return {**stats, "redis": redis_info}


@router.post("/invalidate")
async def invalidate(pattern: str = Query("dataops:query:*"), user=Depends(get_current_user)):
    return await invalidate_cache(pattern)


@router.get("/demo")
async def cache_demo(db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    """Demonstrate cache hit vs miss with timing comparison."""
    key = make_cache_key("slow_queries_top50")

    # First call: cache miss
    result_miss, hit_miss, time_miss = await cached_query(
        lambda: get_slow_queries(db, limit=50),
        key, ttl=60
    )

    # Second call: cache hit
    result_hit, hit_hit, time_hit = await cached_query(
        lambda: get_slow_queries(db, limit=50),
        key, ttl=60
    )

    return {
        "first_call": {"cache_hit": hit_miss, "duration_ms": time_miss, "source": "database"},
        "second_call": {"cache_hit": hit_hit, "duration_ms": time_hit, "source": "cache"},
        "speedup": f"{round(time_miss / time_hit, 1)}x faster" if time_hit > 0 else "N/A",
        "message": "Cache funcionando correctamente",
    }
