import crypto from 'crypto';
import { query, pool } from '../db/connection.js';

const memorySessions = new Map();
const memoryMessages = new Map();

export const findOrCreateSession = async ({ sessionToken, ipHash = null }) => {
  const token = sessionToken && String(sessionToken).trim().length >= 8
    ? String(sessionToken).trim()
    : `sess_${crypto.randomBytes(12).toString('hex')}`;

  if (!pool) {
    let session = memorySessions.get(token);
    if (!session) {
      session = {
        id: crypto.randomUUID(),
        session_token: token,
        ip_hash: ipHash,
        created_at: new Date(),
        last_active_at: new Date(),
      };
      memorySessions.set(token, session);
      memoryMessages.set(session.id, []);
    } else {
      session.last_active_at = new Date();
    }
    return session;
  }

  const existing = await query(
    'SELECT * FROM chat_sessions WHERE session_token = $1 LIMIT 1',
    [token]
  );
  if (existing.rows[0]) {
    await query('UPDATE chat_sessions SET last_active_at = NOW() WHERE id = $1', [existing.rows[0].id]);
    return existing.rows[0];
  }

  const id = crypto.randomUUID();
  const created = await query(
    `INSERT INTO chat_sessions (id, session_token, ip_hash)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [id, token, ipHash]
  );
  return created.rows[0];
};

export const findSessionByToken = async (sessionToken) => {
  if (!pool) return memorySessions.get(sessionToken) || null;
  const res = await query('SELECT * FROM chat_sessions WHERE session_token = $1 LIMIT 1', [sessionToken]);
  return res.rows[0] || null;
};

export const insertMessage = async ({
  sessionId,
  role,
  content,
  modelName = null,
  isFallback = false,
  latencyMs = null,
}) => {
  const record = {
    session_id: sessionId,
    role,
    content,
    model_name: modelName,
    is_fallback: Boolean(isFallback),
    latency_ms: latencyMs,
    created_at: new Date(),
  };

  if (!pool) {
    const list = memoryMessages.get(sessionId) || [];
    const saved = { id: list.length + 1, ...record };
    list.push(saved);
    memoryMessages.set(sessionId, list);
    return saved;
  }

  const res = await query(
    `INSERT INTO chat_messages (session_id, role, content, model_name, is_fallback, latency_ms)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [sessionId, role, content, modelName, Boolean(isFallback), latencyMs]
  );
  return res.rows[0];
};

export const listMessagesBySessionId = async (sessionId, limit = 50) => {
  if (!pool) {
    return (memoryMessages.get(sessionId) || []).slice(-limit);
  }
  const res = await query(
    'SELECT id, role, content, model_name, is_fallback, latency_ms, created_at FROM chat_messages WHERE session_id = $1 ORDER BY created_at ASC LIMIT $2',
    [sessionId, limit]
  );
  return res.rows;
};

export const clearMemoryChats = () => {
  memorySessions.clear();
  memoryMessages.clear();
};

export default {
  findOrCreateSession,
  findSessionByToken,
  insertMessage,
  listMessagesBySessionId,
  clearMemoryChats,
};
