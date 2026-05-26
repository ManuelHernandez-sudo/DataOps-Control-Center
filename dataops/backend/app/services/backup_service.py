import os
import hashlib
import asyncio
import aiofiles
import logging
import json
from datetime import datetime, timedelta
from pathlib import Path
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from app.models.models import BackupHistory, BackupTypeEnum, BackupStatusEnum
from app.core.config import settings

logger = logging.getLogger(__name__)
BACKUP_DIR = Path(settings.BACKUP_PATH)
BACKUP_DIR.mkdir(parents=True, exist_ok=True)


def _compute_hashes(content: bytes) -> tuple:
    md5 = hashlib.md5(content).hexdigest()
    sha256 = hashlib.sha256(content).hexdigest()
    return md5, sha256


async def _simulate_backup_file(db_id: int, backup_type: str, restore_point: str) -> tuple:
    """Simulate creating a backup file."""
    filename = f"backup_{backup_type}_{db_id}_{restore_point}_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.bak"
    filepath = BACKUP_DIR / filename
    # Simulate backup data
    content = json.dumps({
        "backup_type": backup_type,
        "db_id": db_id,
        "restore_point": restore_point,
        "timestamp": datetime.utcnow().isoformat(),
        "tables": ["users", "orders", "products", "transactions"],
        "rows": {"users": 1500, "orders": 45000, "products": 800, "transactions": 120000},
    }).encode()
    async with aiofiles.open(filepath, "wb") as f:
        await f.write(content)
    size_mb = len(content) / (1024 * 1024)
    md5, sha256 = _compute_hashes(content)
    return str(filepath), round(size_mb, 4), md5, sha256


async def _upload_to_cloud(filepath: str, md5: str) -> str | None:
    """Upload backup to AWS S3 or Azure Blob Storage."""
    filename = Path(filepath).name
    # Try AWS S3
    if settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY:
        try:
            import boto3
            from botocore.exceptions import ClientError
            s3 = boto3.client(
                "s3",
                aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
                aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
                region_name=settings.AWS_REGION,
            )
            s3.upload_file(filepath, settings.AWS_BUCKET_NAME, f"backups/{filename}")
            url = f"https://{settings.AWS_BUCKET_NAME}.s3.{settings.AWS_REGION}.amazonaws.com/backups/{filename}"
            logger.info(f"Backup uploaded to S3: {url}")
            return url
        except Exception as e:
            logger.warning(f"S3 upload failed: {e}")

    # Try Azure
    if settings.AZURE_CONNECTION_STRING:
        try:
            from azure.storage.blob import BlobServiceClient
            client = BlobServiceClient.from_connection_string(settings.AZURE_CONNECTION_STRING)
            blob_client = client.get_blob_client(container=settings.AZURE_CONTAINER_NAME, blob=f"backups/{filename}")
            async with aiofiles.open(filepath, "rb") as f:
                data = await f.read()
            blob_client.upload_blob(data, overwrite=True)
            url = f"https://{blob_client.account_name}.blob.core.windows.net/{settings.AZURE_CONTAINER_NAME}/backups/{filename}"
            logger.info(f"Backup uploaded to Azure: {url}")
            return url
        except Exception as e:
            logger.warning(f"Azure upload failed: {e}")

    return None


async def create_backup(db: AsyncSession, db_id: int, backup_type: BackupTypeEnum,
                        restore_point: str = None, parent_id: int = None) -> BackupHistory:
    start = datetime.utcnow()
    restore_point = restore_point or f"rp_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}"

    backup = BackupHistory(
        db_id=db_id,
        tipo=backup_type,
        status=BackupStatusEnum.running,
        restore_point=restore_point,
        parent_backup_id=parent_id,
    )
    db.add(backup)
    await db.commit()
    await db.refresh(backup)

    try:
        await asyncio.sleep(0.5)  # Simulate work
        filepath, size_mb, md5, sha256 = await _simulate_backup_file(db_id, backup_type.value, restore_point)
        cloud_url = await _upload_to_cloud(filepath, md5)

        end = datetime.utcnow()
        duration = (end - start).total_seconds()

        # Check SLA compliance
        rpo_met = duration / 60 <= settings.RPO_TARGET_MINUTES
        backup.status = BackupStatusEnum.success
        backup.size_mb = size_mb
        backup.duration_seconds = round(duration, 2)
        backup.file_path = filepath
        backup.cloud_url = cloud_url
        backup.hash_md5 = md5
        backup.hash_sha256 = sha256
        backup.completed_at = end
        backup.sla_met = rpo_met
        backup.rpo_minutes = round(duration / 60, 2)
        backup.rto_minutes = round(settings.RTO_TARGET_MINUTES, 2)

    except Exception as e:
        backup.status = BackupStatusEnum.failed
        backup.error_message = str(e)
        logger.error(f"Backup failed: {e}")

    await db.commit()
    await db.refresh(backup)
    return backup


async def restore_snapshot(db: AsyncSession, backup_id: int) -> dict:
    result = await db.execute(select(BackupHistory).where(BackupHistory.id == backup_id))
    backup = result.scalar_one_or_none()
    if not backup:
        return {"success": False, "error": "Backup not found"}

    # Simulate restore
    await asyncio.sleep(1.0)
    return {
        "success": True,
        "backup_id": backup_id,
        "restore_point": backup.restore_point,
        "tipo": backup.tipo.value,
        "restored_at": datetime.utcnow().isoformat(),
        "rto_seconds": 45 * 60,  # Target RTO
        "message": f"Snapshot '{backup.restore_point}' restaurado exitosamente",
    }


async def get_backup_history(db: AsyncSession, db_id: int = None, limit: int = 50):
    q = select(BackupHistory).order_by(desc(BackupHistory.created_at))
    if db_id:
        q = q.where(BackupHistory.db_id == db_id)
    q = q.limit(limit)
    result = await db.execute(q)
    return result.scalars().all()


async def get_backup_sla_stats(db: AsyncSession) -> dict:
    from sqlalchemy import func
    result = await db.execute(
        select(
            func.count().label("total"),
            func.sum(BackupHistory.sla_met.cast(db.bind.dialect.type_descriptor(
                __import__('sqlalchemy').Integer))).label("met")
        ).select_from(BackupHistory).where(BackupHistory.status == BackupStatusEnum.success)
    )
    row = result.first()
    total = row.total or 0
    met = row.met or 0
    return {
        "total_backups": total,
        "sla_met": met,
        "sla_pct": round(met / total * 100, 2) if total else 0,
        "rpo_target_min": settings.RPO_TARGET_MINUTES,
        "rto_target_min": settings.RTO_TARGET_MINUTES,
    }
