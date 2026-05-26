import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { authAPI } from '../services/api';

export default function LoginPage() {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const res = await authAPI.login(username, password);
      login(res.data.access_token, res.data.username);
      navigate('/');
    } catch { setError('Credenciales incorrectas. Usa admin / admin123'); }
    finally { setLoading(false); }
  };

  return (
    <div className="login-page">
      <div className="login-box">
        <h1>⚡ DataOps</h1>
        <p>Control Center — Plataforma de Monitoreo</p>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label>Usuario</label>
            <input value={username} onChange={e => setUsername(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Contraseña</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          <button className="btn btn-primary" style={{width:'100%',justifyContent:'center'}} disabled={loading}>
            {loading ? 'Entrando...' : 'Ingresar'}
          </button>
        </form>
        <div style={{marginTop:12,textAlign:'center',fontSize:12,color:'var(--text-muted)'}}>
          Usuario: <b style={{color:'var(--accent)'}}>admin</b> / Contraseña: <b style={{color:'var(--accent)'}}>admin123</b>
        </div>
        <button className="btn btn-secondary" style={{width:'100%',justifyContent:'center',fontSize:12,marginTop:10}}
          onClick={() => authAPI.seedAdmin().catch(()=>{})}>
          Crear usuario admin
        </button>
      </div>
    </div>
  );
}
