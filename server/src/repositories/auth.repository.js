import crypto from 'crypto';
import { query, pool } from '../db/connection.js';

const memoryTokens = new Map();

export const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

export const saveRefreshToken = async ({ userId, token, expiresAt, id = crypto.randomUUID() }) => {
  const tokenHash = hashToken(token);
  const record = { id, user_id: userId, token_hash: tokenHash, expires_at: expiresAt, created_at: new Date() };

  if (!pool) {
    memoryTokens.set(tokenHash, record);
    return record;
  }

  const res = await query(
    `INSERT INTO authentications (id, user_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, expires_at, created_at`,
    [id, userId, tokenHash, expiresAt]
  );
  return res.rows[0];
};

export const findRefreshToken = async (token) => {
  const tokenHash = hashToken(token);
  if (!pool) {
    return memoryTokens.get(tokenHash) || null;
  }
  const res = await query(
    'SELECT id, user_id, token_hash, expires_at, created_at FROM authentications WHERE token_hash = $1 LIMIT 1',
    [tokenHash]
  );
  return res.rows[0] || null;
};

// Keep the session ID stable across rotation for other tabs.
export const rotateRefreshToken = async (previous, next, expiresAt) => {
  const oldHash = hashToken(previous);
  const newHash = hashToken(next);
  if (!pool) {
    const row = memoryTokens.get(oldHash);
    if (!row || row.expires_at <= new Date()) return false;
    memoryTokens.delete(oldHash);
    memoryTokens.set(newHash, { ...row, token_hash: newHash, expires_at: expiresAt });
    return true;
  }
  const result = await query(
    'UPDATE authentications SET token_hash = $2, expires_at = $3 WHERE token_hash = $1 AND expires_at > NOW()',
    [oldHash, newHash, expiresAt]
  );
  return result.rowCount === 1;
};

export const isActiveSession = async ({ sid, sub, role }) => {
  if (!sid || !sub) return false;
  if (!pool) {
    return [...memoryTokens.values()].some(row => row.id === sid && row.user_id === sub && row.expires_at > new Date());
  }
  const result = await query(
    `SELECT 1 FROM authentications a JOIN users u ON a.user_id = u.id
     WHERE a.id = $1 AND u.id = $2 AND u.role = $3 AND u.is_active AND a.expires_at > NOW()`,
    [sid, sub, role]
  );
  return result.rowCount === 1;
};

export const deleteRefreshToken = async (token) => {
  const tokenHash = hashToken(token);
  if (!pool) {
    return memoryTokens.delete(tokenHash);
  }
  const res = await query('DELETE FROM authentications WHERE token_hash = $1', [tokenHash]);
  return res.rowCount > 0;
};

export const revokeAllByUserId = async (userId) => {
  if (!pool) {
    let count = 0;
    for (const [key, val] of memoryTokens.entries()) {
      if (val.user_id === userId) {
        memoryTokens.delete(key);
        count += 1;
      }
    }
    return count;
  }
  const res = await query('DELETE FROM authentications WHERE user_id = $1', [userId]);
  return res.rowCount;
};

export const clearMemoryTokens = () => memoryTokens.clear();

export default {
  hashToken,
  saveRefreshToken,
  findRefreshToken,
  deleteRefreshToken,
  revokeAllByUserId,
  clearMemoryTokens,
};
