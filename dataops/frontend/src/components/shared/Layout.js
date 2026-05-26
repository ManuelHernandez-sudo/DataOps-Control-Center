import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../App';

const NAV = [
  { section: 'General' },
  { path: '/', icon: '📊', label: 'Dashboard BI' },
  { section: 'Módulos' },
  { path: '/connections', icon: '🔌', label: 'Conexiones (M1)' },
  { path: '/health', icon: '💓', label: 'Health Check (M2)' },
  { path: '/queries', icon: '🔍', label: 'Slow Queries (M3)' },
  { path: '/concurrency', icon: '⚡', label: 'Concurrencia (M4)' },
  { path: '/backup', icon: '💾', label: 'Backup & Recovery (M5)' },
  { path: '/replication', icon: '🔄', label: 'Replicación (M6)' },
  { path: '/cache', icon: '🚀', label: 'Caché Redis (M7)' },
  { section: 'Alertas' },
  { path: '/alerts', icon: '🔔', label: 'Motor de Alertas (M9)' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h2>⚡ DataOps CC</h2>
          <span>Control Center v1.0</span>
        </div>
        <nav className="sidebar-nav">
          {NAV.map((item, i) =>
            item.section
              ? <div key={i} className="sidebar-section">{item.section}</div>
              : <div key={i}
                  className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
                  onClick={() => navigate(item.path)}>
                  <span className="icon">{item.icon}</span>
                  <span>{item.label}</span>
                </div>
          )}
        </nav>
        <div style={{padding:'16px',borderTop:'1px solid var(--border)'}}>
          <div style={{fontSize:12,color:'var(--text-muted)',marginBottom:8}}>👤 {user}</div>
          <button className="btn btn-secondary btn-sm" style={{width:'100%'}} onClick={logout}>Cerrar sesión</button>
        </div>
      </aside>
      <div className="main-content">
        <header className="topbar">
          <span className="topbar-title">
            {NAV.find(n => n.path === location.pathname)?.label || 'DataOps Control Center'}
          </span>
          <div className="topbar-right">
            <span style={{fontSize:12,color:'var(--text-muted)'}}>
              🟢 Sistema Operativo
            </span>
          </div>
        </header>
        <div className="page-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
