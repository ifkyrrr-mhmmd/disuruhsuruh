import { findByUsername } from '../repositories/user.repository.js';
import { DEFAULT_ADMIN_PHONE, formatWaPhone } from '../utils/whatsapp.js';

export const CONTACT_USERNAME = 'superadmin';

export async function getAdminPhone() {
  try {
    const user = await findByUsername(CONTACT_USERNAME);
    if (user?.role === 'ADMIN' && user.is_active) {
      const phone = formatWaPhone(user.phone);
      if (/^628[1-9]\d{7,11}$/.test(phone)) return '0' + phone.slice(2);
    }
  } catch (err) {
    console.warn('[Kontak] Nomor Admin tidak tersedia:', err.code || err.name);
  }
  return DEFAULT_ADMIN_PHONE;
}
