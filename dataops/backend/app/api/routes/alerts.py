from fastapi import APIRouter, Depends, Query, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from app.db.database import get_db
from app.core.security import get_current_user
from app.services.alert_engine import get_alerts, get_alert_rules, resolve_alert
from app.models.models import AlertRule, AlertSeverityEnum

router = APIRouter()


class AlertRuleUpdate(BaseModel):
    umbral: float = None
    is_active: bool = None
    send_email: bool = None


@router.get("/")
async def list_alerts(
    limit: int = Query(100, le=500),
    status: str = Query(None),
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user)
):
    alerts = await get_alerts(db, limit, status)
    return [
        {
            "id": a.id, "db_id": a.db_id, "condicion": a.condicion,
            "valor_actual": a.valor_actual, "umbral": a.umbral,
            "severidad": a.severidad.value, "accion": a.accion,
            "status": a.status.value, "email_sent": a.email_sent,
            "created_at": a.created_at, "resolved_at": a.resolved_at,
        }
        for a in alerts
    ]


@router.get("/rules")
async def list_rules(db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    rules = await get_alert_rules(db)
    return [
        {
            "id": r.id, "nombre": r.nombre, "condicion": r.condicion,
            "campo": r.campo, "operador": r.operador, "umbral": r.umbral,
            "severidad": r.severidad.value, "accion": r.accion,
            "send_email": r.send_email, "is_active": r.is_active,
        }
        for r in rules
    ]


@router.patch("/rules/{rule_id}")
async def update_rule(rule_id: int, data: AlertRuleUpdate, db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    """Update alert rule without redeploying."""
    result = await db.execute(select(AlertRule).where(AlertRule.id == rule_id))
    rule = result.scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="Regla no encontrada")
    if data.umbral is not None:
        rule.umbral = data.umbral
    if data.is_active is not None:
        rule.is_active = data.is_active
    if data.send_email is not None:
        rule.send_email = data.send_email
    await db.commit()
    return {"message": "Regla actualizada", "rule_id": rule_id}


@router.post("/{alert_id}/resolve")
async def resolve(alert_id: int, db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    alert = await resolve_alert(db, alert_id)
    if not alert:
        raise HTTPException(status_code=404, detail="Alerta no encontrada")
    return {"message": "Alerta resuelta", "alert_id": alert_id}


@router.get("/summary")
async def alerts_summary(db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    from sqlalchemy import func
    from app.models.models import AlertLog, AlertStatusEnum
    result = await db.execute(
        select(AlertLog.severidad, AlertLog.status, func.count().label("count"))
        .group_by(AlertLog.severidad, AlertLog.status)
    )
    rows = result.all()
    return [{"severidad": r.severidad.value, "status": r.status.value, "count": r.count} for r in rows]
