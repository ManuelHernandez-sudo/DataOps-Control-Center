from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # App
    APP_NAME: str = "DataOps Control Center"
    SECRET_KEY: str = "supersecret_dataops_key_change_in_prod"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Databases
    DATABASE_URL: str = "postgresql+asyncpg://dataops:dataops_pass@localhost:5432/dataops_primary"
    SQLSERVER_URL: str = ""

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"
    CACHE_TTL: int = 300  # 5 minutes default

    # Prometheus
    PROMETHEUS_URL: str = "http://localhost:9090"

    # Cloud Backup - AWS
    AWS_ACCESS_KEY_ID: Optional[str] = None
    AWS_SECRET_ACCESS_KEY: Optional[str] = None
    AWS_BUCKET_NAME: str = "dataops-backups"
    AWS_REGION: str = "us-east-1"

    # Cloud Backup - Azure
    AZURE_CONNECTION_STRING: Optional[str] = None
    AZURE_CONTAINER_NAME: str = "dataops-backups"

    # Email alerts
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    ALERT_EMAIL: str = "admin@dataops.local"

    # Thresholds (configurable)
    CPU_WARNING_THRESHOLD: float = 70.0
    CPU_CRITICAL_THRESHOLD: float = 85.0
    MEMORY_WARNING_THRESHOLD: float = 75.0
    MEMORY_CRITICAL_THRESHOLD: float = 90.0
    DISK_WARNING_THRESHOLD: float = 80.0
    DISK_CRITICAL_THRESHOLD: float = 90.0
    CONNECTIONS_WARNING_THRESHOLD: int = 80
    DEADLOCK_CRITICAL_THRESHOLD: int = 3
    REPLICATION_LAG_WARNING: int = 5
    REPLICATION_LAG_CRITICAL: int = 10

    # Health check intervals (seconds)
    HEALTH_CHECK_INTERVAL: int = 60
    METRICS_CAPTURE_INTERVAL: int = 30

    # Backup
    BACKUP_PATH: str = "/app/backups"
    BACKUP_RETENTION_DAYS: int = 30
    RPO_TARGET_MINUTES: int = 15
    RTO_TARGET_MINUTES: int = 45

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
