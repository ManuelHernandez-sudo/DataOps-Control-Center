import random
import asyncio
import logging
from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from app.models.models import ReplicationStatus
from app.db.database import AsyncSessionLocal

logger = logging.getLogger(__name__)


def get_lag_status(lag_seconds: float) -> str:
    if lag_seconds <= 3:
        return "Aceptable"
    elif lag_seconds <= 8:
        return "Advertencia"
    return "Crítico"


async def capture_replication_lag(db_id: int = None) -> dict:
    """Simulate or measure actual replication lag."""
    # Try real PostgreSQL replication query first
    try:
        import asyncpg
        conn = await asyncpg.connect(
            host="postgres_primary", port=5432,
            database="dataops_primary", user="dataops", password="dataops_pass"
        )
        row = await conn.fetchrow(
            "SELECT extract(epoch FROM (now() - pg_last_xact_replay_timestamp()))::float AS lag"
        )
        await conn.close()
        lag = float(row["lag"]) if row and row["lag"] else random.uniform(1, 25)
    except Exception:
        # Simulate 3 load scenarios
        scenario = random.choices(
            ["normal", "medium", "high"], weights=[60, 30, 10]
        )[0]
        lag = {"normal": random.uniform(1, 3), "medium": random.uniform(3, 7), "high": random.uniform(10, 25)}[scenario]

    status = get_lag_status(lag)

    async with AsyncSessionLocal() as db:
        rep = ReplicationStatus(
            primary_db_id=db_id,
            lag_seconds=round(lag, 2),
            lag_status=status,
            bytes_sent=random.randint(100000, 10000000),
            bytes_remaining=random.randint(0, 1000000),
        )
        db.add(rep)
        await db.commit()

    return {"lag_seconds": round(lag, 2), "status": status, "captured_at": datetime.utcnow().isoformat()}


async def get_replication_history(db: AsyncSession, limit: int = 100):
    result = await db.execute(
        select(ReplicationStatus)
        .order_by(desc(ReplicationStatus.captured_at))
        .limit(limit)
    )
    return result.scalars().all()


async def get_current_lag(db: AsyncSession):
    result = await db.execute(
        select(ReplicationStatus)
        .order_by(desc(ReplicationStatus.captured_at))
        .limit(1)
    )
    return result.scalar_one_or_none()
