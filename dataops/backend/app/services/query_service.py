import random
import time
import logging
from datetime import datetime, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from app.models.models import QueryLog, QueryCategoryEnum
from faker import Faker

fake = Faker()
logger = logging.getLogger(__name__)

SAMPLE_QUERIES = [
    ("SELECT * FROM orders WHERE customer_id = %s", None, True),
    ("SELECT o.*, c.name FROM orders o JOIN customers c ON o.customer_id = c.id WHERE o.status = 'pending'", None, False),
    ("SELECT COUNT(*) FROM transactions WHERE created_at > NOW() - INTERVAL '30 days'", "idx_transactions_created_at", True),
    ("UPDATE products SET stock = stock - 1 WHERE id = %s", "idx_products_id", True),
    ("SELECT * FROM audit_log WHERE user_id = %s ORDER BY created_at DESC", None, False),
    ("SELECT p.*, c.name as category FROM products p LEFT JOIN categories c ON p.category_id = c.id", None, False),
    ("DELETE FROM sessions WHERE expires_at < NOW()", "idx_sessions_expires", True),
    ("SELECT AVG(amount) FROM invoices WHERE month = %s GROUP BY client_id", None, False),
]

OPTIMIZED_QUERIES = {
    "SELECT * FROM orders WHERE customer_id = %s":
        "SELECT id, status, total FROM orders WHERE customer_id = %s -- Added index hint",
    "SELECT * FROM audit_log WHERE user_id = %s ORDER BY created_at DESC":
        "SELECT id, action, created_at FROM audit_log WHERE user_id = %s ORDER BY created_at DESC LIMIT 100",
}


def classify_query(duration_ms: float) -> QueryCategoryEnum:
    if duration_ms < 100:
        return QueryCategoryEnum.fast
    elif duration_ms < 500:
        return QueryCategoryEnum.medium
    elif duration_ms < 2000:
        return QueryCategoryEnum.slow
    return QueryCategoryEnum.critical


async def seed_query_logs(db: AsyncSession, count: int = 200):
    """Seed demo query logs."""
    logs = []
    for _ in range(count):
        query_text, idx, has_opt = random.choice(SAMPLE_QUERIES)
        duration = random.choices(
            [random.uniform(10, 99), random.uniform(100, 499),
             random.uniform(500, 1999), random.uniform(2000, 8000)],
            weights=[50, 30, 15, 5]
        )[0]
        category = classify_query(duration)
        opt_query = OPTIMIZED_QUERIES.get(query_text)
        opt_duration = duration * random.uniform(0.1, 0.4) if opt_query else None

        logs.append(QueryLog(
            query_text=query_text,
            duration_ms=round(duration, 2),
            rows_returned=random.randint(0, 50000),
            index_used=idx,
            execution_plan={"type": "Seq Scan" if not idx else "Index Scan", "cost": round(duration * 0.01, 4)},
            category=category,
            optimized_query=opt_query,
            optimized_duration_ms=round(opt_duration, 2) if opt_duration else None,
            created_at=datetime.utcnow() - timedelta(minutes=random.randint(0, 1440))
        ))
    db.add_all(logs)
    await db.commit()


async def get_slow_queries(db: AsyncSession, limit: int = 50, category: str = None):
    q = select(QueryLog).order_by(desc(QueryLog.duration_ms))
    if category:
        q = q.where(QueryLog.category == category)
    q = q.limit(limit)
    result = await db.execute(q)
    return result.scalars().all()


async def get_top_slow_queries(db: AsyncSession, limit: int = 10):
    result = await db.execute(
        select(QueryLog.query_text, func.avg(QueryLog.duration_ms).label("avg_duration"),
               func.count().label("count"))
        .group_by(QueryLog.query_text)
        .order_by(desc("avg_duration"))
        .limit(limit)
    )
    return result.all()


async def get_query_stats(db: AsyncSession) -> dict:
    result = await db.execute(
        select(QueryLog.category, func.count().label("count"))
        .group_by(QueryLog.category)
    )
    rows = result.all()
    stats = {r.category.value: r.count for r in rows}
    total_result = await db.execute(select(func.count()).select_from(QueryLog))
    stats["total"] = total_result.scalar()
    return stats
