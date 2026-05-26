from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from contextlib import asynccontextmanager
import logging

from app.core.config import settings
from app.db.database import engine, Base
from app.api.routes import (
    auth, connections, health_check, metrics,
    queries, concurrency, backup, replication,
    cache, alerts, dashboard
)
from app.services.scheduler import scheduler_service
from app.services.alert_engine import alert_engine

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("🚀 Starting DataOps Control Center...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    await scheduler_service.start()
    await alert_engine.start()
    logger.info("✅ DataOps Control Center running!")
    yield
    # Shutdown
    await scheduler_service.stop()
    await alert_engine.stop()
    logger.info("🛑 DataOps Control Center stopped.")


app = FastAPI(
    title="DataOps Control Center API",
    description="Plataforma Inteligente de Monitoreo de Bases de Datos",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json"
)

app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(connections.router, prefix="/api/connections", tags=["Connections"])
app.include_router(health_check.router, prefix="/api/health", tags=["Health Check"])
app.include_router(metrics.router, prefix="/api/metrics", tags=["Metrics"])
app.include_router(queries.router, prefix="/api/queries", tags=["Query Analyzer"])
app.include_router(concurrency.router, prefix="/api/concurrency", tags=["Concurrency"])
app.include_router(backup.router, prefix="/api/backup", tags=["Backup & Recovery"])
app.include_router(replication.router, prefix="/api/replication", tags=["Replication"])
app.include_router(cache.router, prefix="/api/cache", tags=["Cache Redis"])
app.include_router(alerts.router, prefix="/api/alerts", tags=["Alert Engine"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["Dashboard BI"])


@app.get("/", tags=["Root"])
async def root():
    return {"message": "DataOps Control Center API", "status": "running", "version": "1.0.0"}


@app.get("/health", tags=["Root"])
async def health():
    return {"status": "healthy"}
