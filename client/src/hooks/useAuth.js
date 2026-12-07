import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

export function useAuth(portal = null) {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }

  if (!portal) {
    return context;
  }

  const session = context.getSession(portal);
  return {
    session,
    user: session?.user || null,
    isAuthenticated: Boolean(session?.accessToken),
    login: ({ username, password }) => context.login({ portal, username, password }),
    logout: () => context.logout(portal),
    refreshProfile: () => context.refreshProfile(portal),
    updateMitraAvailability: context.updateMitraAvailability,
  };
}

export default useAuth;
