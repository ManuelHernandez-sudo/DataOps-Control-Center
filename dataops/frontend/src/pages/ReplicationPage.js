import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { replicationAPI } from '../services/api';

export default function ReplicationPage() {
  const [current, setCurrent] = useState(null);
  const [history, setHistory] = useState([]);
  const [cap, setCap] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [cr, hr, capr] = await Promise.allSettled([replicationAPI.current(), replicationAPI.history(), replicationAPI.capAnalysis()]);
      if (cr.status === 'fulfilled') setCurrent(cr.value.data);
      if (hr.status === 'fulfilled') setHistory(hr.value.data.slice(0, 50).reverse().map(r => ({ ...r, time: new Date(r.captured_at).toLocaleTimeString() })));
      if (capr.status === 'fulfilled') setCap(capr.value.data);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []);

  const measure = async () => { await replicationAPI.measure(); await load(); };

  const lagColor = (lag) => lag > 10 ? 'var(--danger)' : lag > 5 ? 'var(--warning)' : 'var(--success)';

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600 }}>Módulo 6 — Replicación Distribuida</h2>
        <button className="btn btn-primary" onClick={measure}>📡 Medir Lag Ahora</button>
      </div>

      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        <div className="kpi-card" style={{ borderLeft: `3px solid ${current ? lagColor(current.lag_seconds) : 'var(--border)'}` }}>
          <div className="kpi-label">Lag Actual</div>
          <div className="kpi-value" style={{ color: current ? lagColor(current.lag_seconds) : 'var(--text-muted)' }}>
            {current ? `${current.lag_seconds}s` : '—'}
          </div>
          <div className="kpi-sub">{current?.status || current?.lag_status || '—'}</div>
        </div>
        <div className="kpi-card accent"><div className="kpi-label">Arquitectura</div><div className="kpi-value" style={{ fontSize: 14 }}>Primario-Réplica</div><div className="kpi-sub">PostgreSQL streaming</div></div>
        <div className="kpi-card info"><div className="kpi-label">Primario</div><div className="kpi-value" style={{ fontSize: 14 }}>postgres:5432</div><div className="kpi-sub">Solo escrituras</div></div>
        <div className="kpi-card info"><div className="kpi-label">Réplica</div><div className="kpi-value" style={{ fontSize: 14 }}>postgres:5433</div><div className="kpi-sub">Solo lecturas</div></div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-title">📊 Lag de Replicación — Tiempo Real</div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d45" />
              <XAxis dataKey="time" tick={{ fill: '#8899aa', fontSize: 10 }} interval="preserveStartEnd" />
              <YAxis tick={{ fill: '#8899aa', fontSize: 10 }} unit="s" />
              <Tooltip contentStyle={{ background: '#131d30', border: '1px solid #1e2d45', borderRadius: 8 }} formatter={(v) => [`${v}s`, 'Lag']} />
              <ReferenceLine y={5} stroke="#ffb800" strokeDasharray="5 5" label={{ value: 'Warning 5s', fill: '#ffb800', fontSize: 10 }} />
              <ReferenceLine y={10} stroke="#ff4560" strokeDasharray="5 5" label={{ value: 'Crítico 10s', fill: '#ff4560', fontSize: 10 }} />
              <Line type="monotone" dataKey="lag_seconds" stroke="#00d4aa" strokeWidth={2} dot={false} name="Lag (s)" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-title">📋 Escenarios de Carga</div>
        <table>
          <thead><tr><th>Escenario</th><th>Lag Esperado</th><th>Estado</th><th>Descripción</th></tr></thead>
          <tbody>
            <tr><td>Carga Normal</td><td style={{ fontFamily: 'var(--font-mono)', color: 'var(--success)' }}>≤ 2 seg</td><td><span className="badge badge-success">Aceptable</span></td><td>Tráfico normal de producción</td></tr>
            <tr><td>Carga Media</td><td style={{ fontFamily: 'var(--font-mono)', color: 'var(--warning)' }}>≤ 5 seg</td><td><span className="badge badge-warning">Advertencia</span></td><td>Pico de consultas o batch</td></tr>
            <tr><td>Carga Alta</td><td style={{ fontFamily: 'var(--font-mono)', color: 'var(--danger)' }}>&gt; 10 seg</td><td><span className="badge badge-danger">Crítico</span></td><td>Sobrecarga de escrituras masivas</td></tr>
          </tbody>
        </table>
      </div>

      {cap && (
        <div className="card">
          <div className="card-title">🔺 Análisis del Teorema CAP</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>{cap.justification}</div>
          <div className="grid-3">
            {[['Consistencia', cap.consistency], ['Disponibilidad', cap.availability], ['Tolerancia Particiones', cap.partition_tolerance]].map(([title, data]) => (
              <div key={title} style={{ background: 'var(--bg-secondary)', borderRadius: 8, padding: 14 }}>
                <div style={{ fontWeight: 600, color: 'var(--accent)', marginBottom: 6 }}>{title}</div>
                <div style={{ fontSize: 12, marginBottom: 4 }}><strong>Nivel:</strong> {data.level}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{data.description}</div>
                <div style={{ fontSize: 11, color: 'var(--warning)' }}>⚠️ {data.trade_off}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, padding: 12, background: 'rgba(0,212,170,0.08)', borderRadius: 8, fontSize: 12, color: 'var(--accent)', borderLeft: '3px solid var(--accent)' }}>
            <strong>Decisión adoptada:</strong> {cap.chosen_tradeoff}
          </div>
        </div>
      )}
    </div>
  );
}
