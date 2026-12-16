import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../lib/api';
import { DEFAULT_ADMIN_PHONE } from '../lib/utils';

const AdminContact = createContext(DEFAULT_ADMIN_PHONE);

export const useAdminPhone = () => useContext(AdminContact);

export function AdminContactProvider({ children }) {
  const [phone, setPhone] = useState(DEFAULT_ADMIN_PHONE);

  useEffect(() => {
    const controller = new AbortController();
    const loadContact = () => api.get('/contact', { skipAuth: true, signal: controller.signal })
      .then(({ data }) => {
        if (data?.data?.whatsapp) setPhone(data.data.whatsapp);
      })
      .catch(() => {
        // Tautan bantuan tetap tersedia jika API tidak terjangkau.
      });
    // The initial UI already has a working WhatsApp link.
    if (document.readyState === 'complete') loadContact();
    else window.addEventListener('load', loadContact, { once: true });
    return () => {
      window.removeEventListener('load', loadContact);
      controller.abort();
    };
  }, []);

  return <AdminContact.Provider value={phone}>{children}</AdminContact.Provider>;
}
