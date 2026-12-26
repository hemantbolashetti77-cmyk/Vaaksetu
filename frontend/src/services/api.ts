import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000,
});

// Attach JWT Bearer token automatically on every API request
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('asha_ht_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401 && !String(err?.config?.url || '').includes('/auth/login')) {
      sessionStorage.removeItem('asha_ht_token');
      sessionStorage.removeItem('asha_ht_user');
    }
    return Promise.reject(err);
  },
);

export default api;
