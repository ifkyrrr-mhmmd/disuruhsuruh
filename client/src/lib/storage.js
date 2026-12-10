const STORAGE_PREFIX = 'disuruhsuruh_session_';
const LEGACY_ADMIN_KEY = 'disuruhsuruh_admin_token';

const getStorageKey = (portal) => `${STORAGE_PREFIX}${portal}`;

export const getPortalFromPath = (pathname = '') => {
  if (pathname.startsWith('/mitra')) return 'mitra';
  if (pathname.startsWith('/admin')) return 'admin';
  return null;
};

export const readPortalSession = (portal) => {
  if (!portal) return null;
  try {
    const raw = localStorage.getItem(getStorageKey(portal));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.accessToken) return null;
    return parsed;
  } catch {
    localStorage.removeItem(getStorageKey(portal));
    return null;
  }
};

export const writePortalSession = (portal, session) => {
  if (!portal || !session?.accessToken) return;
  const safeSession = {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken || null,
    user: session.user || null,
  };
  localStorage.setItem(getStorageKey(portal), JSON.stringify(safeSession));
  if (portal === 'admin') {
    localStorage.removeItem(LEGACY_ADMIN_KEY);
  }
};

export const clearPortalSession = (portal) => {
  if (!portal) return;
  localStorage.removeItem(getStorageKey(portal));
  if (portal === 'admin') {
    localStorage.removeItem(LEGACY_ADMIN_KEY);
  }
};
