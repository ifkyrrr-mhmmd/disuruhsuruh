import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import api from '../lib/api';
import {
  readPortalSession,
  writePortalSession,
  clearPortalSession,
} from '../lib/storage';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [sessions, setSessions] = useState(() => ({
    admin: readPortalSession('admin'),
    mitra: readPortalSession('mitra'),
  }));

  useEffect(() => {
    const handleExpired = (event) => {
      const portal = event.detail?.portal;
      if (!portal) return;
      clearPortalSession(portal);
      setSessions((prev) => ({ ...prev, [portal]: null }));
    };

    window.addEventListener('disuruhsuruh:auth-expired', handleExpired);
    return () => window.removeEventListener('disuruhsuruh:auth-expired', handleExpired);
  }, []);

  const login = useCallback(async ({ portal, username, password }) => {
    const res = await api.post(
      '/auth/login',
      { portal, username: username.trim(), password },
      { skipAuth: true }
    );
    const data = res.data?.data;
    if (!data?.access_token || !data?.user) {
      throw new Error('Respons login tidak valid dari server.');
    }

    const nextSession = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || null,
      user: data.user,
    };
    writePortalSession(portal, nextSession);
    setSessions((prev) => ({ ...prev, [portal]: nextSession }));
    return nextSession;
  }, []);

  const logout = useCallback(async (portal) => {
    const current = readPortalSession(portal);
    try {
      if (current?.refreshToken) {
        await api.delete('/auth/logout', {
          data: { refresh_token: current.refreshToken },
          portal,
        });
      }
    } catch {
      // Tetap bersihkan sesi lokal walau server sedang tidak terjangkau
    } finally {
      clearPortalSession(portal);
      setSessions((prev) => ({ ...prev, [portal]: null }));
    }
  }, []);

  const refreshProfile = useCallback(async (portal) => {
    const current = readPortalSession(portal);
    if (!current?.accessToken) return null;
    const res = await api.get('/auth/me', { portal });
    const freshUser = res.data?.data?.user;
    if (!freshUser) return null;

    const updated = { ...current, user: freshUser };
    writePortalSession(portal, updated);
    setSessions((prev) => ({ ...prev, [portal]: updated }));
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
      setSessions((prev) => ({ ...prev, mitra: nextSession }));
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
