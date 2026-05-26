import React, { useState, useEffect } from 'react';
import { connectionsAPI } from '../services/api';

const MOTORS = ['PostgreSQL', 'SQL Server', 'Oracle'];
const PORTS = { PostgreSQL: 5432, 'SQL Server': 1433, Oracle: 1521 };

export default function ConnectionsPage() {
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({ nombre: '', motor: 'PostgreSQL', host: 'postgres_primary', port: 5432, database_name: 'dataops_primary', user_name: 'dataops', password: 'dataops_pass' });

  const load = async () => {
    try { const r = await connectionsAPI.list(); setConnections(r.data); }
    catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await connectionsAPI.create(form);
      setMsg('✅ Conexión registrada exitosamente'); setShowForm(false); load();
    } catch (err) { setMsg('❌ ' + (err.response?.data?.detail || 'Error al crear')); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Eliminar esta conexión?')) return;
    await connectionsAPI.delete(id); load();
  };

  const handleTest = async (id) => {
    try { const r = await connectionsAPI.test(id); setMsg(r.data.success ? '✅ Conexión exitosa' : '❌ No se pudo conectar'); }
    catch { setMsg('❌ Error al probar'); }
  };

  const statusColor = { ACTIVE: 'badge-success', INACTIVE: 'badge-muted', ERROR: 'badge-danger' };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600 }}>Módulo 1 — Registro de Motores</h2>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancelar' : '+ Nueva Conexión'}
        </button>
      </div>

      {msg && <div className={`alert ${msg.startsWith('✅') ? 'alert-success' : 'alert-error'}`} onClick={() => setMsg('')}>{msg}</div>}

      {showForm && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-title">Nueva Conexión</div>
          <form onSubmit={handleSubmit}>
            <div className="grid-2">
              <div className="form-group"><label>Nombre / Alias</label><input required value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} placeholder="Mi Base PostgreSQL" /></div>
              <div className="form-group"><label>Motor</label>
                <select value={form.motor} onChange={e => setForm({ ...form, motor: e.target.value, port: PORTS[e.target.value] })}>
                  {MOTORS.map(m => <option key={m}>{m}</option>)}
                </select>
              </div>
              <div className="form-group"><label>Host</label><input required value={form.host} onChange={e => setForm({ ...form, host: e.target.value })} /></div>
              <div className="form-group"><label>Puerto</label><input type="number" required value={form.port} onChange={e => setForm({ ...form, port: +e.target.value })} /></div>
              <div className="form-group"><label>Base de Datos</label><input required value={form.database_name} onChange={e => setForm({ ...form, database_name: e.target.value })} /></div>
              <div className="form-group"><label>Usuario</label><input required value={form.user_name} onChange={e => setForm({ ...form, user_name: e.target.value })} /></div>
              <div className="form-group"><label>Contraseña (cifrada al guardar)</label><input type="password" required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></div>
            </div>
            <button type="submit" className="btn btn-primary">Registrar Conexión</button>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-title">Conexiones Registradas ({connections.length})</div>
        {loading ? <div className="loading"><div className="spinner" /></div> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Nombre</th><th>Motor</th><th>Host:Puerto</th><th>Base</th><th>Usuario</th><th>Status</th><th>Último Check</th><th>Acciones</th></tr></thead>
              <tbody>
                {connections.length === 0
                  ? <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No hay conexiones. Registra una.</td></tr>
                  : connections.map(c => (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.nombre}</td>
                      <td><span className="badge badge-info">{c.motor}</span></td>
                      <td><code>{c.host}:{c.port}</code></td>
                      <td>{c.database_name}</td>
                      <td>{c.user_name}</td>
                      <td><span className={`badge ${statusColor[c.status]}`}>{c.status}</span></td>
                      <td style={{ fontSize: 11 }}>{c.last_check ? new Date(c.last_check).toLocaleString() : '—'}</td>
                      <td>
                        <button className="btn btn-secondary btn-sm" style={{ marginRight: 4 }} onClick={() => handleTest(c.id)}>Test</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(c.id)}>Eliminar</button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: 16, fontSize: 13, color: 'var(--text-secondary)' }}>
        <div className="card-title">🔐 Seguridad</div>
        Las contraseñas se almacenan cifradas con <strong>Fernet (AES-256)</strong> derivado de la clave secreta del servidor.
        Nunca se guardan en texto plano. La conectividad se valida al momento del registro.
      </div>
    </div>
  );
}
