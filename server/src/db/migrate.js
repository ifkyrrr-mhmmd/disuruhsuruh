import { databaseOptions } from '../config/security.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const { Pool } = pg;
const MIGRATIONS_DIR = path.resolve(__dirname, 'migrations');

function listMigrationVersions() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.up.sql'))
    .map((file) => file.replace(/\.up\.sql$/, ''))
    .sort();
}

async function ensureMigrationsTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(120) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function getAppliedVersions(client) {
  const res = await client.query('SELECT version, applied_at FROM schema_migrations ORDER BY version ASC;');
  return res.rows;
}

async function executeSqlFile(client, filePath) {
  const sql = fs.readFileSync(filePath, 'utf8');
  const skipTx = sql.trimStart().startsWith('-- no-transaction');

  if (skipTx) {
    await client.query(sql);
    return;
  }

  await client.query('BEGIN');
  try {
    await client.query(sql);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

async function run() {
  const command = (process.argv[2] || 'up').toLowerCase();
  const versions = listMigrationVersions();

  const connectionString = process.env.DATABASE_URL;
  const isDummyUrl = !connectionString || connectionString.includes('npg_xxxx') || connectionString.includes('neon-db-host');

  if (isDummyUrl) {
    console.log(`[MIGRATE] Mode offline (DATABASE_URL placeholder). Ditemukan ${versions.length} file migrasi:`);
    versions.forEach((v) => console.log(`  - ${v}`));
    process.exit(0);
  }

  const pool = new Pool({
    ...databaseOptions(connectionString),
    connectionTimeoutMillis: 10000,
  });

  try {
    const client = await pool.connect();
    try {
      await ensureMigrationsTable(client);
      const appliedRows = await getAppliedVersions(client);
      const appliedSet = new Set(appliedRows.map((r) => r.version));

      if (command === 'status') {
        console.table(
          versions.map((version) => {
            const match = appliedRows.find((r) => r.version === version);
            return {
              version,
              status: match ? 'APPLIED' : 'PENDING',
              applied_at: match ? new Date(match.applied_at).toISOString() : '-',
            };
          })
        );
        return;
      }

      if (command === 'down') {
        if (appliedRows.length === 0) {
          console.log('[MIGRATE] Tidak ada migrasi untuk di-rollback.');
          return;
        }
        const latest = appliedRows[appliedRows.length - 1].version;
        const downFile = path.join(MIGRATIONS_DIR, `${latest}.down.sql`);
        if (!fs.existsSync(downFile)) {
          throw new Error(`File rollback tidak ditemukan: ${latest}.down.sql`);
        }
        console.log(`[MIGRATE DOWN] Rollback ${latest}...`);
        await executeSqlFile(client, downFile);
        await client.query('DELETE FROM schema_migrations WHERE version = $1;', [latest]);
        console.log(`[MIGRATE DOWN] Berhasil rollback ${latest}`);
        return;
      }

      if (command === 'up') {
        const pending = versions.filter((v) => !appliedSet.has(v));
        if (pending.length === 0) {
          console.log('[MIGRATE UP] Semua migrasi sudah terpasang (up to date).');
          return;
        }
        for (const version of pending) {
          const upFile = path.join(MIGRATIONS_DIR, `${version}.up.sql`);
          console.log(`[MIGRATE UP] Menerapkan ${version}...`);
          await executeSqlFile(client, upFile);
          await client.query('INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT DO NOTHING;', [version]);
          console.log(`[MIGRATE UP] Selesai ${version}`);
        }
        console.log(`[MIGRATE UP] Total ${pending.length} migrasi baru berhasil diterapkan.`);
        return;
      }

      throw new Error(`Perintah migrasi tidak dikenal: ${command}. Gunakan: up | down | status`);
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('[MIGRATE ERROR]', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

run();
