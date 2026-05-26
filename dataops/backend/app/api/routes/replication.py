from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import get_db
from app.core.security import get_current_user
from app.services.replication_service import capture_replication_lag, get_replication_history, get_current_lag

router = APIRouter()


@router.get("/current")
async def current_lag(db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    lag = await get_current_lag(db)
    if not lag:
        captured = await capture_replication_lag()
        return captured
    return {"lag_seconds": lag.lag_seconds, "status": lag.lag_status, "captured_at": lag.captured_at}


@router.post("/measure")
async def measure_lag(db_id: int = Query(1), user=Depends(get_current_user)):
    return await capture_replication_lag(db_id)


@router.get("/history")
async def lag_history(
    limit: int = Query(100, le=500),
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user)
):
    history = await get_replication_history(db, limit)
    return [
        {"lag_seconds": r.lag_seconds, "lag_status": r.lag_status,
         "captured_at": r.captured_at, "is_active": r.is_active}
        for r in history
    ]


@router.get("/cap-analysis")
async def cap_analysis(user=Depends(get_current_user)):
    return {
        "theorem": "CAP Theorem Analysis",
        "architecture": "Primary-Replica PostgreSQL",
        "consistency": {
            "level": "Eventual",
            "description": "La réplica puede estar momentáneamente desincronizada (lag). Las lecturas en réplica pueden devolver datos ligeramente desactualizados.",
            "trade_off": "Se sacrifica consistencia fuerte por disponibilidad de lectura"
        },
        "availability": {
            "level": "High",
            "description": "La réplica de solo lectura permite que las consultas de lectura continúen incluso si el primario está bajo carga alta.",
            "trade_off": "Si el primario falla, las escrituras no están disponibles hasta que se promueva la réplica"
        },
        "partition_tolerance": {
            "level": "Moderate",
            "description": "Con replicación asíncrona, se tolera una partición de red temporal, pero puede resultar en pérdida de datos no replicados (RPO > 0).",
            "trade_off": "Posible pérdida de transacciones no replicadas en caso de fallo catastrófico"
        },
        "chosen_tradeoff": "CP con disponibilidad de lectura mejorada (AP para lecturas, CP para escrituras)",
        "justification": "Para un sistema de monitoreo, la disponibilidad de lectura es crítica (dashboards siempre disponibles), mientras que la consistencia de escritura es importante para los registros de auditoría. El lag aceptable es ≤ 5 segundos para carga normal."
    }
