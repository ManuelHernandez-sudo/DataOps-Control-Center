# ⚡ DataOps Control Center

**Práctica Final — Plataforma Inteligente de Monitoreo de Bases de Datos**

Stack: Python (FastAPI) + React 18 + PostgreSQL + Redis + Prometheus + Grafana + Docker

---

## 🚀 Instalación y Ejecución (un solo comando)

```bash
# 1. Clonar / descomprimir el proyecto
cd dataops-control-center

# 2. Copiar variables de entorno
cp .env.example .env
# Editar .env si necesitas configurar cloud backup o email

# 3. Levantar TODO con Docker Compose
docker compose up --build -d

# 4. Esperar ~30 segundos y abrir:
#    Frontend:   http://localhost:3000
#    API Docs:   http://localhost:8000/api/docs
#    Grafana:    http://localhost:3001  (admin/admin123)
#    Prometheus: http://localhost:9090
```

### Crear usuario admin (primera vez)
```bash
curl -X POST http://localhost:8000/api/auth/seed-admin
# Usuario: admin | Contraseña: admin123
```

---

## 🏗️ Arquitectura

```
┌─────────────────────────────────────────────────────┐
│  CAPA PRESENTACIÓN    React 18 (puerto 3000)        │
├─────────────────────────────────────────────────────┤
│  CAPA API             FastAPI / Python (puerto 8000) │
│                       JWT Auth + Swagger OpenAPI     │
├─────────────────────────────────────────────────────┤
│  CAPA DATOS           PostgreSQL Primary (:5432)     │
│                       PostgreSQL Replica (:5433)     │
│                       SQL Server (:1433)             │
├─────────────────────────────────────────────────────┤
│  SERVICIOS AUX        Redis Cache (:6379)            │
│                       Prometheus (:9090)             │
│                       Grafana (:3001)                │
│                       Backup Service (local + nube) │
└─────────────────────────────────────────────────────┘
```

---

## 📦 Módulos Implementados

| Módulo | Descripción | % Nota |
|--------|-------------|--------|
| M1 | Registro de motores con credenciales cifradas (Fernet AES-256) | — |
| M2 | Health Check automático cada 60s → Healthy/Warning/Critical | — |
| M3 | Slow Query Analyzer con clasificación y comparativa antes/después | 25% |
| M4 | Simulación de concurrencia (100+ usuarios), detección de deadlocks | 25% |
| M5 | Backup FULL/DIFF/INC, snapshots, restauración, nube AWS/Azure | 20% |
| M6 | Replicación primario-réplica, medición de lag, análisis CAP | 25% |
| M7 | Caché Redis: cache hit/miss, hit ratio, speedup 10x | — |
| M8 | Dashboard BI: KPIs, gráficos, top queries, heatmap, disponibilidad | 20% |
| M9 | Motor de alertas configurable sin redeploy, 6 reglas mínimas | 20% |

---

## 🔑 Endpoints Principales (API)

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/auth/login` | Login JWT |
| GET | `/api/connections/` | Listar conexiones |
| POST | `/api/connections/` | Registrar motor |
| GET | `/api/health/status` | Health Check todos |
| GET | `/api/queries/` | Query log |
| POST | `/api/queries/seed` | Generar datos demo |
| POST | `/api/concurrency/simulate` | Simular N usuarios |
| POST | `/api/backup/run` | Ejecutar backup |
| POST | `/api/backup/demo-chain` | Demo FULL→DIFF→INC |
| POST | `/api/backup/restore/{id}` | Restaurar snapshot |
| GET | `/api/replication/current` | Lag actual |
| GET | `/api/replication/cap-analysis` | Análisis CAP |
| GET | `/api/cache/stats` | Stats de Redis |
| GET | `/api/cache/demo` | Demo hit/miss |
| GET | `/api/alerts/` | Listado de alertas |
| GET | `/api/alerts/rules` | Reglas configurables |
| PATCH | `/api/alerts/rules/{id}` | Actualizar regla (sin redeploy) |
| GET | `/api/dashboard/overview` | KPIs del dashboard |

Documentación completa: http://localhost:8000/api/docs

---

## 🔐 Seguridad

- Contraseñas de conexión cifradas con **Fernet (AES-256)** — nunca texto plano
- Autenticación **JWT** en todos los endpoints
- Credenciales cloud en **variables de entorno** (nunca en código)
- Verificación de integridad de backups con **MD5 + SHA-256**

---

## 📊 Análisis CAP — Arquitectura Elegida

La arquitectura primario-réplica PostgreSQL implementa un balance **CP para escrituras / AP para lecturas**:

- **Consistencia:** Eventual en réplica (lag medido: 2s normal, 5s media, 20s alta carga)
- **Disponibilidad:** Alta — dashboards siempre disponibles desde réplica
- **Tolerancia a particiones:** Moderada — RPO > 0 en fallo catastrófico

**RPO objetivo:** 15 minutos | **RTO objetivo:** 45 minutos

---

## 🛑 Para detener

```bash
docker compose down
# Con limpieza de volúmenes:
docker compose down -v
```

---

## 📁 Estructura del Proyecto

```
dataops/
├── docker-compose.yml          # Levanta todo con un comando
├── .env.example                # Variables de entorno
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py             # FastAPI + lifespan
│       ├── core/
│       │   ├── config.py       # Settings (pydantic)
│       │   └── security.py     # JWT + Fernet
│       ├── db/database.py      # SQLAlchemy async
│       ├── models/models.py    # Todos los modelos ORM
│       ├── services/
│       │   ├── connection_service.py
│       │   ├── health_service.py
│       │   ├── query_service.py
│       │   ├── concurrency_service.py
│       │   ├── backup_service.py
│       │   ├── replication_service.py
│       │   ├── cache_service.py
│       │   ├── alert_engine.py
│       │   └── scheduler.py
│       └── api/routes/
│           ├── auth.py
│           ├── connections.py
│           ├── health_check.py
│           ├── metrics.py
│           ├── queries.py
│           ├── concurrency.py
│           ├── backup.py
│           ├── replication.py
│           ├── cache.py
│           ├── alerts.py
│           └── dashboard.py
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── App.js              # Router + Auth context
│       ├── services/api.js     # Todos los endpoints
│       ├── components/shared/Layout.js
│       └── pages/
│           ├── LoginPage.js
│           ├── DashboardPage.js
│           ├── ConnectionsPage.js
│           ├── HealthCheckPage.js
│           ├── QueriesPage.js
│           ├── ConcurrencyPage.js
│           ├── BackupPage.js
│           ├── ReplicationPage.js
│           ├── CachePage.js
│           └── AlertsPage.js
└── docker/
    ├── prometheus.yml
    ├── pg_primary.conf
    └── init_primary.sql
```
