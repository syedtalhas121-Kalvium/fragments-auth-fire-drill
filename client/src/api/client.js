import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  const csrfToken = localStorage.getItem('csrfToken');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (!['get', 'head', 'options'].includes((config.method || 'get').toLowerCase()) && csrfToken) {
    config.headers['X-CSRF-Token'] = csrfToken;
  }

  return config;
});

export default api;
