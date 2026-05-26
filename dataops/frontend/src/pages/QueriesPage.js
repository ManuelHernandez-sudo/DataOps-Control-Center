import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { queriesAPI } from '../services/api';

const CAT_COLORS = { Fast: '#00d4aa', Medium: '#0088ff', Slow: '#ffb800', Critical: '#ff4560' };

export default function QueriesPage() {
  const [queries, setQueries] = useState([]);
  const [stats, setStats] = useState({});
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [selected, setSelected] = useState(null);

  const load = async () => {
    try {
      const [qr, sr] = await Promise.all([queriesAPI.list({ limit: 100, category: category || undefined }), queriesAPI.stats()]);
      setQueries(qr.data); setStats(sr.data);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [category]);

  const seed = async () => {
    setMsg('Generando logs...');
    try { await queriesAPI.seed(300); await load(); setMsg('✅ 300 query logs generados'); }
    catch { setMsg('❌ Error'); }
  };

  const statsData = Object.entries(stats).filter(([k]) => k !== 'total').map(([name, value]) => ({ name, value, fill: CAT_COLORS[name] }));

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600 }}>Módulo 3 — Slow Query Analyzer</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-warning btn-sm" onClick={seed}>🌱 Generar Query Logs</button>
        </div>
      </div>
      {msg && <div className="alert alert-success" style={{ marginBottom: 16 }}>{msg}</div>}

      <div className="grid-2" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-title">📊 Distribución por Categoría (Total: {stats.total || 0})</div>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={statsData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d45" />
              <XAxis dataKey="name" tick={{ fill: '#8899aa', fontSize: 11 }} />
              <YAxis tick={{ fill: '#8899aa', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#131d30', border: '1px solid #1e2d45', borderRadius: 8 }} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>{statsData.map((d, i) => <rect key={i} fill={d.fill} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <div className="card-title">🏷️ Clasificación</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {[['Fast', '< 100ms', '#00d4aa'], ['Medium', '100–500ms', '#0088ff'], ['Slow', '500–2000ms', '#ffb800'], ['Critical', '> 2000ms', '#ff4560']].map(([cat, range, color]) => (
              <div key={cat} style={{ padding: '12px', background: 'var(--bg-secondary)', borderRadius: 8, borderLeft: `3px solid ${color}`, cursor: 'pointer' }}
                onClick={() => setCategory(category === cat ? '' : cat)}>
                <div style={{ fontWeight: 600, color }}>{cat}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{range}</div>
                <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{stats[cat] || 0}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div className="card-title">Query Log {category && `— Filtro: ${category}`}</div>
          {category && <button className="btn btn-secondary btn-sm" onClick={() => setCategory('')}>Limpiar filtro</button>}
        </div>
        {loading ? <div className="loading"><div className="spinner" /></div> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Query</th><th>Duración</th><th>Filas</th><th>Índice</th><th>Categoría</th><th>Optimizado</th></tr></thead>
              <tbody>
                {queries.length === 0
                  ? <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Sin datos. Presiona "Generar Query Logs".</td></tr>
                  : queries.map(q => (
                    <tr key={q.id} style={{ cursor: 'pointer' }} onClick={() => setSelected(selected?.id === q.id ? null : q)}>
                      <td style={{ maxWidth: 300 }}><code>{q.query_text}</code></td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: CAT_COLORS[q.category] }}>{q.duration_ms.toFixed(1)} ms</td>
                      <td>{q.rows_returned.toLocaleString()}</td>
                      <td>{q.index_used ? <span className="badge badge-success">{q.index_used}</span> : <span className="badge badge-danger">Full Scan</span>}</td>
                      <td><span className="badge" style={{ background: `${CAT_COLORS[q.category]}22`, color: CAT_COLORS[q.category], borderColor: CAT_COLORS[q.category] }}>{q.category}</span></td>
                      <td>{q.optimized_query ? <span className="badge badge-success">✅ Sí</span> : '—'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-title">📋 Detalle — Antes vs Después de Optimización</div>
          <div className="grid-2">
            <div>
              <div style={{ fontSize: 12, color: 'var(--danger)', marginBottom: 4, fontWeight: 600 }}>❌ Query Original ({selected.duration_ms.toFixed(1)} ms)</div>
              <code style={{ display: 'block', background: 'var(--bg-secondary)', padding: 12, borderRadius: 8, fontSize: 12, color: 'var(--text-primary)' }}>{selected.query_text}</code>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'var(--success)', marginBottom: 4, fontWeight: 600 }}>
                ✅ Query Optimizada {selected.optimized_duration_ms ? `(${selected.optimized_duration_ms.toFixed(1)} ms)` : '(no disponible)'}
              </div>
              <code style={{ display: 'block', background: 'var(--bg-secondary)', padding: 12, borderRadius: 8, fontSize: 12, color: selected.optimized_query ? 'var(--accent)' : 'var(--text-muted)' }}>
                {selected.optimized_query || 'Sin optimización registrada'}
              </code>
            </div>
          </div>
          {selected.optimized_duration_ms && (
            <div style={{ marginTop: 12, fontSize: 13, color: 'var(--success)' }}>
              ⚡ Mejora: <strong>{((1 - selected.optimized_duration_ms / selected.duration_ms) * 100).toFixed(0)}%</strong> más rápido ({selected.duration_ms.toFixed(1)}ms → {selected.optimized_duration_ms.toFixed(1)}ms)
            </div>
          )}
        </div>
      )}
    </div>
  );
}
