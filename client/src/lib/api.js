import axios from 'axios';
import {
  marker,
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

const resolveRequestPortal = (config) => {
  if (config?.portal) return config.portal;
  const url = String(config?.url || '');
  if (url.startsWith('/mitra/')) return 'mitra';
  if (url.startsWith('/admin/')) return 'admin';
  return null;
};

const refreshInFlight = new Map();

// Serialize cookie rotation across tabs as well as simultaneous dashboard polls.
const withLock = (portal, fn) => navigator.locks
  ? navigator.locks.request('dss-session-' + portal, fn) : fn();

// A reload should not abort a rotation after the server has consumed the old cookie.
const sessionRequest = async (portal, method, data) => {
  const response = await fetch('/api/session', {
    method, keepalive: true, redirect: 'error', signal: AbortSignal.timeout(50000),
    headers: { 'X-DSS-Portal': portal, ...(data && { 'Content-Type': 'application/json' }) },
    body: data ? JSON.stringify(data) : undefined,
  });
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.message || 'Sesi tidak tersedia.');
    error.response = { status: response.status, data: payload };
    throw error;
  }
  return payload;
};

const storeSession = (portal, res) => {
  const data = res.data;
  if (!data?.access_token || data.user?.role !== portal.toUpperCase()) {
    throw new Error('Respons sesi tidak sesuai.');
  }
  const session = { accessToken: data.access_token, user: data.user };
  writePortalSession(portal, session);
  return session;
};

export const loginPortal = (portal, credentials) => withLock(portal, async () => {
  const response = await sessionRequest(portal, 'POST', credentials).catch(error => {
    throw buildApiError(error);
  });
  const session = storeSession(portal, response);
  localStorage.setItem(marker(portal), crypto.randomUUID());
  return session;
});

export const logoutPortal = (portal) => {
  clearPortalSession(portal);
  return withLock(portal, () => sessionRequest(portal, 'DELETE').catch(() => {}));
};

export function requestTokenRefresh(portal) {
  if (refreshInFlight.has(portal)) return refreshInFlight.get(portal);
  const prior = localStorage.getItem(marker(portal));
  if (!prior) return Promise.resolve(null);
  const current = () => prior === localStorage.getItem(marker(portal));
  const promise = withLock(portal, async () => {
    if (!current()) return null;
    try {
      const response = await sessionRequest(portal, 'PUT').catch(async error => {
        // An unloading tab can release its lock just before the new cookie arrives.
        if (error.response?.status !== 401 || !current()) throw error;
        await new Promise(resolve => setTimeout(resolve, 500));
        if (!current()) throw error;
        return sessionRequest(portal, 'PUT');
      });
      return current() ? storeSession(portal, response).accessToken : null;
    } catch (error) {
      if ([401, 403].includes(error.response?.status)) {
        if (current()) clearPortalSession(portal);
        return null;
      }
      // A temporary outage must not log the user out.
      throw buildApiError(error);
    }
  }).finally(() => refreshInFlight.delete(portal));
  refreshInFlight.set(portal, promise);
  return promise;
}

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

    if (status === 401 && originalConfig && !originalConfig._retried && !originalConfig.skipAuth) {
      const portal = resolveRequestPortal(originalConfig);
      if (portal) {
        originalConfig._retried = true;
        const current = readPortalSession(portal)?.accessToken;
        const freshToken = current && originalConfig.headers.Authorization !== 'Bearer ' + current
          ? current : await requestTokenRefresh(portal);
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
