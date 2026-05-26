from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import get_db
from app.core.security import get_current_user
from app.services import connection_service
from app.models.models import MotorEnum

router = APIRouter()


class ConnectionCreate(BaseModel):
    nombre: str
    motor: MotorEnum
    host: str
    port: int
    database_name: str
    user_name: str
    password: str


@router.get("/")
async def list_connections(db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    conns = await connection_service.get_connections(db)
    return [
        {
            "id": c.id, "nombre": c.nombre, "motor": c.motor.value,
            "host": c.host, "port": c.port, "database_name": c.database_name,
            "user_name": c.user_name, "status": c.status.value,
            "created_at": c.created_at, "last_check": c.last_check,
        }
        for c in conns
    ]


@router.post("/")
async def create_connection(data: ConnectionCreate, db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    conn = await connection_service.create_connection(db, data.model_dump())
    return {"id": conn.id, "nombre": conn.nombre, "status": conn.status.value, "message": "Conexión registrada"}


@router.get("/{conn_id}")
async def get_connection(conn_id: int, db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    conn = await connection_service.get_connection(db, conn_id)
    if not conn:
        raise HTTPException(status_code=404, detail="Conexión no encontrada")
    return {"id": conn.id, "nombre": conn.nombre, "motor": conn.motor.value,
            "host": conn.host, "port": conn.port, "status": conn.status.value}


@router.delete("/{conn_id}")
async def delete_connection(conn_id: int, db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    conn = await connection_service.get_connection(db, conn_id)
    if not conn:
        raise HTTPException(status_code=404, detail="Conexión no encontrada")
    await db.delete(conn)
    await db.commit()
    return {"message": "Conexión eliminada"}


@router.post("/{conn_id}/test")
async def test_connection(conn_id: int, db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    conn = await connection_service.get_connection(db, conn_id)
    if not conn:
        raise HTTPException(status_code=404, detail="Conexión no encontrada")
    pw = connection_service.decrypt_password(conn.encrypted_password)
    ok = await connection_service.test_connection(conn, pw)
    return {"success": ok, "message": "Conexión exitosa" if ok else "No se pudo conectar"}
