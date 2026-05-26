import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import { dashboardAPI, queriesAPI, backupAPI, replicationAPI } from '../services/api';

const COLORS = ['#00d4aa', '#0088ff', '#ffb800', '#ff4560'];

function KPI({ label, value, sub, type = '' }) {
  return (
    <div className={`kpi-card ${type}`}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

export default function DashboardPage() {
  const [overview, setOverview] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [topQueries, setTopQueries] = useState([]);
  const [backupSLA, setBackupSLA] = useState(null);
  const [repLag, setRepLag] = useState(null);
  const [queryStats, setQueryStats] = useState({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [ov, tl, tq, bsla, rep, qs] = await Promise.allSettled([
        dashboardAPI.overview(),
        dashboardAPI.timeline({ limit: 40 }),
        queriesAPI.top(),
        backupAPI.sla(),
        replicationAPI.current(),
        queriesAPI.stats(),
      ]);
      if (ov.status === 'fulfilled') setOverview(ov.value.data);
      if (tl.status === 'fulfilled') setTimeline(tl.value.data.map(m => ({ ...m, timestamp: new Date(m.timestamp).toLocaleTimeString() })));
      if (tq.status === 'fulfilled') setTopQueries(tq.value.data);
      if (bsla.status === 'fulfilled') setBackupSLA(bsla.value.data);
      if (rep.status === 'fulfilled') setRepLag(rep.value.data);
      if (qs.status === 'fulfilled') setQueryStats(qs.value.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, []);

  const qsPieData = Object.entries(queryStats).filter(([k]) => k !== 'total').map(([name, value]) => ({ name, value }));

  if (loading) return <div className="loading"><div className="spinner" /> Cargando dashboard...</div>;

  return (
    <div>
      {/* KPIs */}
      <div className="kpi-grid">
        <KPI label="Bases de Datos" value={overview?.total_databases ?? '—'} sub="motores registrados" type="accent" />
        <KPI label="CPU Promedio" value={`${overview?.avg_cpu_pct ?? 0}%`} sub="todos los motores"
          type={overview?.avg_cpu_pct > 85 ? 'danger' : overview?.avg_cpu_pct > 70 ? 'warning' : 'accent'} />
        <KPI label="Memoria Prom." value={`${overview?.avg_memory_pct ?? 0}%`} sub="uso RAM"
          type={overview?.avg_memory_pct > 90 ? 'danger' : 'info'} />
        <KPI label="Conexiones" value={overview?.total_connections ?? 0} sub="activas totales" type="info" />
        <KPI label="Deadlocks" value={overview?.total_deadlocks ?? 0} sub="detectados"
          type={overview?.total_deadlocks > 3 ? 'danger' : 'warning'} />
        <KPI label="Backup SLA" value={`${overview?.backup_sla_pct ?? 0}%`} sub="cumplimiento"
          type={overview?.backup_sla_pct >= 99 ? 'accent' : 'warning'} />
        <KPI label="Disponibilidad" value={`${overview?.availability_pct ?? 99.9}%`} sub="objetivo: 99.9%" type="accent" />
        <KPI label="Alertas Críticas" value={overview?.critical_alerts_open ?? 0} sub="sin resolver"
          type={overview?.critical_alerts_open > 0 ? 'danger' : 'accent'} />
      </div>

      {/* Charts row */}
      <div className="grid-2" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-title">📈 CPU & Memoria — Línea Temporal</div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={timeline}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d45" />
              <XAxis dataKey="timestamp" tick={{ fill: '#8899aa', fontSize: 10 }} interval="preserveStartEnd" />
              <YAxis tick={{ fill: '#8899aa', fontSize: 10 }} domain={[0, 100]} />
              <Tooltip contentStyle={{ background: '#131d30', border: '1px solid #1e2d45', borderRadius: 8 }} />
              <Line type="monotone" dataKey="cpu" stroke="#00d4aa" strokeWidth={2} dot={false} name="CPU %" />
              <Line type="monotone" dataKey="memory" stroke="#0088ff" strokeWidth={2} dot={false} name="Memoria %" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-title">🔗 Conexiones Activas</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={timeline.slice(-15)}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d45" />
              <XAxis dataKey="timestamp" tick={{ fill: '#8899aa', fontSize: 10 }} interval="preserveStartEnd" />
              <YAxis tick={{ fill: '#8899aa', fontSize: 10 }} />
              <Tooltip contentStyle={{ background: '#131d30', border: '1px solid #1e2d45', borderRadius: 8 }} />
              <Bar dataKey="connections" fill="#ffb800" name="Conexiones" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid-3" style={{ marginBottom: 16 }}>
        {/* Query breakdown pie */}
        <div className="card">
          <div className="card-title">🔍 Clasificación de Queries</div>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={qsPieData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                {qsPieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ background: '#131d30', border: '1px solid #1e2d45', borderRadius: 8 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Backup SLA */}
        <div className="card">
          <div className="card-title">💾 Backup SLA</div>
          {backupSLA ? <>
            <div style={{ fontSize: 32, fontWeight: 700, color: backupSLA.sla_pct >= 99 ? 'var(--success)' : 'var(--warning)', fontFamily: 'var(--font-mono)', marginBottom: 8 }}>
              {backupSLA.sla_pct}%
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>
              {backupSLA.sla_met} / {backupSLA.total_backups} backups exitosos
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              RPO objetivo: {backupSLA.rpo_target_min} min<br />
              RTO objetivo: {backupSLA.rto_target_min} min
            </div>
          </> : <div className="loading">Sin datos</div>}
        </div>

        {/* Replication lag */}
        <div className="card">
          <div className="card-title">🔄 Lag de Replicación</div>
          {repLag ? <>
            <div style={{ fontSize: 32, fontWeight: 700, fontFamily: 'var(--font-mono)', marginBottom: 8,
              color: repLag.lag_seconds > 10 ? 'var(--danger)' : repLag.lag_seconds > 5 ? 'var(--warning)' : 'var(--success)' }}>
              {repLag.lag_seconds}s
            </div>
            <span className={`badge ${repLag.lag_seconds > 10 ? 'badge-danger' : repLag.lag_seconds > 5 ? 'badge-warning' : 'badge-success'}`}>
              {repLag.status || repLag.lag_status}
            </span>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>
              Primario → Réplica PostgreSQL
            </div>
          </> : <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Sin datos de replicación</div>}
        </div>
      </div>

      {/* Top slow queries */}
      <div className="card">
        <div className="card-title">🐌 Top 10 Queries Más Lentas</div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Query</th>
                <th>Duración Promedio</th>
                <th>Ejecuciones</th>
              </tr>
            </thead>
            <tbody>
              {topQueries.length === 0
                ? <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Sin datos — ve a Slow Queries y haz Seed</td></tr>
                : topQueries.map((q, i) => (
                  <tr key={i}>
                    <td style={{ color: 'var(--accent)', fontWeight: 700 }}>{i + 1}</td>
                    <td><code>{q.query_text}</code></td>
                    <td>
                      <span style={{ color: q.avg_duration_ms > 2000 ? 'var(--danger)' : q.avg_duration_ms > 500 ? 'var(--warning)' : 'var(--success)', fontFamily: 'var(--font-mono)' }}>
                        {q.avg_duration_ms.toFixed(1)} ms
                      </span>
                    </td>
                    <td>{q.count}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
