import asyncio
import random
import logging
from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.models.models import Connection, DBMetric, ConnectionStatusEnum
from app.db.database import AsyncSessionLocal
from app.core.config import settings

logger = logging.getLogger(__name__)


def classify_health(cpu: float, memory: float, connections: int, deadlocks: int) -> str:
    if (cpu > settings.CPU_CRITICAL_THRESHOLD or
            memory > settings.MEMORY_CRITICAL_THRESHOLD or
            deadlocks > settings.DEADLOCK_CRITICAL_THRESHOLD):
        return "Critical"
    elif (cpu > settings.CPU_WARNING_THRESHOLD or
          memory > settings.MEMORY_WARNING_THRESHOLD or
          connections > settings.CONNECTIONS_WARNING_THRESHOLD):
        return "Warning"
    return "Healthy"


async def simulate_metrics(connection: Connection) -> dict:
    """Simulate real metrics for demo. In production, query sys views."""
    # Simulate realistic variation
    base_cpu = random.uniform(10, 95)
    base_mem = random.uniform(20, 90)
    conns = random.randint(5, 150)
    locks = random.randint(0, 20)
    deadlocks = random.randint(0, 5)
    disk = random.uniform(30, 95)

    return {
        "cpu": round(base_cpu, 2),
        "memory": round(base_mem, 2),
        "connections": conns,
        "locks": locks,
        "deadlocks": deadlocks,
        "disk_usage": round(disk, 2),
    }


async def capture_metrics_for_connection(conn: Connection, db: AsyncSession) -> DBMetric:
    try:
        metrics_data = await simulate_metrics(conn)
        metric = DBMetric(db_id=conn.id, **metrics_data)
        db.add(metric)

        # Update connection status
        health = classify_health(
            metrics_data["cpu"], metrics_data["memory"],
            metrics_data["connections"], metrics_data["deadlocks"]
        )
        if health == "Critical":
            conn.status = ConnectionStatusEnum.error
        else:
            conn.status = ConnectionStatusEnum.active
        conn.last_check = datetime.utcnow()

        await db.commit()
        await db.refresh(metric)
        return metric
    except Exception as e:
        logger.error(f"Error capturing metrics for connection {conn.id}: {e}")
        raise


async def run_health_check():
    """Scheduled job: capture metrics for all active connections."""
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(Connection).where(Connection.status != ConnectionStatusEnum.inactive)
        )
        connections = result.scalars().all()
        for conn in connections:
            try:
                await capture_metrics_for_connection(conn, db)
            except Exception as e:
                logger.error(f"Health check failed for {conn.nombre}: {e}")


async def get_latest_metrics(db: AsyncSession, db_id: int) -> list:
    result = await db.execute(
        select(DBMetric)
        .where(DBMetric.db_id == db_id)
        .order_by(DBMetric.capture_time.desc())
        .limit(60)
    )
    return result.scalars().all()


async def get_all_latest_metrics(db: AsyncSession) -> list:
    """Get the most recent metric per connection."""
    subq = (
        select(DBMetric.db_id, func.max(DBMetric.capture_time).label("max_time"))
        .group_by(DBMetric.db_id)
        .subquery()
    )
    result = await db.execute(
        select(DBMetric)
        .join(subq, (DBMetric.db_id == subq.c.db_id) & (DBMetric.capture_time == subq.c.max_time))
    )
    return result.scalars().all()
