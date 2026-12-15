const sessions = new Map();
export const marker = (portal) => 'dss_signed_in_' + portal;
export const hasSession = (portal) => Boolean(localStorage.getItem(marker(portal)));

// Remove credentials left by the previous browser session format.
for (const key of ['disuruhsuruh_session_admin', 'disuruhsuruh_session_mitra', 'disuruhsuruh_admin_token']) {
  localStorage.removeItem(key);
}

export const getPortalFromPath = (pathname = '') => {
  if (pathname.startsWith('/mitra')) return 'mitra';
  if (pathname.startsWith('/admin')) return 'admin';
  return null;
};

export const readPortalSession = (portal) => sessions.get(portal) || null;

export const writePortalSession = (portal, session) => {
  sessions.set(portal, session);
  window.dispatchEvent(new CustomEvent('disuruhsuruh:session', { detail: { portal } }));
};

export const clearPortalSession = (portal) => {
  localStorage.removeItem(marker(portal));
  writePortalSession(portal, null);
};
