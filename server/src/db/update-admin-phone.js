import { pool } from './connection.js';
import { CONTACT_USERNAME } from '../services/contact.service.js';
import { DEFAULT_ADMIN_PHONE, formatWaPhone } from '../utils/whatsapp.js';

// Pembaruan satu akun saja. Tidak menjalankan seed atau mengubah tarif.
try {
  if (!pool) throw new Error('DATABASE_URL belum dikonfigurasi.');
  const international = formatWaPhone(DEFAULT_ADMIN_PHONE);
  const result = await pool.query(
    `UPDATE users AS admin
        SET phone = $1, updated_at = NOW()
      WHERE admin.username = $2 AND admin.role = 'ADMIN'
        AND NOT EXISTS (
          SELECT 1 FROM users u
          WHERE u.id <> admin.id AND u.phone = ANY($3::text[])
        )
      RETURNING username, phone`,
    [DEFAULT_ADMIN_PHONE, CONTACT_USERNAME, [DEFAULT_ADMIN_PHONE, international, '+' + international]]
  );
  if (!result.rowCount) {
    throw new Error('Akun Admin tidak ditemukan atau nomor sudah dipakai akun lain.');
  }
  console.log(`Nomor ${result.rows[0].username} tersimpan: ${result.rows[0].phone}`);
} catch (err) {
  console.error('Pembaruan nomor Admin gagal:', err.code || err.message);
  process.exitCode = 1;
} finally {
  await pool?.end();
}
