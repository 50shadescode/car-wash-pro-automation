import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshPromise = null;
const clearSession = () => {
  ['token', 'refreshToken', 'role', 'userName', 'userEmail'].forEach(key => localStorage.removeItem(key));
  window.dispatchEvent(new Event('auth-change'));
};

api.interceptors.response.use(
  response => response,
  async error => {
    const original = error.config;
    if (error.response?.status === 401 && original && !original._retry &&
        !original.url?.includes('/auth/login') && !original.url?.includes('/auth/refresh')) {
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        original._retry = true;
        try {
          if (!refreshPromise) {
            refreshPromise = axios.post(`${api.defaults.baseURL}/auth/refresh`, { refreshToken })
              .then(({ data }) => {
                localStorage.setItem('token', data.token);
                localStorage.setItem('refreshToken', data.refreshToken);
                localStorage.setItem('role', data.user.role);
                localStorage.setItem('userName', data.user.name);
                localStorage.setItem('userEmail', data.user.email);
                return data.token;
              })
              .finally(() => { refreshPromise = null; });
          }
          const token = await refreshPromise;
          original.headers = original.headers || {};
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        } catch (refreshError) {
          clearSession();
          return Promise.reject(refreshError);
        }
      }
      clearSession();
    }
    return Promise.reject(error);
  }
);

export default api;
