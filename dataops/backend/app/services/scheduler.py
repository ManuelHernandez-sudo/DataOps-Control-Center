import logging
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger
from app.core.config import settings

logger = logging.getLogger(__name__)


class SchedulerService:
    def __init__(self):
        self.scheduler = AsyncIOScheduler()

    async def start(self):
        from app.services.health_service import run_health_check
        from app.services.replication_service import capture_replication_lag

        self.scheduler.add_job(
            run_health_check,
            trigger=IntervalTrigger(seconds=settings.HEALTH_CHECK_INTERVAL),
            id="health_check",
            name="Health Check Job",
            replace_existing=True,
        )
        self.scheduler.add_job(
            capture_replication_lag,
            trigger=IntervalTrigger(seconds=30),
            id="replication_lag",
            name="Replication Lag Monitor",
            replace_existing=True,
        )
        self.scheduler.start()
        logger.info(f"Scheduler started: health_check every {settings.HEALTH_CHECK_INTERVAL}s")

    async def stop(self):
        self.scheduler.shutdown(wait=False)
        logger.info("Scheduler stopped")


scheduler_service = SchedulerService()
