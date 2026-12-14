import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../lib/api';
import { DEFAULT_ADMIN_PHONE } from '../lib/utils';

const AdminContact = createContext(DEFAULT_ADMIN_PHONE);

export const useAdminPhone = () => useContext(AdminContact);

export function AdminContactProvider({ children }) {
  const [phone, setPhone] = useState(DEFAULT_ADMIN_PHONE);

  useEffect(() => {
    const controller = new AbortController();
    api.get('/contact', { skipAuth: true, signal: controller.signal })
      .then(({ data }) => {
        if (data?.data?.whatsapp) setPhone(data.data.whatsapp);
      })
      .catch(() => {
        // Tautan bantuan tetap tersedia jika API tidak terjangkau.
      });
    return () => controller.abort();
  }, []);

  return <AdminContact.Provider value={phone}>{children}</AdminContact.Provider>;
}
