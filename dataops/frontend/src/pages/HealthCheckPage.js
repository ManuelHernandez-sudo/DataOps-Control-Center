import React, { useState, useEffect } from 'react';
import { healthAPI } from '../services/api';

export default function HealthCheckPage() {
  const [status, setStatus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const load = async () => {
    try { const r = await healthAPI.status(); setStatus(r.data); }
    catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []);

  const runCheck = async () => {
    setMsg('Ejecutando...');
    try { await healthAPI.run(); await load(); setMsg('✅ Health check completado'); }
    catch { setMsg('❌ Error'); }
  };

  const healthColor = { Healthy: 'badge-success', Warning: 'badge-warning', Critical: 'badge-danger' };
  const dotClass = { Healthy: 'dot-green', Warning: 'dot-yellow', Critical: 'dot-red' };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600 }}>Módulo 2 — Health Check Automático</h2>
        <button className="btn btn-primary" onClick={runCheck}>▶ Ejecutar Health Check</button>
      </div>
      {msg && <div className="alert alert-success" style={{ marginBottom: 16 }}>{msg}</div>}
      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
        ⏱ Job automático cada 60 segundos | Umbrales: CPU &gt;85% = Warning, &gt;95% = Critical | Memoria &gt;90% = Critical
      </div>
      {loading ? <div className="loading"><div className="spinner" /></div> :
        status.length === 0
          ? <div className="card" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>
              Registra conexiones y ejecuta el health check para ver métricas.
            </div>
          : <div style={{ display: 'grid', gap: 16 }}>
              {status.map(m => (
                <div key={m.db_id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className={`dot ${dotClass[m.health]}`} />
                      <span style={{ fontWeight: 600 }}>DB #{m.db_id}</span>
                    </div>
                    <span className={`badge ${healthColor[m.health]}`}>{m.health}</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 12 }}>
                    {[['CPU', m.cpu, '%'], ['Memoria', m.memory, '%'], ['Conexiones', m.connections, ''],
                      ['Locks', m.locks, ''], ['Deadlocks', m.deadlocks, ''], ['Disco', m.disk_usage, '%']].map(([label, val, unit]) => (
                      <div key={label} style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</div>
                        <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'var(--font-mono)',
                          color: (label === 'CPU' && val > 85) || (label === 'Deadlocks' && val > 3) || (label === 'Disco' && val > 90) ? 'var(--danger)'
                            : (label === 'CPU' && val > 70) ? 'var(--warning)' : 'var(--accent)' }}>
                          {typeof val === 'number' ? val.toFixed(1) : val}{unit}
                        </div>
                        <div className="progress" style={{ marginTop: 4 }}>
                          {unit === '%' && <div className="progress-bar" style={{ width: `${Math.min(val, 100)}%`,
                            background: val > 85 ? 'var(--danger)' : val > 70 ? 'var(--warning)' : 'var(--success)' }} />}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 12 }}>
                    Capturado: {m.capture_time ? new Date(m.capture_time).toLocaleString() : '—'}
                  </div>
                </div>
              ))}
            </div>
      }
    </div>
  );
}
