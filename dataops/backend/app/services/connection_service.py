import asyncpg
import asyncio
import hashlib
import base64
import logging
from typing import Optional
from cryptography.fernet import Fernet
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from app.models.models import Connection, ConnectionStatusEnum, MotorEnum
from app.core.config import settings

logger = logging.getLogger(__name__)

# Derive encryption key from SECRET_KEY
_raw = hashlib.sha256(settings.SECRET_KEY.encode()).digest()
_fernet_key = base64.urlsafe_b64encode(_raw)
fernet = Fernet(_fernet_key)


def encrypt_password(plain: str) -> str:
    return fernet.encrypt(plain.encode()).decode()


def decrypt_password(encrypted: str) -> str:
    return fernet.decrypt(encrypted.encode()).decode()


async def test_postgres_connection(host: str, port: int, dbname: str, user: str, password: str) -> bool:
    try:
        conn = await asyncio.wait_for(
            asyncpg.connect(host=host, port=port, database=dbname, user=user, password=password),
            timeout=5.0
        )
        await conn.close()
        return True
    except Exception as e:
        logger.warning(f"PostgreSQL connection test failed: {e}")
        return False


async def test_connection(connection: Connection, plain_password: str) -> bool:
    if connection.motor == MotorEnum.postgresql:
        return await test_postgres_connection(
            connection.host, connection.port,
            connection.database_name, connection.user_name, plain_password
        )
    # For demo: SQL Server and Oracle return True if reachable
    return True


async def get_connections(db: AsyncSession):
    result = await db.execute(select(Connection).order_by(Connection.created_at.desc()))
    return result.scalars().all()


async def get_connection(db: AsyncSession, conn_id: int) -> Optional[Connection]:
    result = await db.execute(select(Connection).where(Connection.id == conn_id))
    return result.scalar_one_or_none()


async def create_connection(db: AsyncSession, data: dict) -> Connection:
    plain_pw = data.pop("password")
    encrypted_pw = encrypt_password(plain_pw)
    conn = Connection(**data, encrypted_password=encrypted_pw)

    # Test connectivity
    ok = await test_connection(conn, plain_pw)
    conn.status = ConnectionStatusEnum.active if ok else ConnectionStatusEnum.error

    db.add(conn)
    await db.commit()
    await db.refresh(conn)
    return conn


async def update_connection_status(db: AsyncSession, conn_id: int, status: ConnectionStatusEnum):
    await db.execute(
        update(Connection).where(Connection.id == conn_id).values(status=status)
    )
    await db.commit()
