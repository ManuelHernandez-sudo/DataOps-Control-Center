import React, { useState, useEffect } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { concurrencyAPI } from '../services/api';

export default function ConcurrencyPage() {
  const [stats, setStats] = useState({});
  const [deadlocks, setDeadlocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState(null);
  const [numUsers, setNumUsers] = useState(100);

  const load = async () => {
    try {
      const [sr, dr] = await Promise.all([concurrencyAPI.stats(), concurrencyAPI.deadlocks()]);
      setStats(sr.data); setDeadlocks(dr.data);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const simulate = async () => {
    setSimulating(true); setSimResult(null);
    try {
      const r = await concurrencyAPI.simulate(1, numUsers);
      setSimResult(r.data); await load();
    } catch (e) { setSimResult({ error: 'Simulación fallida' }); }
    finally { setSimulating(false); }
  };

  const lockColors = { SHARED: '#00d4aa', EXCLUSIVE: '#0088ff', DEADLOCK: '#ff4560', TIMEOUT: '#ffb800' };
  const lockData = Object.entries(stats).filter(([k]) => k !== 'total').map(([name, value]) => ({ name, value }));
  const opsData = simResult?.operations ? Object.entries(simResult.operations).map(([name, value]) => ({ name, value })) : [];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600 }}>Módulo 4 — Simulación de Concurrencia</h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="number" value={numUsers} onChange={e => setNumUsers(+e.target.value)} min={10} max={500} style={{ width: 80 }} />
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>usuarios</span>
          <button className="btn btn-primary" onClick={simulate} disabled={simulating}>
            {simulating ? '⏳ Simulando...' : '▶ Simular Concurrencia'}
          </button>
        </div>
      </div>

      {simResult && !simResult.error && (
        <div className="kpi-grid" style={{ marginBottom: 16 }}>
          <div className="kpi-card accent"><div className="kpi-label">Transacciones</div><div className="kpi-value">{simResult.total_transactions}</div></div>
          <div className="kpi-card danger"><div className="kpi-label">Deadlocks Detectados</div><div className="kpi-value">{simResult.deadlocks_detected}</div></div>
          <div className="kpi-card accent"><div className="kpi-label">Deadlocks Resueltos</div><div className="kpi-value">{simResult.deadlocks_resolved}</div></div>
          <div className="kpi-card warning"><div className="kpi-label">Wait Time Prom.</div><div className="kpi-value">{simResult.avg_wait_time_ms} ms</div></div>
          <div className="kpi-card info"><div className="kpi-label">Timeouts</div><div className="kpi-value">{simResult.timeouts}</div></div>
        </div>
      )}

      {simResult && !simResult.error && opsData.length > 0 && (
        <div className="grid-2" style={{ marginBottom: 16 }}>
          <div className="card">
            <div className="card-title">Operaciones por Tipo</div>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={opsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2d45" />
                <XAxis dataKey="name" tick={{ fill: '#8899aa', fontSize: 11 }} />
                <YAxis tick={{ fill: '#8899aa', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#131d30', border: '1px solid #1e2d45', borderRadius: 8 }} />
                <Bar dataKey="value" fill="#0088ff" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="card">
            <div className="card-title">Tipos de Lock — Histórico</div>
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={lockData} cx="50%" cy="50%" outerRadius={65} dataKey="value" label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                  {lockData.map((d, i) => <Cell key={i} fill={lockColors[d.name] || '#8899aa'} />)}
                </Pie>
                <Tooltip contentStyle={{ background: '#131d30', border: '1px solid #1e2d45', borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {loading ? <div className="loading"><div className="spinner" /></div> : (
        <div className="card">
          <div className="card-title">🔒 Deadlocks Recientes — Detectados y Resueltos Automáticamente</div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Sesión</th><th>Operación</th><th>Wait Time</th><th>Lock Type</th><th>Resuelto</th><th>Timestamp</th></tr></thead>
              <tbody>
                {deadlocks.length === 0
                  ? <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Sin deadlocks. Ejecuta la simulación.</td></tr>
                  : deadlocks.map(d => (
                    <tr key={d.id}>
                      <td><code>{d.session}</code></td>
                      <td>{d.operacion}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--warning)' }}>{d.wait_time.toFixed(1)} ms</td>
                      <td><span className="badge badge-danger">DEADLOCK</span></td>
                      <td>{d.resolved ? <span className="badge badge-success">✅ Sí</span> : <span className="badge badge-warning">Pendiente</span>}</td>
                      <td style={{ fontSize: 11 }}>{new Date(d.inicio).toLocaleString()}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
