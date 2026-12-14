// Modul publik ini juga dipakai oleh frontend. Jangan masukkan kredensial di sini.
export const DEFAULT_ADMIN_PHONE = '082253332220';

export function formatWaPhone(phone) {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  } else if (digits.startsWith('8')) {
    digits = '62' + digits;
  }
  return digits;
}

export function createWaLink(phone, message = '') {
  const cleanPhone = formatWaPhone(phone);
  if (!cleanPhone) return '#';
  return `https://wa.me/${cleanPhone}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

export function createTrackingWaLink(phone, nanoId) {
  return createWaLink(phone, `Halo Admin disuruhsuruh, saya ingin mengonfirmasi pesanan saya dengan nomor resi [${nanoId}].`);
}
