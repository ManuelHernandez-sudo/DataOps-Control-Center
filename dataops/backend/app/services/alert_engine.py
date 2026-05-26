import asyncio
import logging
from datetime import datetime
from sqlalchemy import select, desc
from app.models.models import AlertLog, AlertRule, AlertSeverityEnum, AlertStatusEnum, DBMetric, Connection
from app.db.database import AsyncSessionLocal
from app.core.config import settings

logger = logging.getLogger(__name__)

DEFAULT_RULES = [
    {"nombre": "CPU Alta", "condicion": "CPU > 85%", "campo": "cpu", "operador": ">", "umbral": 85.0,
     "severidad": AlertSeverityEnum.warning, "accion": "Enviar correo electrónico", "send_email": True},
    {"nombre": "CPU Crítica", "condicion": "CPU > 95%", "campo": "cpu", "operador": ">", "umbral": 95.0,
     "severidad": AlertSeverityEnum.critical, "accion": "Alerta crítica + correo", "send_email": True},
    {"nombre": "Deadlocks Críticos", "condicion": "Deadlocks > 3", "campo": "deadlocks", "operador": ">",
     "umbral": 3.0, "severidad": AlertSeverityEnum.critical, "accion": "Alerta crítica en dashboard", "send_email": False},
    {"nombre": "Disco Crítico", "condicion": "Disco > 90%", "campo": "disk_usage", "operador": ">", "umbral": 90.0,
     "severidad": AlertSeverityEnum.critical, "accion": "Correo + alerta visual", "send_email": True},
    {"nombre": "Memoria Alta", "condicion": "Memoria > 90%", "campo": "memory", "operador": ">", "umbral": 90.0,
     "severidad": AlertSeverityEnum.critical, "accion": "Alerta en dashboard", "send_email": False},
    {"nombre": "Conexiones Altas", "condicion": "Conexiones > 100", "campo": "connections", "operador": ">",
     "umbral": 100.0, "severidad": AlertSeverityEnum.warning, "accion": "Notificación automática", "send_email": False},
]


async def _send_email_alert(rule: AlertRule, metric_value: str, db_name: str):
    """Send alert email via SMTP."""
    if not settings.SMTP_USER or not settings.SMTP_PASSWORD:
        logger.info(f"[EMAIL SKIPPED - no SMTP config] Alert: {rule.condicion} | DB: {db_name}")
        return
    try:
        import aiosmtplib
        from email.mime.text import MIMEText
        msg = MIMEText(
            f"⚠️ ALERTA DataOps Control Center\n\n"
            f"Condición: {rule.condicion}\n"
            f"Base de datos: {db_name}\n"
            f"Valor actual: {metric_value}\n"
            f"Umbral: {rule.umbral}\n"
            f"Severidad: {rule.severidad.value}\n"
            f"Timestamp: {datetime.utcnow().isoformat()}"
        )
        msg["Subject"] = f"[{rule.severidad.value}] DataOps Alert: {rule.condicion}"
        msg["From"] = settings.SMTP_USER
        msg["To"] = settings.ALERT_EMAIL
        await aiosmtplib.send(msg, hostname=settings.SMTP_HOST, port=settings.SMTP_PORT,
                              username=settings.SMTP_USER, password=settings.SMTP_PASSWORD, use_tls=False,
                              start_tls=True)
        logger.info(f"Alert email sent for rule: {rule.nombre}")
    except Exception as e:
        logger.warning(f"Email send failed: {e}")


class AlertEngine:
    def __init__(self):
        self._running = False
        self._task = None

    async def start(self):
        self._running = True
        # Seed default rules
        await self._seed_default_rules()
        self._task = asyncio.create_task(self._loop())
        logger.info("Alert Engine started")

    async def stop(self):
        self._running = False
        if self._task:
            self._task.cancel()
        logger.info("Alert Engine stopped")

    async def _seed_default_rules(self):
        async with AsyncSessionLocal() as db:
            existing = await db.execute(select(AlertRule).limit(1))
            if existing.scalar_one_or_none():
                return
            for rule_data in DEFAULT_RULES:
                db.add(AlertRule(**rule_data))
            await db.commit()

    async def _loop(self):
        while self._running:
            try:
                await self._evaluate_alerts()
            except Exception as e:
                logger.error(f"Alert evaluation error: {e}")
            await asyncio.sleep(60)

    async def _evaluate_alerts(self):
        async with AsyncSessionLocal() as db:
            rules_result = await db.execute(select(AlertRule).where(AlertRule.is_active == True))
            rules = rules_result.scalars().all()

            metrics_result = await db.execute(
                select(DBMetric, Connection)
                .join(Connection, DBMetric.db_id == Connection.id)
                .order_by(desc(DBMetric.capture_time))
                .limit(50)
            )
            rows = metrics_result.all()

            for rule in rules:
                for metric, conn in rows:
                    value = getattr(metric, rule.campo, None)
                    if value is None:
                        continue
                    triggered = (rule.operador == ">" and value > rule.umbral) or \
                                (rule.operador == "<" and value < rule.umbral) or \
                                (rule.operador == ">=" and value >= rule.umbral) or \
                                (rule.operador == "<=" and value <= rule.umbral)

                    if triggered:
                        alert = AlertLog(
                            db_id=conn.id,
                            condicion=rule.condicion,
                            valor_actual=str(round(value, 2)),
                            umbral=str(rule.umbral),
                            severidad=rule.severidad,
                            accion=rule.accion,
                            status=AlertStatusEnum.open,
                            email_sent=False,
                        )
                        db.add(alert)
                        if rule.send_email:
                            await _send_email_alert(rule, str(value), conn.nombre)
                            alert.email_sent = True
            await db.commit()


alert_engine = AlertEngine()


async def get_alerts(db, limit: int = 100, status: str = None):
    q = select(AlertLog).order_by(desc(AlertLog.created_at))
    if status:
        q = q.where(AlertLog.status == status)
    q = q.limit(limit)
    result = await db.execute(q)
    return result.scalars().all()


async def get_alert_rules(db):
    result = await db.execute(select(AlertRule).order_by(AlertRule.id))
    return result.scalars().all()


async def resolve_alert(db, alert_id: int):
    result = await db.execute(select(AlertLog).where(AlertLog.id == alert_id))
    alert = result.scalar_one_or_none()
    if alert:
        alert.status = AlertStatusEnum.resolved
        alert.resolved_at = datetime.utcnow()
        await db.commit()
    return alert
