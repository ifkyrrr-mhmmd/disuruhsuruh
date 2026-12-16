import { personName } from '../validators/personName.js';
import { databaseOptions } from '../config/security.js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const { Pool } = pg;

export const initialServices = [
  {
    category: 'antar_barang',
    title: 'Antar Barang / Kurir Instan',
    base_fare: 10000.00,
    base_distance_km: 2.00,
    per_km_rate: 3000.00,
    hourly_rate: 0.00,
    is_active: true,
  },
  {
    category: 'titip_beli',
    title: 'Titip Beli / Jastip Belanja',
    base_fare: 12000.00,
    base_distance_km: 2.00,
    per_km_rate: 3000.00,
    hourly_rate: 0.00,
    is_active: true,
  },
  {
    category: 'cleaning_rumah',
    title: 'Cleaning Rumah & Kos',
    base_fare: 15000.00,
    base_distance_km: 0.00,
    per_km_rate: 2500.00,
    hourly_rate: 60000.00,
    is_active: true,
  },
  {
    category: 'cleaning_tandon',
    title: 'Cleaning Tandon / Toren',
    base_fare: 75000.00,
    base_distance_km: 0.00,
    per_km_rate: 2500.00,
    hourly_rate: 0.00,
    is_active: true,
  },
  {
    category: 'layanan_lainnya',
    title: 'Layanan Lainnya (Khusus)',
    base_fare: 0.00,
    base_distance_km: 0.00,
    per_km_rate: 0.00,
    hourly_rate: 0.00,
    is_active: true,
  },
];

async function seedAdminUser(pool) {
  const username = (process.env.SEED_ADMIN_USERNAME || '').trim();
  const password = process.env.SEED_ADMIN_PASSWORD || '';
  const phone = (process.env.SEED_ADMIN_PHONE || '085200000001').trim();
  const adminName = process.env.SEED_ADMIN_NAME || 'Admin Utama disuruhsuruh';

  if (!username || password.length < 8) {
    console.log('[SEED] Lewati pembuatan Super Admin (isi SEED_ADMIN_USERNAME & SEED_ADMIN_PASSWORD >= 8 char di server/.env jika ingin seed admin awal).');
    return;
  }

  const { error, value: name } = personName.required().validate(adminName);
  if (error) throw new Error('SEED_ADMIN_NAME tidak valid. ' + error.message);
  const passwordHash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO users (name, username, phone, password_hash, role, is_active, is_available)
     VALUES ($1, $2, $3, $4, 'ADMIN', TRUE, TRUE)
     ON CONFLICT (username) DO NOTHING`,
    [name, username, phone, passwordHash]
  );
  console.log(`[SEED] Akun Super Admin '${username}' dipastikan tersedia (hash bcrypt).`);
}

async function seed() {
  const connectionString = process.env.DATABASE_URL;
  const isDummyUrl = !connectionString || connectionString.includes('npg_xxxx') || connectionString.includes('neon-db-host');

  if (isDummyUrl) {
    console.log('[SEED] Mode offline. Dataset 5 layanan master siap disinkronkan saat Neon terkoneksi:');
    console.table(
      initialServices.map((s) => ({
        category: s.category,
        title: s.title,
        base_fare: s.base_fare,
        per_km_rate: s.per_km_rate,
        hourly_rate: s.hourly_rate,
      }))
    );
    process.exit(0);
  }

  const pool = new Pool({
    ...databaseOptions(connectionString),
  });

  try {
    for (const s of initialServices) {
      await pool.query(
        `INSERT INTO services (category, title, base_fare, base_distance_km, per_km_rate, hourly_rate, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (category) DO UPDATE SET
           title = EXCLUDED.title,
           base_fare = EXCLUDED.base_fare,
           base_distance_km = EXCLUDED.base_distance_km,
           per_km_rate = EXCLUDED.per_km_rate,
           hourly_rate = EXCLUDED.hourly_rate,
           is_active = EXCLUDED.is_active,
           updated_at = NOW()`,
        [s.category, s.title, s.base_fare, s.base_distance_km, s.per_km_rate, s.hourly_rate, s.is_active]
      );
    }
    console.log(`[SEED] Berhasil sinkronkan ${initialServices.length} layanan master.`);

    await seedAdminUser(pool);
  } catch (err) {
    console.error('[SEED ERROR]', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

seed();
