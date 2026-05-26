import React, { createContext, useContext, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import Layout from './components/shared/Layout';
import DashboardPage from './pages/DashboardPage';
import ConnectionsPage from './pages/ConnectionsPage';
import HealthCheckPage from './pages/HealthCheckPage';
import QueriesPage from './pages/QueriesPage';
import ConcurrencyPage from './pages/ConcurrencyPage';
import BackupPage from './pages/BackupPage';
import ReplicationPage from './pages/ReplicationPage';
import CachePage from './pages/CachePage';
import AlertsPage from './pages/AlertsPage';

export const AuthContext = createContext(null);

export function useAuth() { return useContext(AuthContext); }

function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(localStorage.getItem('username'));

  const login = (tkn, username) => {
    localStorage.setItem('token', tkn);
    localStorage.setItem('username', username);
    setToken(tkn);
    setUser(username);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ token, user, login, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

function PrivateRoute({ children }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? children : <Navigate to="/login" />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
            <Route index element={<DashboardPage />} />
            <Route path="connections" element={<ConnectionsPage />} />
            <Route path="health" element={<HealthCheckPage />} />
            <Route path="queries" element={<QueriesPage />} />
            <Route path="concurrency" element={<ConcurrencyPage />} />
            <Route path="backup" element={<BackupPage />} />
            <Route path="replication" element={<ReplicationPage />} />
            <Route path="cache" element={<CachePage />} />
            <Route path="alerts" element={<AlertsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
