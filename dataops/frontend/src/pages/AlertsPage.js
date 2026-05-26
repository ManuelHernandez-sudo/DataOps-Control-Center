import React, { useState, useEffect } from 'react';
import { alertsAPI } from '../services/api';

export default function AlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState('alerts');

  const load = async () => {
    try {
      const [ar, rr] = await Promise.all([alertsAPI.list({ limit: 100 }), alertsAPI.rules()]);
      setAlerts(ar.data); setRules(rr.data);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, []);

  const resolve = async (id) => {
    try { await alertsAPI.resolve(id); await load(); setMsg('✅ Alerta resuelta'); }
    catch { setMsg('❌ Error'); }
  };

  const updateRule = async (id, data) => {
    try { await alertsAPI.updateRule(id, data); await load(); setMsg('✅ Regla actualizada sin redeploy'); }
    catch { setMsg('❌ Error'); }
  };

  const sevColor = { WARNING: 'badge-warning', CRITICAL: 'badge-danger', INFO: 'badge-info' };
  const statusColor = { OPEN: 'badge-danger', ACKNOWLEDGED: 'badge-warning', RESOLVED: 'badge-success' };
  const critical = alerts.filter(a => a.severidad === 'CRITICAL' && a.status === 'OPEN');
  const warning = alerts.filter(a => a.severidad === 'WARNING' && a.status === 'OPEN');

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600 }}>Módulo 9 — Motor de Alertas</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          {critical.length > 0 && <span className="badge badge-danger" style={{ fontSize: 13, padding: '5px 12px' }}>🚨 {critical.length} Críticas</span>}
          {warning.length > 0 && <span className="badge badge-warning" style={{ fontSize: 13, padding: '5px 12px' }}>⚠️ {warning.length} Warnings</span>}
        </div>
      </div>
      {msg && <div className="alert alert-success" style={{ marginBottom: 16 }} onClick={() => setMsg('')}>{msg}</div>}

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {['alerts', 'rules'].map(t => (
          <button key={t} className={`btn ${tab === t ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab(t)}>
            {t === 'alerts' ? `📋 Alertas (${alerts.length})` : '⚙️ Reglas'}
          </button>
        ))}
      </div>

      {loading ? <div className="loading"><div className="spinner" /></div> : tab === 'alerts' ? (
        <div className="card">
          <div className="card-title">Registro de Alertas — ALERT_LOG</div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Condición</th><th>Valor Actual</th><th>Umbral</th><th>Severidad</th><th>Acción</th><th>Status</th><th>Email</th><th>Timestamp</th><th></th></tr></thead>
              <tbody>
                {alerts.length === 0
                  ? <tr><td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Sin alertas — el motor evalúa cada 60s automáticamente.</td></tr>
                  : alerts.map(a => (
                    <tr key={a.id}>
                      <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{a.condicion}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: a.severidad === 'CRITICAL' ? 'var(--danger)' : 'var(--warning)' }}>{a.valor_actual}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{a.umbral}</td>
                      <td><span className={`badge ${sevColor[a.severidad]}`}>{a.severidad}</span></td>
                      <td style={{ fontSize: 12 }}>{a.accion}</td>
                      <td><span className={`badge ${statusColor[a.status]}`}>{a.status}</span></td>
                      <td>{a.email_sent ? '✅' : '—'}</td>
                      <td style={{ fontSize: 11 }}>{new Date(a.created_at).toLocaleString()}</td>
                      <td>{a.status === 'OPEN' && <button className="btn btn-secondary btn-sm" onClick={() => resolve(a.id)}>Resolver</button>}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-title">⚙️ Reglas de Alerta — Configurables sin Redeploy</div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Nombre</th><th>Condición</th><th>Campo</th><th>Umbral</th><th>Severidad</th><th>Acción</th><th>Email</th><th>Activa</th></tr></thead>
              <tbody>
                {rules.map(r => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.nombre}</td>
                    <td><code>{r.condicion}</code></td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{r.campo}</td>
                    <td>
                      <input type="number" defaultValue={r.umbral} style={{ width: 70 }}
                        onBlur={e => updateRule(r.id, { umbral: +e.target.value })} />
                    </td>
                    <td><span className={`badge ${sevColor[r.severidad]}`}>{r.severidad}</span></td>
                    <td style={{ fontSize: 12 }}>{r.accion}</td>
                    <td>
                      <input type="checkbox" defaultChecked={r.send_email}
                        onChange={e => updateRule(r.id, { send_email: e.target.checked })} />
                    </td>
                    <td>
                      <input type="checkbox" defaultChecked={r.is_active}
                        onChange={e => updateRule(r.id, { is_active: e.target.checked })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)' }}>
            ✅ Los umbrales y reglas se actualizan en tiempo real mediante PATCH /api/alerts/rules/:id — sin reiniciar la aplicación.
          </div>
        </div>
      )}
    </div>
  );
}
