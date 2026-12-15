import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import api, { loginPortal, logoutPortal, requestTokenRefresh } from '../lib/api';
import {
  readPortalSession,
  writePortalSession,
  marker, hasSession, getPortalFromPath,
} from '../lib/storage';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [sessions, setSessions] = useState(() => ({
    admin: readPortalSession('admin'),
    mitra: readPortalSession('mitra'),
  }));

  const { pathname } = useLocation();
  const portal = getPortalFromPath(pathname);
  const [offline, setOffline] = useState(false);
  const restoring = portal && !sessions[portal] && hasSession(portal);

  useEffect(() => {
    const sync = ({ detail }) => {
      const key = detail.portal;
      setSessions(prev => ({ ...prev, [key]: readPortalSession(key) }));
    };
    const syncTabs = ({ key }) => {
      for (const name of ['admin', 'mitra']) {
        if (key === marker(name) || key === null) writePortalSession(name, null);
      }
    };
    window.addEventListener('disuruhsuruh:session', sync);
    window.addEventListener('storage', syncTabs);
    return () => {
      window.removeEventListener('disuruhsuruh:session', sync);
      window.removeEventListener('storage', syncTabs);
    };
  }, []);

  useEffect(() => {
    if (restoring && !offline) requestTokenRefresh(portal).catch(() => setOffline(true));
  }, [portal, restoring, offline]);

  const login = useCallback(({ portal, username, password }) =>
    loginPortal(portal, { username: username.trim(), password }), []);
  const logout = logoutPortal;

  const refreshProfile = useCallback(async (portal) => {
    const current = readPortalSession(portal);
    if (!current?.accessToken) return null;
    const res = await api.get('/auth/me', { portal });
    const freshUser = res.data?.data?.user;
    if (!freshUser) return null;

    const latest = readPortalSession(portal);
    if (!latest || latest.user.id !== freshUser.id) return null;
    const updated = { ...latest, user: freshUser };
    writePortalSession(portal, updated);
    return freshUser;
  }, []);

  const updateMitraAvailability = useCallback(async (isAvailable) => {
    const res = await api.patch(
      '/mitra/availability',
      { is_available: Boolean(isAvailable) },
      { portal: 'mitra' }
    );
    const updatedUser = res.data?.data?.user;
    const current = readPortalSession('mitra');
    if (current && updatedUser) {
      const nextSession = { ...current, user: updatedUser };
      writePortalSession('mitra', nextSession);
    }
    return updatedUser;
  }, []);

  const value = useMemo(
    () => ({
      sessions,
      getSession: (portal) => sessions[portal] || null,
      isAuthenticated: (portal) => Boolean(sessions[portal]?.accessToken),
      login,
      logout,
      refreshProfile,
      updateMitraAvailability,
    }),
    [sessions, login, logout, refreshProfile, updateMitraAvailability]
  );

  if (restoring) {
    return offline
      ? <div className="page-loader">Sesi belum bisa dimuat. <button onClick={() => setOffline(false)}>Coba lagi</button></div>
      : <div className="page-loader" role="status">Memuat sesi…</div>;
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function ProtectedRoute({ portal, children }) {
  const location = useLocation();
  const context = React.useContext(AuthContext);
  const session = context ? context.getSession(portal) : readPortalSession(portal);
  const expectedRole = portal === 'admin' ? 'ADMIN' : 'MITRA';

  if (!session?.accessToken || (session.user?.role && session.user.role !== expectedRole)) {
    const loginPath = portal === 'admin' ? '/admin/login' : '/mitra/login';
    return <Navigate to={loginPath} state={{ from: location.pathname }} replace />;
  }

  return children;
}
