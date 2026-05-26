from sqlalchemy import (
    Column, Integer, String, Float, DateTime, Enum, ForeignKey,
    Text, Boolean, BigInteger, JSON
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base
import enum


# ─── ENUMS ──────────────────────────────────────────────────────────────────
class MotorEnum(str, enum.Enum):
    oracle = "Oracle"
    sqlserver = "SQL Server"
    postgresql = "PostgreSQL"


class ConnectionStatusEnum(str, enum.Enum):
    active = "ACTIVE"
    inactive = "INACTIVE"
    error = "ERROR"


class BackupTypeEnum(str, enum.Enum):
    full = "FULL"
    differential = "DIFF"
    incremental = "INC"
    snapshot = "SNAPSHOT"


class BackupStatusEnum(str, enum.Enum):
    running = "RUNNING"
    success = "SUCCESS"
    failed = "FAILED"


class AlertSeverityEnum(str, enum.Enum):
    warning = "WARNING"
    critical = "CRITICAL"
    info = "INFO"


class AlertStatusEnum(str, enum.Enum):
    open = "OPEN"
    acknowledged = "ACKNOWLEDGED"
    resolved = "RESOLVED"


class LockTypeEnum(str, enum.Enum):
    shared = "SHARED"
    exclusive = "EXCLUSIVE"
    deadlock = "DEADLOCK"
    timeout = "TIMEOUT"


class QueryCategoryEnum(str, enum.Enum):
    fast = "Fast"
    medium = "Medium"
    slow = "Slow"
    critical = "Critical"


# ─── MODELS ─────────────────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    email = Column(String(100), unique=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), default="user")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Connection(Base):
    __tablename__ = "connections"
    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), nullable=False)
    motor = Column(Enum(MotorEnum), nullable=False)
    host = Column(String(255), nullable=False)
    port = Column(Integer, nullable=False)
    database_name = Column(String(100), nullable=False)
    user_name = Column(String(100), nullable=False)
    encrypted_password = Column(Text, nullable=False)  # never plain text
    status = Column(Enum(ConnectionStatusEnum), default=ConnectionStatusEnum.inactive)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    last_check = Column(DateTime(timezone=True), nullable=True)

    metrics = relationship("DBMetric", back_populates="connection", cascade="all, delete-orphan")
    alerts = relationship("AlertLog", back_populates="connection", cascade="all, delete-orphan")
    backups = relationship("BackupHistory", back_populates="connection", cascade="all, delete-orphan")


class DBMetric(Base):
    __tablename__ = "db_metrics"
    id = Column(Integer, primary_key=True, index=True)
    db_id = Column(Integer, ForeignKey("connections.id"), nullable=False, index=True)
    cpu = Column(Float, default=0.0)
    memory = Column(Float, default=0.0)
    connections = Column(Integer, default=0)
    locks = Column(Integer, default=0)
    deadlocks = Column(Integer, default=0)
    disk_usage = Column(Float, default=0.0)
    capture_time = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    connection = relationship("Connection", back_populates="metrics")


class QueryLog(Base):
    __tablename__ = "query_log"
    id = Column(Integer, primary_key=True, index=True)
    db_id = Column(Integer, ForeignKey("connections.id"), nullable=True, index=True)
    query_text = Column(Text, nullable=False)
    duration_ms = Column(Float, nullable=False)
    rows_returned = Column(Integer, default=0)
    index_used = Column(String(200), nullable=True)
    execution_plan = Column(JSON, nullable=True)
    category = Column(Enum(QueryCategoryEnum), nullable=False)
    optimized_query = Column(Text, nullable=True)
    optimized_duration_ms = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)


class TxLog(Base):
    __tablename__ = "tx_log"
    id = Column(Integer, primary_key=True, index=True)
    db_id = Column(Integer, ForeignKey("connections.id"), nullable=True, index=True)
    session = Column(String(100), nullable=False)
    operacion = Column(String(20), nullable=False)
    inicio = Column(DateTime(timezone=True), server_default=func.now())
    fin = Column(DateTime(timezone=True), nullable=True)
    wait_time = Column(Float, default=0.0)
    lock_type = Column(Enum(LockTypeEnum), nullable=True)
    resolved = Column(Boolean, default=False)


class BackupHistory(Base):
    __tablename__ = "backup_history"
    id = Column(Integer, primary_key=True, index=True)
    db_id = Column(Integer, ForeignKey("connections.id"), nullable=False, index=True)
    tipo = Column(Enum(BackupTypeEnum), nullable=False)
    status = Column(Enum(BackupStatusEnum), default=BackupStatusEnum.running)
    size_mb = Column(Float, nullable=True)
    duration_seconds = Column(Float, nullable=True)
    restore_point = Column(String(100), nullable=True)
    file_path = Column(String(500), nullable=True)
    cloud_url = Column(String(1000), nullable=True)
    hash_md5 = Column(String(32), nullable=True)
    hash_sha256 = Column(String(64), nullable=True)
    parent_backup_id = Column(Integer, ForeignKey("backup_history.id"), nullable=True)
    sla_met = Column(Boolean, nullable=True)
    rpo_minutes = Column(Float, nullable=True)
    rto_minutes = Column(Float, nullable=True)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    connection = relationship("Connection", back_populates="backups")


class ReplicationStatus(Base):
    __tablename__ = "replication_status"
    id = Column(Integer, primary_key=True, index=True)
    primary_db_id = Column(Integer, ForeignKey("connections.id"), nullable=True)
    replica_host = Column(String(255), default="postgres_replica")
    replica_port = Column(Integer, default=5433)
    lag_seconds = Column(Float, default=0.0)
    lag_status = Column(String(20), default="Aceptable")
    is_active = Column(Boolean, default=True)
    bytes_sent = Column(BigInteger, default=0)
    bytes_remaining = Column(BigInteger, default=0)
    captured_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)


class CacheMetric(Base):
    __tablename__ = "cache_metrics"
    id = Column(Integer, primary_key=True, index=True)
    cache_key = Column(String(500), nullable=False)
    hit = Column(Boolean, default=False)
    duration_ms = Column(Float, default=0.0)
    source = Column(String(50), default="db")  # 'cache' or 'db'
    captured_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)


class AlertLog(Base):
    __tablename__ = "alert_log"
    id = Column(Integer, primary_key=True, index=True)
    db_id = Column(Integer, ForeignKey("connections.id"), nullable=True, index=True)
    condicion = Column(String(200), nullable=False)
    valor_actual = Column(String(100), nullable=True)
    umbral = Column(String(100), nullable=True)
    severidad = Column(Enum(AlertSeverityEnum), nullable=False)
    accion = Column(String(200), nullable=True)
    status = Column(Enum(AlertStatusEnum), default=AlertStatusEnum.open)
    email_sent = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)

    connection = relationship("Connection", back_populates="alerts")


class AlertRule(Base):
    __tablename__ = "alert_rules"
    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), nullable=False)
    condicion = Column(String(200), nullable=False)
    campo = Column(String(50), nullable=False)
    operador = Column(String(10), nullable=False)
    umbral = Column(Float, nullable=False)
    severidad = Column(Enum(AlertSeverityEnum), nullable=False)
    accion = Column(String(200), nullable=False)
    send_email = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
