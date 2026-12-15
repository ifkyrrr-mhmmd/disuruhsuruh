import axios from 'axios';
import {
  getPortalFromPath,
  readPortalSession,
  writePortalSession,
  clearPortalSession,
} from './storage';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const resolveRequestPortal = (config) => {
  if (config?.portal) return config.portal;
  const url = String(config?.url || '');
  if (url.startsWith('/mitra')) return 'mitra';
  if (url.startsWith('/admin')) return 'admin';
  if (typeof window !== 'undefined') {
    return getPortalFromPath(window.location.pathname);
  }
  return null;
};

const refreshInFlight = new Map();

const requestTokenRefresh = async (portal) => {
  if (refreshInFlight.has(portal)) {
    return refreshInFlight.get(portal);
  }

  const session = readPortalSession(portal);
  if (!session?.refreshToken) {
    clearPortalSession(portal);
    return null;
  }

  const promise = refreshClient
    .put('/auth/refresh', { refresh_token: session.refreshToken })
    .then((res) => {
      const data = res.data?.data;
      if (!data?.access_token) {
        clearPortalSession(portal);
        return null;
      }
      const nextSession = {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || session.refreshToken,
        user: data.user || session.user,
      };
      writePortalSession(portal, nextSession);
      return nextSession.accessToken;
    })
    .catch(() => {
      clearPortalSession(portal);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('disuruhsuruh:auth-expired', { detail: { portal } }));
      }
      return null;
    })
    .finally(() => {
      refreshInFlight.delete(portal);
    });

  refreshInFlight.set(portal, promise);
  return promise;
};

const buildApiError = (error) => {
  const responseData = error.response?.data;
  const message = responseData?.message || error.message || 'Terjadi gangguan jaringan.';
  const normalized = new Error(message);
  normalized.retryAfter = Number(responseData?.retry_after) || 0;
  normalized.status = error.response?.status || 0;
  normalized.errorCode = responseData?.error_code || null;
  normalized.errors = responseData?.errors || null;
  return normalized;
};

api.interceptors.request.use((config) => {
  const portal = resolveRequestPortal(config);
  if (portal && !config.skipAuth) {
    const session = readPortalSession(portal);
    if (session?.accessToken) {
      config.headers.Authorization = `Bearer ${session.accessToken}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalConfig = error.config;
    const status = error.response?.status;
    const url = String(originalConfig?.url || '');
    const isAuthEndpoint = url.startsWith('/auth/login') || url.startsWith('/auth/refresh');

    if (status === 401 && originalConfig && !originalConfig._retried && !isAuthEndpoint) {
      const portal = resolveRequestPortal(originalConfig);
      if (portal) {
        originalConfig._retried = true;
        const freshToken = await requestTokenRefresh(portal);
        if (freshToken) {
          originalConfig.headers.Authorization = `Bearer ${freshToken}`;
          return api(originalConfig);
        }
      }
    }

    return Promise.reject(buildApiError(error));
  }
);

export default api;
