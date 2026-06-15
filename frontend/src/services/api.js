import axios from 'axios';

// In dev, leave VITE_API_URL empty to use the Vite proxy ('/api').
// In production, set VITE_API_URL to the deployed backend origin, e.g. https://retinai-api.onrender.com
const API_BASE = import.meta.env.VITE_API_URL || '';

const API = axios.create({
  baseURL: `${API_BASE}/api`,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-refresh on 401
API.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refresh = localStorage.getItem('refresh_token');
      if (refresh) {
        try {
          const { data } = await axios.post(`${API_BASE}/api/auth/token/refresh/`, { refresh });
          localStorage.setItem('access_token', data.access);
          original.headers.Authorization = `Bearer ${data.access}`;
          return API(original);
        } catch {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(err);
  }
);

// ─── Auth ─────────────────────────────────────────────────────────
export const authAPI = {
  login:           (data)   => API.post('/auth/login/', data),
  googleLogin:     (credential) => API.post('/auth/google/', { credential }),
  register:        (data)   => API.post('/auth/register/', data),
  refresh:         (refresh) => API.post('/auth/token/refresh/', { refresh }),
  forgotPassword:  (email)  => API.post('/auth/forgot-password/', { email }),
  getProfile:      ()       => API.get('/auth/profile/'),
  updateProfile:   (data)   => API.patch('/auth/profile/', data),
  changePassword:  (data)   => API.post('/auth/change-password/', data),
};

// ─── Predictions ───────────────────────────────────────────────────
export const predictAPI = {
  upload: (formData) =>
    API.post('/predictions/predict/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getHistory:     (params) => API.get('/predictions/history/', { params }),
  getById:        (id)     => API.get(`/predictions/${id}/`),
  downloadReport: (id)     => API.get(`/predictions/${id}/report/`, { responseType: 'blob' }),
};

// ─── Admin ─────────────────────────────────────────────────────────
export const adminAPI = {
  getUsers:          (params)          => API.get('/admin/users/', { params }),
  blockUser:         (id, blocked)     => API.patch(`/admin/users/${id}/block/`, { is_blocked: blocked }),
  deleteUser:        (id)              => API.delete(`/admin/users/${id}/`),
  getAllPredictions:  (params)          => API.get('/admin/predictions/', { params }),
  getAnalytics:      ()                => API.get('/admin/analytics/'),
  exportCSV:         ()                => API.get('/admin/export/', { responseType: 'blob' }),
};

export default API;
