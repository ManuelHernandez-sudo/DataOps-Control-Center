import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  login: (username, password) => api.post('/api/auth/login', { username, password }),
  register: (data) => api.post('/api/auth/register', data),
  seedAdmin: () => api.post('/api/auth/seed-admin'),
};

export const connectionsAPI = {
  list: () => api.get('/api/connections/'),
  create: (data) => api.post('/api/connections/', data),
  delete: (id) => api.delete(`/api/connections/${id}`),
  test: (id) => api.post(`/api/connections/${id}/test`),
};

export const healthAPI = {
  status: () => api.get('/api/health/status'),
  history: (dbId) => api.get(`/api/health/${dbId}/history`),
  run: () => api.post('/api/health/run'),
};

export const metricsAPI = {
  overview: () => api.get('/api/metrics/overview'),
};

export const queriesAPI = {
  list: (params) => api.get('/api/queries/', { params }),
  top: () => api.get('/api/queries/top'),
  stats: () => api.get('/api/queries/stats'),
  seed: (count = 200) => api.post('/api/queries/seed', null, { params: { count } }),
};

export const concurrencyAPI = {
  simulate: (dbId = 1, numUsers = 100) => api.post('/api/concurrency/simulate', null, { params: { db_id: dbId, num_users: numUsers } }),
  stats: () => api.get('/api/concurrency/stats'),
  deadlocks: () => api.get('/api/concurrency/deadlocks'),
};

export const backupAPI = {
  run: (params) => api.post('/api/backup/run', null, { params }),
  snapshot: (params) => api.post('/api/backup/snapshot', null, { params }),
  restore: (backupId) => api.post(`/api/backup/restore/${backupId}`),
  history: (params) => api.get('/api/backup/history', { params }),
  sla: () => api.get('/api/backup/sla'),
  demoChain: () => api.post('/api/backup/demo-chain'),
};

export const replicationAPI = {
  current: () => api.get('/api/replication/current'),
  measure: () => api.post('/api/replication/measure'),
  history: () => api.get('/api/replication/history'),
  capAnalysis: () => api.get('/api/replication/cap-analysis'),
};

export const cacheAPI = {
  stats: () => api.get('/api/cache/stats'),
  invalidate: () => api.post('/api/cache/invalidate'),
  demo: () => api.get('/api/cache/demo'),
};

export const alertsAPI = {
  list: (params) => api.get('/api/alerts/', { params }),
  rules: () => api.get('/api/alerts/rules'),
  updateRule: (id, data) => api.patch(`/api/alerts/rules/${id}`, data),
  resolve: (id) => api.post(`/api/alerts/${id}/resolve`),
  summary: () => api.get('/api/alerts/summary'),
};

export const dashboardAPI = {
  overview: () => api.get('/api/dashboard/overview'),
  availability: () => api.get('/api/dashboard/availability'),
  heatmap: () => api.get('/api/dashboard/heatmap'),
  timeline: (params) => api.get('/api/dashboard/performance-timeline', { params }),
};

export default api;
