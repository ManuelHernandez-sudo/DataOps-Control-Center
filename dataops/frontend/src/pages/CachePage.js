import React, { useState, useEffect } from 'react';
import { cacheAPI } from '../services/api';

export default function CachePage() {
  const [stats, setStats] = useState(null);
  const [demoResult, setDemoResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const load = async () => {
    try { const r = await cacheAPI.stats(); setStats(r.data); }
    catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const runDemo = async () => {
    setMsg('⏳ Ejecutando demo de caché...');
    try { const r = await cacheAPI.demo(); setDemoResult(r.data); await load(); setMsg('✅ Demo completado'); }
    catch { setMsg('❌ Error en demo'); }
  };

  const invalidate = async () => {
    try { const r = await cacheAPI.invalidate(); setMsg(`✅ ${r.data.invalidated_keys} claves invalidadas`); await load(); }
    catch { setMsg('❌ Error'); }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600 }}>Módulo 7 — Caché con Redis</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary" onClick={runDemo}>⚡ Demo Cache Hit/Miss</button>
          <button className="btn btn-danger" onClick={invalidate}>🗑 Invalidar Caché</button>
        </div>
      </div>
      {msg && <div className={`alert ${msg.startsWith('✅') ? 'alert-success' : msg.startsWith('⏳') ? 'alert-warning' : 'alert-error'}`} style={{ marginBottom: 16 }}>{msg}</div>}

      {loading ? <div className="loading"><div className="spinner" /></div> : stats && (
        <div className="kpi-grid" style={{ marginBottom: 16 }}>
          <div className="kpi-card accent"><div className="kpi-label">Cache Hits</div><div className="kpi-value">{stats.hits}</div></div>
          <div className="kpi-card warning"><div className="kpi-label">Cache Misses</div><div className="kpi-value">{stats.misses}</div></div>
          <div className="kpi-card accent"><div className="kpi-label">Hit Ratio</div><div className="kpi-value">{stats.hit_ratio}%</div></div>
          <div className="kpi-card info"><div className="kpi-label">Tiempo Con Caché</div><div className="kpi-value" style={{ fontSize: 20 }}>{stats.avg_cache_ms} ms</div></div>
          <div className="kpi-card danger"><div className="kpi-label">Tiempo Sin Caché</div><div className="kpi-value" style={{ fontSize: 20 }}>{stats.avg_db_ms} ms</div></div>
          <div className="kpi-card accent"><div className="kpi-label">Speedup</div><div className="kpi-value">{stats.speedup}x</div></div>
        </div>
      )}

      {demoResult && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-title">🔬 Resultado Demo: Cache Hit vs Cache Miss</div>
          <div className="grid-2">
            <div style={{ background: 'var(--bg-secondary)', borderRadius: 8, padding: 16, borderLeft: '3px solid var(--danger)' }}>
              <div style={{ fontWeight: 600, color: 'var(--danger)', marginBottom: 8 }}>❌ Primera Llamada (Cache Miss)</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700 }}>{demoResult.first_call?.duration_ms} ms</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Fuente: {demoResult.first_call?.source}</div>
            </div>
            <div style={{ background: 'var(--bg-secondary)', borderRadius: 8, padding: 16, borderLeft: '3px solid var(--success)' }}>
              <div style={{ fontWeight: 600, color: 'var(--success)', marginBottom: 8 }}>✅ Segunda Llamada (Cache Hit)</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700 }}>{demoResult.second_call?.duration_ms} ms</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Fuente: {demoResult.second_call?.source}</div>
            </div>
          </div>
          <div style={{ marginTop: 16, textAlign: 'center', fontSize: 18, fontWeight: 700, color: 'var(--accent)' }}>
            ⚡ {demoResult.speedup}
          </div>
        </div>
      )}

      {stats?.redis && (
        <div className="card">
          <div className="card-title">🔴 Estado Redis</div>
          <div className="grid-3">
            {[['Memoria Usada', stats.redis.used_memory_human], ['Clientes Conectados', stats.redis.connected_clients],
              ['Comandos Procesados', stats.redis.total_commands_processed?.toLocaleString()],
              ['Keyspace Hits', stats.redis.keyspace_hits?.toLocaleString()],
              ['Keyspace Misses', stats.redis.keyspace_misses?.toLocaleString()],
              ['Uptime', `${Math.floor(stats.redis.uptime_in_seconds / 3600)}h`]
            ].map(([label, value]) => (
              <div key={label} style={{ padding: 12, background: 'var(--bg-secondary)', borderRadius: 8 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent)' }}>{value ?? '—'}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)' }}>
            TTL por defecto: 300 segundos | Estrategia: allkeys-lru | Invalidación: TTL + manual por evento
          </div>
        </div>
      )}
    </div>
  );
}
