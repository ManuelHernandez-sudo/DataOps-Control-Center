from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import get_db
from app.core.security import get_current_user
from app.services.health_service import run_health_check, get_latest_metrics, get_all_latest_metrics, classify_health

router = APIRouter()


@router.post("/run")
async def trigger_health_check(user=Depends(get_current_user)):
    await run_health_check()
    return {"message": "Health check ejecutado"}


@router.get("/status")
async def get_health_status(db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    metrics = await get_all_latest_metrics(db)
    return [
        {
            "db_id": m.db_id,
            "cpu": m.cpu, "memory": m.memory,
            "connections": m.connections, "locks": m.locks,
            "deadlocks": m.deadlocks, "disk_usage": m.disk_usage,
            "capture_time": m.capture_time,
            "health": classify_health(m.cpu, m.memory, m.connections, m.deadlocks),
        }
        for m in metrics
    ]


@router.get("/{db_id}/history")
async def get_metrics_history(db_id: int, db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    metrics = await get_latest_metrics(db, db_id)
    return [
        {"cpu": m.cpu, "memory": m.memory, "connections": m.connections,
         "locks": m.locks, "deadlocks": m.deadlocks, "disk_usage": m.disk_usage,
         "capture_time": m.capture_time}
        for m in metrics
    ]
