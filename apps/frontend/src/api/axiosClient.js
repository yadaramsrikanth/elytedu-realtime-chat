import axios from 'axios';
import { disconnectSocket } from '../socket/socket.js';

const AUTH_PUBLIC_PATHS = ['/auth/login', '/auth/register', '/auth/forgot-password'];
let isRedirectingToLogin = false;

const axiosClient = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = error?.config?.url || '';
    const isPublicAuthRequest = AUTH_PUBLIC_PATHS.some((path) =>
      requestUrl.includes(path)
    );

    if (status === 401 && !isPublicAuthRequest) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      disconnectSocket();

      if (!isRedirectingToLogin && window.location.pathname !== '/login') {
        isRedirectingToLogin = true;
        window.location.replace('/login');
      }
    }

    return Promise.reject(error);
  }
);

export default axiosClient;
