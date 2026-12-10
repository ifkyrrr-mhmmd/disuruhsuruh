import { query, pool } from '../db/connection.js';

const memoryAiLogs = [];

export const insertAiLog = async ({
  order_id = null,
  stage = 'initial',
  model_name,
  input_payload,
  recommended_price,
  breakdown = {},
  is_fallback = false,
  latency_ms = 0,
}) => {
  const entry = {
    order_id,
    stage,
    model_name: String(model_name || 'unknown').slice(0, 80),
    input_payload,
    recommended_price: Number(recommended_price) || 0,
    breakdown,
    is_fallback: Boolean(is_fallback),
    latency_ms: Math.max(0, Math.round(Number(latency_ms) || 0)),
    created_at: new Date(),
  };

  if (!pool) {
    memoryAiLogs.push({ id: memoryAiLogs.length + 1, ...entry });
    return entry;
  }

  const res = await query(
    `INSERT INTO ai_inference_logs (
       order_id, stage, model_name, input_features, predicted_output,
       recommended_price, breakdown, is_fallback, latency_ms
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      entry.order_id,
      entry.stage,
      entry.model_name,
      JSON.stringify(entry.input_payload || {}),
      entry.recommended_price,
      entry.recommended_price,
      JSON.stringify(entry.breakdown || {}),
      entry.is_fallback,
      entry.latency_ms,
    ]
  );
  return res.rows[0];
};

export const listAiLogsByOrderId = async (orderId) => {
  if (!pool) {
    return memoryAiLogs.filter((item) => item.order_id === orderId);
  }
  const res = await query(
    'SELECT * FROM ai_inference_logs WHERE order_id = $1 ORDER BY created_at ASC',
    [orderId]
  );
  return res.rows;
};

export const clearMemoryAiLogs = () => {
  memoryAiLogs.length = 0;
};

export default { insertAiLog, listAiLogsByOrderId, clearMemoryAiLogs };
