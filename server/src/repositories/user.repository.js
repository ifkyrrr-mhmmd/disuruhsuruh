import crypto from 'crypto';
import { query, pool } from '../db/connection.js';

const memoryUsers = new Map();

export const toSafeUser = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    phone: row.phone,
    role: row.role,
    ...(row.role === 'MITRA' && { busy_orders: row.busy_orders || [], rating: row.rating == null ? null : Number(row.rating) }),
    is_active: Boolean(row.is_active),
    is_available: Boolean(row.is_available),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
};

export const findByUsername = async (username) => {
  const normalized = String(username || '').trim().toLowerCase();
  if (!pool) {
    for (const user of memoryUsers.values()) {
      if (user.username.toLowerCase() === normalized) return user;
    }
    return null;
  }
  const res = await query('SELECT * FROM users WHERE LOWER(username) = $1 LIMIT 1', [normalized]);
  return res.rows[0] || null;
};

export const findByPhone = async (phone) => {
  const normalized = String(phone || '').trim();
  if (!pool) {
    for (const user of memoryUsers.values()) {
      if (user.phone === normalized) return user;
    }
    return null;
  }
  const res = await query('SELECT * FROM users WHERE phone = $1 LIMIT 1', [normalized]);
  return res.rows[0] || null;
};

export const findById = async (id) => {
  if (!pool) return memoryUsers.get(id) || null;
  const res = await query('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
  return res.rows[0] || null;
};

export const createUser = async ({ name, username, phone, password_hash, role, is_active = true, is_available = true }) => {
  const id = crypto.randomUUID();
  const now = new Date();
  if (!pool) {
    const record = { id, name, username, phone, password_hash, role, is_active, is_available, created_at: now, updated_at: now };
    memoryUsers.set(id, record);
    return toSafeUser(record);
  }
  const res = await query(
    `INSERT INTO users (id, name, username, phone, password_hash, role, is_active, is_available)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, name, username, phone, role, is_active, is_available, created_at, updated_at`,
    [id, name, username, phone, password_hash, role, is_active, is_available]
  );
  return toSafeUser(res.rows[0]);
};

export const listUsers = async ({ role, available, active } = {}) => {
  if (!pool) {
    let rows = Array.from(memoryUsers.values());
    if (role) rows = rows.filter((u) => u.role === role);
    if (available !== undefined) rows = rows.filter((u) => u.is_available === available);
    if (active !== undefined) rows = rows.filter((u) => u.is_active === active);
    return rows.map(toSafeUser);
  }
  const clauses = [];
  const params = [];
  if (role) {
    params.push(role);
    clauses.push(`role = $${params.length}`);
  }
  if (available !== undefined) {
    params.push(available);
    clauses.push(`is_available = $${params.length}`);
  }
  if (active !== undefined) {
    params.push(active);
    clauses.push(`is_active = $${params.length}`);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const res = await query(
    `SELECT id, name, username, phone, role, rating, is_active, is_available, created_at, updated_at, ARRAY(SELECT order_id FROM busy_mitra WHERE mitra_id=users.id) AS busy_orders
     FROM users ${where}
     ORDER BY created_at DESC`,
    params
  );
  return res.rows.map(toSafeUser);
};

export const updateActiveStatus = async (id, isActive) => {
  if (!pool) {
    const existing = memoryUsers.get(id);
    if (!existing) return null;
    const updated = { ...existing, is_active: Boolean(isActive), updated_at: new Date() };
    memoryUsers.set(id, updated);
    return toSafeUser(updated);
  }
  const res = await query(
    `UPDATE users SET is_active = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, name, username, phone, role, rating, is_active, is_available, created_at, updated_at`,
    [id, Boolean(isActive)]
  );
  return toSafeUser(res.rows[0] || null);
};

export const updatePasswordHash = async (id, passwordHash) => {
  if (!pool) {
    const existing = memoryUsers.get(id);
    if (!existing) return null;
    const updated = { ...existing, password_hash: passwordHash, updated_at: new Date() };
    memoryUsers.set(id, updated);
    return toSafeUser(updated);
  }
  const res = await query(
    `UPDATE users SET password_hash = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, name, username, phone, role, rating, is_active, is_available, created_at, updated_at`,
    [id, passwordHash]
  );
  return toSafeUser(res.rows[0] || null);
};

export const updateAvailability = async (id, isAvailable) => {
  if (!pool) {
    const existing = memoryUsers.get(id);
    if (!existing) return null;
    const updated = { ...existing, is_available: Boolean(isAvailable), updated_at: new Date() };
    memoryUsers.set(id, updated);
    return toSafeUser(updated);
  }
  const res = await query(
    `UPDATE users SET is_available = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, name, username, phone, role, rating, is_active, is_available, created_at, updated_at`,
    [id, Boolean(isAvailable)]
  );
  return toSafeUser(res.rows[0] || null);
};

export const clearMemoryUsers = () => memoryUsers.clear();

export default {
  toSafeUser,
  findByUsername,
  findByPhone,
  findById,
  createUser,
  listUsers,
  updateActiveStatus,
  updatePasswordHash,
  updateAvailability,
  clearMemoryUsers,
};
