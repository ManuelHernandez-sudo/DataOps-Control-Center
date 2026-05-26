from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import get_db
from app.core.security import get_current_user
from app.services.backup_service import create_backup, restore_snapshot, get_backup_history, get_backup_sla_stats
from app.models.models import BackupTypeEnum

router = APIRouter()


@router.post("/run")
async def run_backup(
    db_id: int = Query(1),
    tipo: BackupTypeEnum = Query(BackupTypeEnum.full),
    restore_point: str = Query(None),
    parent_id: int = Query(None),
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user)
):
    backup = await create_backup(db, db_id, tipo, restore_point, parent_id)
    return {
        "id": backup.id, "tipo": backup.tipo.value, "status": backup.status.value,
        "size_mb": backup.size_mb, "duration_seconds": backup.duration_seconds,
        "restore_point": backup.restore_point, "cloud_url": backup.cloud_url,
        "hash_md5": backup.hash_md5, "sla_met": backup.sla_met,
        "rpo_minutes": backup.rpo_minutes,
    }


@router.post("/snapshot")
async def create_snapshot(
    db_id: int = Query(1),
    name: str = Query("PRE_DEPLOY"),
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user)
):
    backup = await create_backup(db, db_id, BackupTypeEnum.snapshot, restore_point=name)
    return {"id": backup.id, "restore_point": backup.restore_point, "status": backup.status.value}


@router.post("/restore/{backup_id}")
async def restore(backup_id: int, db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    return await restore_snapshot(db, backup_id)


@router.get("/history")
async def backup_history(
    db_id: int = Query(None),
    limit: int = Query(50, le=200),
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user)
):
    history = await get_backup_history(db, db_id, limit)
    return [
        {
            "id": b.id, "db_id": b.db_id, "tipo": b.tipo.value, "status": b.status.value,
            "size_mb": b.size_mb, "duration_seconds": b.duration_seconds,
            "restore_point": b.restore_point, "cloud_url": b.cloud_url,
            "sla_met": b.sla_met, "rpo_minutes": b.rpo_minutes,
            "created_at": b.created_at, "completed_at": b.completed_at,
        }
        for b in history
    ]


@router.get("/sla")
async def backup_sla(db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    return await get_backup_sla_stats(db)


@router.post("/demo-chain")
async def demo_backup_chain(
    db_id: int = Query(1),
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user)
):
    """Demonstrate FULL → DIFF → INC chain."""
    full = await create_backup(db, db_id, BackupTypeEnum.full, "FULL_BASE")
    diff = await create_backup(db, db_id, BackupTypeEnum.differential, "DIFF_01", parent_id=full.id)
    inc = await create_backup(db, db_id, BackupTypeEnum.incremental, "INC_01", parent_id=diff.id)
    return {
        "chain": [
            {"type": "FULL", "id": full.id, "restore_point": full.restore_point},
            {"type": "DIFF", "id": diff.id, "restore_point": diff.restore_point, "parent": full.id},
            {"type": "INC", "id": inc.id, "restore_point": inc.restore_point, "parent": diff.id},
        ],
        "message": "Cadena FULL → DIFF → INC completada"
    }
