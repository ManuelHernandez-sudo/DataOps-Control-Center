from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import get_db
from app.core.security import get_current_user
from app.services.concurrency_service import run_concurrency_simulation, get_tx_stats, get_recent_deadlocks

router = APIRouter()


@router.post("/simulate")
async def simulate_concurrency(
    db_id: int = Query(1),
    num_users: int = Query(100, ge=10, le=500),
    user=Depends(get_current_user)
):
    result = await run_concurrency_simulation(db_id, num_users)
    return result


@router.get("/stats")
async def tx_stats(db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    return await get_tx_stats(db)


@router.get("/deadlocks")
async def recent_deadlocks(
    limit: int = Query(20, le=100),
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user)
):
    deadlocks = await get_recent_deadlocks(db, limit)
    return [
        {"id": d.id, "session": d.session, "operacion": d.operacion,
         "wait_time": d.wait_time, "lock_type": d.lock_type.value,
         "resolved": d.resolved, "inicio": d.inicio}
        for d in deadlocks
    ]
