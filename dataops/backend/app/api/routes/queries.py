from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import get_db
from app.core.security import get_current_user
from app.services.query_service import get_slow_queries, get_top_slow_queries, get_query_stats, seed_query_logs

router = APIRouter()


@router.get("/")
async def list_queries(
    limit: int = Query(50, le=500),
    category: str = Query(None),
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user)
):
    queries = await get_slow_queries(db, limit=limit, category=category)
    return [
        {
            "id": q.id, "query_text": q.query_text[:200],
            "duration_ms": q.duration_ms, "rows_returned": q.rows_returned,
            "index_used": q.index_used, "category": q.category.value,
            "optimized_query": q.optimized_query,
            "optimized_duration_ms": q.optimized_duration_ms,
            "execution_plan": q.execution_plan,
            "created_at": q.created_at,
        }
        for q in queries
    ]


@router.get("/top")
async def top_slow_queries(
    limit: int = Query(10, le=50),
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user)
):
    rows = await get_top_slow_queries(db, limit=limit)
    return [{"query_text": r.query_text[:200], "avg_duration_ms": round(r.avg_duration, 2), "count": r.count} for r in rows]


@router.get("/stats")
async def query_stats(db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    return await get_query_stats(db)


@router.post("/seed")
async def seed_queries(count: int = Query(200, le=1000), db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    await seed_query_logs(db, count=count)
    return {"message": f"{count} query logs generados"}
