from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import get_db
from app.core.security import get_current_user
from app.services.health_service import get_all_latest_metrics

router = APIRouter()


@router.get("/overview")
async def metrics_overview(db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    metrics = await get_all_latest_metrics(db)
    if not metrics:
        return {"avg_cpu": 0, "avg_memory": 0, "total_connections": 0, "total_deadlocks": 0}
    avg_cpu = sum(m.cpu for m in metrics) / len(metrics)
    avg_mem = sum(m.memory for m in metrics) / len(metrics)
    total_conn = sum(m.connections for m in metrics)
    total_dl = sum(m.deadlocks for m in metrics)
    return {
        "avg_cpu": round(avg_cpu, 2),
        "avg_memory": round(avg_mem, 2),
        "total_connections": total_conn,
        "total_deadlocks": total_dl,
        "db_count": len(metrics),
    }
