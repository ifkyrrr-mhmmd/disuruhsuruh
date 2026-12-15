import { pool, query } from '../db/connection.js';
import { withTransaction } from './orderV2.repository.js';

let memoryFiles = [];

export async function getActiveDatasets() {
  if (!pool) return memoryFiles;
  const result = await query(
    `SELECT filename, uploaded_at AS updated_at, octet_length(original_file) AS bytes, records
     FROM analytics_datasets WHERE archived_at IS NULL ORDER BY id DESC`
  );
  return result.rows;
}

export async function saveDataset(filename, buffer, records, replaceAll) {
  if (!pool) {
    const keep = replaceAll ? [] : memoryFiles.filter((file) => file.filename.toLowerCase() !== filename.toLowerCase());
    memoryFiles = [{ filename, bytes: buffer.length, updated_at: new Date(), records }, ...keep];
    return;
  }

  // Pengarsipan dan penyimpanan harus berhasil bersama, termasuk saat dua admin mengunggah file.
  await withTransaction(async (client) => {
    await client.query('LOCK TABLE analytics_datasets IN SHARE ROW EXCLUSIVE MODE');
    await client.query(
      `UPDATE analytics_datasets SET archived_at = NOW()
       WHERE archived_at IS NULL AND ($1::boolean OR lower(filename) = lower($2))`,
      [replaceAll, filename]
    );
    await client.query(
      'INSERT INTO analytics_datasets (filename, original_file, records) VALUES ($1, $2, $3::jsonb)',
      [filename, buffer, JSON.stringify(records)]
    );
  });
}
