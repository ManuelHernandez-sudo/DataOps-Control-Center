import asyncio
import random
import uuid
import logging
from datetime import datetime, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.models.models import TxLog, LockTypeEnum
from app.db.database import AsyncSessionLocal

logger = logging.getLogger(__name__)
OPERATIONS = ["INSERT", "UPDATE", "DELETE", "SELECT"]


async def simulate_single_transaction(db_id: int, session_id: str) -> dict:
    """Simulate a single transaction with possible deadlock."""
    operacion = random.choice(OPERATIONS)
    wait_time = random.uniform(0, 500)
    duration = random.uniform(5, 2000)

    # 5% chance of deadlock
    lock_type = random.choices(
        [LockTypeEnum.shared, LockTypeEnum.exclusive, LockTypeEnum.deadlock, LockTypeEnum.timeout],
        weights=[50, 35, 5, 10]
    )[0]

    inicio = datetime.utcnow()
    await asyncio.sleep(duration / 1000)  # simulate work
    fin = datetime.utcnow()

    return {
        "db_id": db_id,
        "session": session_id,
        "operacion": operacion,
        "inicio": inicio,
        "fin": fin,
        "wait_time": round(wait_time, 2),
        "lock_type": lock_type,
        "resolved": lock_type == LockTypeEnum.deadlock,
    }


async def run_concurrency_simulation(db_id: int, num_users: int = 100) -> dict:
    """Simulate N concurrent users."""
    logger.info(f"Starting concurrency simulation: {num_users} users on db_id={db_id}")
    tasks = []
    for i in range(num_users):
        session_id = f"sess_{uuid.uuid4().hex[:8]}"
        tasks.append(simulate_single_transaction(db_id, session_id))

    results = await asyncio.gather(*tasks, return_exceptions=True)

    async with AsyncSessionLocal() as db:
        tx_logs = []
        for r in results:
            if isinstance(r, dict):
                tx_logs.append(TxLog(**r))
        db.add_all(tx_logs)
        await db.commit()

    success = [r for r in results if isinstance(r, dict)]
    deadlocks = [r for r in success if r["lock_type"] == LockTypeEnum.deadlock]
    timeouts = [r for r in success if r["lock_type"] == LockTypeEnum.timeout]

    return {
        "total_transactions": len(success),
        "deadlocks_detected": len(deadlocks),
        "timeouts": len(timeouts),
        "deadlocks_resolved": len(deadlocks),
        "avg_wait_time_ms": round(sum(r["wait_time"] for r in success) / len(success), 2) if success else 0,
        "operations": {op: len([r for r in success if r["operacion"] == op]) for op in OPERATIONS},
    }


async def get_tx_stats(db: AsyncSession) -> dict:
    result = await db.execute(
        select(TxLog.lock_type, func.count().label("count"))
        .group_by(TxLog.lock_type)
    )
    rows = result.all()
    stats = {r.lock_type.value: r.count for r in rows}
    total = await db.execute(select(func.count()).select_from(TxLog))
    stats["total"] = total.scalar()
    return stats


async def get_recent_deadlocks(db: AsyncSession, limit: int = 20):
    result = await db.execute(
        select(TxLog)
        .where(TxLog.lock_type == LockTypeEnum.deadlock)
        .order_by(TxLog.inicio.desc())
        .limit(limit)
    )
    return result.scalars().all()
