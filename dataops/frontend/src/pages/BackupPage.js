import React, { useState, useEffect } from 'react';
import { backupAPI } from '../services/api';

const TYPE_COLORS = { FULL: '#0088ff', DIFF: '#00d4aa', INC: '#ffb800', SNAPSHOT: '#ff6b35' };
const STATUS_CLASS = { SUCCESS: 'badge-success', FAILED: 'badge-danger', RUNNING: 'badge-warning' };

export default function BackupPage() {
  const [history, setHistory] = useState([]);
  const [sla, setSla] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [snapName, setSnapName] = useState('PRE_DEPLOY');

  const load = async () => {
    try {
      const [hr, sr] = await Promise.all([backupAPI.history({}), backupAPI.sla()]);
      setHistory(hr.data); setSla(sr.data);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const runBackup = async (tipo) => {
    setMsg(`⏳ Ejecutando backup ${tipo}...`);
    try { const r = await backupAPI.run({ db_id: 1, tipo }); await load(); setMsg(`✅ Backup ${tipo} completado — ${r.data.size_mb} MB | Hash: ${r.data.hash_md5}`); }
    catch { setMsg('❌ Error al ejecutar backup'); }
  };

  const runChain = async () => {
    setMsg('⏳ Ejecutando cadena FULL → DIFF → INC...');
    try { const r = await backupAPI.demoChain(); await load(); setMsg(`✅ Cadena completada: ${r.data.chain.map(c => c.type).join(' → ')}`); }
    catch { setMsg('❌ Error'); }
  };

  const runSnapshot = async () => {
    setMsg(`⏳ Creando snapshot ${snapName}...`);
    try { await backupAPI.snapshot({ name: snapName }); await load(); setMsg(`✅ Snapshot "${snapName}" creado`); }
    catch { setMsg('❌ Error'); }
  };

  const restore = async (id, rp) => {
    if (!window.confirm(`¿Restaurar snapshot "${rp}"? (Se simulará un DROP TABLE previo)`)) return;
    setMsg('⏳ Restaurando...');
    try { const r = await backupAPI.restore(id); setMsg(`✅ ${r.data.message} | RTO: ${Math.round(r.data.rto_seconds / 60)} min`); }
    catch { setMsg('❌ Error en restauración'); }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600 }}>Módulo 5 — Backup, Recovery y Nube</h2>
      </div>
      {msg && <div className={`alert ${msg.startsWith('✅') ? 'alert-success' : msg.startsWith('⏳') ? 'alert-warning' : 'alert-error'}`} style={{ marginBottom: 16 }}>{msg}</div>}

      {/* SLA */}
      {sla && (
        <div className="kpi-grid" style={{ marginBottom: 16 }}>
          <div className="kpi-card accent"><div className="kpi-label">SLA Cumplimiento</div><div className="kpi-value">{sla.sla_pct}%</div></div>
          <div className="kpi-card info"><div className="kpi-label">Total Backups</div><div className="kpi-value">{sla.total_backups}</div></div>
          <div className="kpi-card accent"><div className="kpi-label">Exitosos</div><div className="kpi-value">{sla.sla_met}</div></div>
          <div className="kpi-card warning"><div className="kpi-label">RPO Objetivo</div><div className="kpi-value">{sla.rpo_target_min} min</div></div>
          <div className="kpi-card info"><div className="kpi-label">RTO Objetivo</div><div className="kpi-value">{sla.rto_target_min} min</div></div>
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-title">▶ Ejecutar Backup</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button className="btn btn-secondary" onClick={() => runBackup('FULL')}>💾 Full Backup</button>
            <button className="btn btn-secondary" onClick={() => runBackup('DIFF')}>📂 Differential Backup</button>
            <button className="btn btn-secondary" onClick={() => runBackup('INC')}>➕ Incremental Backup</button>
            <button className="btn btn-primary" onClick={runChain}>🔗 Demo Cadena FULL → DIFF → INC</button>
          </div>
        </div>
        <div className="card">
          <div className="card-title">📸 Snapshots</div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <select value={snapName} onChange={e => setSnapName(e.target.value)} style={{ flex: 1 }}>
              <option>PRE_DEPLOY</option>
              <option>PRE_TEST</option>
              <option>PRE_IMPORT</option>
            </select>
            <button className="btn btn-primary" onClick={runSnapshot}>Crear</button>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Los snapshots se utilizan para simular escenarios de desastre (DROP TABLE) y demostrar la restauración completa con medición de RPO y RTO.
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">📋 Historial de Backups</div>
        {loading ? <div className="loading"><div className="spinner" /></div> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Tipo</th><th>Status</th><th>Tamaño</th><th>Duración</th><th>Restore Point</th><th>SLA</th><th>Nube</th><th>Acción</th></tr></thead>
              <tbody>
                {history.length === 0
                  ? <tr><td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Sin backups. Ejecuta uno.</td></tr>
                  : history.map(b => (
                    <tr key={b.id}>
                      <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>#{b.id}</td>
                      <td><span className="badge" style={{ background: `${TYPE_COLORS[b.tipo]}22`, color: TYPE_COLORS[b.tipo], borderColor: TYPE_COLORS[b.tipo] }}>{b.tipo}</span></td>
                      <td><span className={`badge ${STATUS_CLASS[b.status]}`}>{b.status}</span></td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{b.size_mb ? `${b.size_mb.toFixed(3)} MB` : '—'}</td>
                      <td>{b.duration_seconds ? `${b.duration_seconds.toFixed(1)}s` : '—'}</td>
                      <td><code>{b.restore_point || '—'}</code></td>
                      <td>{b.sla_met === true ? <span className="badge badge-success">✅ Sí</span> : b.sla_met === false ? <span className="badge badge-danger">❌ No</span> : '—'}</td>
                      <td>{b.cloud_url ? <span className="badge badge-success">☁️ OK</span> : <span className="badge badge-muted">Local</span>}</td>
                      <td>{b.status === 'SUCCESS' && <button className="btn btn-warning btn-sm" onClick={() => restore(b.id, b.restore_point)}>Restaurar</button>}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
