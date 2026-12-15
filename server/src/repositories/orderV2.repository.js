import crypto from 'crypto';
import { query, pool } from '../db/connection.js';

const teamColumns = `o.*, ARRAY(SELECT mitra_id FROM order_members WHERE order_id=o.id) AS member_ids,
       ARRAY(SELECT name FROM order_members m JOIN users mu ON mu.id=m.mitra_id WHERE m.order_id=o.id) AS member_names,
       u.name AS mitra_user_name, u.phone AS mitra_user_phone`;

const memoryOrdersV2 = new Map();
const memoryServices = [
  { id: 1, category: 'antar_barang', title: 'Antar Barang / Kurir Instan', base_fare: 15000, per_km_rate: 2000, hourly_rate: 0, is_active: true },
  { id: 2, category: 'titip_beli', title: 'Titip Beli / Jastip Belanja', base_fare: 15000, per_km_rate: 2000, hourly_rate: 0, is_active: true },
  { id: 3, category: 'cleaning_rumah', title: 'Cleaning Rumah & Kos', base_fare: 20000, per_km_rate: 0, hourly_rate: 60000, is_active: true },
  { id: 4, category: 'cleaning_tandon', title: 'Cleaning Tandon / Toren', base_fare: 150000, per_km_rate: 0, hourly_rate: 0, is_active: true },
  { id: 5, category: 'layanan_lainnya', title: 'Layanan Lainnya (Khusus)', base_fare: 0, per_km_rate: 0, hourly_rate: 0, is_active: true },
];

const exec = (dbClient, text, params) => (dbClient ? dbClient.query(text, params) : query(text, params));

export const withTransaction = async (fn) => {
  if (!pool) return fn(null);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export const listActiveServices = async () => {
  if (!pool) return memoryServices.filter((s) => s.is_active);
  const res = await query('SELECT * FROM services WHERE is_active = TRUE ORDER BY id ASC');
  return res.rows;
};

export const findServiceByCode = async (code, dbClient = null) => {
  if (!pool) return memoryServices.find((s) => s.category === code) || null;
  const res = await exec(dbClient, 'SELECT * FROM services WHERE category = $1 LIMIT 1', [code]);
  return res.rows[0] || null;
};

export const insertOrderV2 = async (orderData, dbClient = null) => {
  const id = crypto.randomUUID();
  const now = new Date();
  const fullOrder = {
    id,
    ...orderData,
    items_reimbursement_amount: Number(orderData.items_reimbursement_amount) || 0,
    status: orderData.status || 'PENDING_REVIEW',
    payment_method: orderData.payment_method || 'COD',
    payment_status: orderData.payment_status || 'UNPAID',
    created_at: now,
    updated_at: now,
  };

  if (!pool) {
    memoryOrdersV2.set(id, fullOrder);
    return fullOrder;
  }

  const res = await exec(
    dbClient,
    `INSERT INTO orders (
       id, nano_id, service_type, service_id, mitra_id, approved_by,
       customer_name, customer_phone, pickup_address, dropoff_address,
       pickup_district, dropoff_district, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng,
       distance_km, dynamic_payload, initial_estimated_price, mitra_predicted_price,
       final_price, items_reimbursement_amount, mitra_adjustment_notes, price_override_reason,
       custom_service_notes, predicted_duration_minutes, payment_method, payment_status,
       status, assigned_mitra_name, assigned_mitra_phone
     ) VALUES (
       $1,$2,$3,$4,$5,$6,
       $7,$8,$9,$10,
       $11,$12,$13,$14,$15,$16,
       $17,$18,$19,$20,
       $21,$22,$23,$24,
       $25,$26,$27,$28,
       $29,$30,$31
     ) RETURNING *`,
    [
      id,
      fullOrder.nano_id,
      fullOrder.service_type,
      fullOrder.service_id || null,
      fullOrder.mitra_id || null,
      fullOrder.approved_by || null,
      fullOrder.customer_name,
      fullOrder.customer_phone,
      fullOrder.pickup_address || null,
      fullOrder.dropoff_address,
      fullOrder.pickup_district || null,
      fullOrder.dropoff_district || null,
      fullOrder.pickup_lat ?? null,
      fullOrder.pickup_lng ?? null,
      fullOrder.dropoff_lat,
      fullOrder.dropoff_lng,
      Number(fullOrder.distance_km) || 0,
      JSON.stringify(fullOrder.dynamic_payload || {}),
      Number(fullOrder.initial_estimated_price) || 0,
      fullOrder.mitra_predicted_price ?? null,
      Number(fullOrder.final_price) || 0,
      fullOrder.items_reimbursement_amount,
      fullOrder.mitra_adjustment_notes || null,
      fullOrder.price_override_reason || null,
      fullOrder.custom_service_notes || null,
      fullOrder.predicted_duration_minutes || 20,
      fullOrder.payment_method,
      fullOrder.payment_status,
      fullOrder.status,
      fullOrder.assigned_mitra_name || null,
      fullOrder.assigned_mitra_phone || null,
    ]
  );
  return res.rows[0];
};

export const findOrderById = async (id, dbClient = null) => {
  if (!pool) return memoryOrdersV2.get(id) || null;
  const res = await exec(
    dbClient,
    `SELECT ${teamColumns}
     FROM orders o
     LEFT JOIN users u ON o.mitra_id = u.id
     WHERE o.id = $1 LIMIT 1`,
    [id]
  );
  return res.rows[0] || null;
};

export const findOrderByNanoId = async (nanoId, dbClient = null) => {
  if (!pool) {
    for (const order of memoryOrdersV2.values()) {
      if (order.nano_id === nanoId) return order;
    }
    return null;
  }
  const res = await exec(
    dbClient,
    `SELECT ${teamColumns}
     FROM orders o
     LEFT JOIN users u ON o.mitra_id = u.id
     WHERE o.nano_id = $1 LIMIT 1`,
    [nanoId]
  );
  return res.rows[0] || null;
};

export const findOrderForMitra = async (orderId, mitraId, dbClient = null) => {
  if (!pool) {
    const order = memoryOrdersV2.get(orderId);
    if (!order || order.mitra_id !== mitraId) return null;
    return order;
  }
  const res = await exec(
    dbClient,
    'SELECT * FROM orders WHERE id = $1 AND mitra_id = $2 LIMIT 1',
    [orderId, mitraId]
  );
  return res.rows[0] || null;
};

export const atomicUpdateOrder = async ({ id, expectedStatus, mitraId = null, updateFields }, dbClient = null) => {
  if (!pool) {
    const existing = memoryOrdersV2.get(id);
    if (!existing) return null;
    if (expectedStatus && existing.status !== expectedStatus) return null;
    if (mitraId && existing.mitra_id !== mitraId) return null;
    const updated = { ...existing, ...updateFields, updated_at: new Date() };
    memoryOrdersV2.set(id, updated);
    return updated;
  }

  const keys = Object.keys(updateFields);
  if (keys.length === 0) return findOrderById(id, dbClient);

  const setClause = keys.map((k, idx) => `"${k}" = $${idx + 1}`).join(', ');
  const values = keys.map((k) => updateFields[k]);

  values.push(id);
  let where = `id = $${values.length}`;

  if (expectedStatus) {
    values.push(expectedStatus);
    where += ` AND status = $${values.length}`;
  }
  if (mitraId) {
    values.push(mitraId);
    where += ` AND mitra_id = $${values.length}`;
  }

  const res = await exec(
    dbClient,
    `UPDATE orders SET ${setClause}, updated_at = NOW() WHERE ${where} RETURNING *`,
    values
  );
  return res.rows[0] || null;
};

export const listOrdersV2 = async ({ status, district, serviceType, mitraId, scope, search, limit = 50, offset = 0 } = {}) => {
  const statuses = Array.isArray(status) ? status : [status];
  const activeMitraStatuses = ['MITRA_ASSIGNED', 'IN_PROGRESS', 'AWAITING_FINAL_PRICE', 'AWAITING_PAYMENT'];
  const historyMitraStatuses = ['COMPLETED', 'CANCELLED_BY_ADMIN', 'REFUND_REQUESTED', 'REFUNDED'];

  if (!pool) {
    let rows = Array.from(memoryOrdersV2.values());
    if (status) rows = rows.filter((o) => statuses.includes(o.status));
    if (search) rows = rows.filter(o => [o.nano_id, o.customer_name].join(' ').toLowerCase().includes(search.toLowerCase()));
    if (district) rows = rows.filter((o) => o.dropoff_district === district);
    if (serviceType) rows = rows.filter((o) => o.service_type === serviceType);
    if (mitraId) rows = rows.filter((o) => o.mitra_id === mitraId || o.member_ids?.includes(mitraId));
    if (scope === 'active') rows = rows.filter((o) => activeMitraStatuses.includes(o.status));
    if (scope === 'history') rows = rows.filter((o) => historyMitraStatuses.includes(o.status));
    rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at) || b.id.localeCompare(a.id));
    return rows.slice(offset, offset + limit);
  }

  const clauses = [];
  const params = [];

  if (search) {
    params.push(search);
    clauses.push("strpos(lower(o.nano_id || ' ' || o.customer_name), lower($1)) > 0");
  }
  if (status) {
    params.push(statuses);
    clauses.push(`o.status = ANY($${params.length}::order_status[])`);
  }
  if (district) {
    params.push(district);
    clauses.push(`o.dropoff_district = $${params.length}`);
  }
  if (serviceType) {
    if (serviceType === 'cleaning_rumah') clauses.push("o.service_type::text IN ('cleaning_rumah','bersih_rumah')");
    else {
      params.push(serviceType);
      clauses.push(`o.service_type = $${params.length}`);
    }
  }
  if (mitraId) {
    params.push(mitraId);
    clauses.push(`o.id IN (SELECT order_id FROM order_team WHERE mitra_id = $${params.length})`);
  }
  if (scope === 'active') {
    params.push(activeMitraStatuses);
    clauses.push(`o.status = ANY($${params.length}::order_status[])`);
  }
  if (scope === 'history') {
    params.push(historyMitraStatuses);
    clauses.push(`o.status = ANY($${params.length}::order_status[])`);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  params.push(limit, offset);
  const res = await query(
    `SELECT ${teamColumns}
     FROM orders o
     LEFT JOIN users u ON o.mitra_id = u.id
     ${where}
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return res.rows;
};

export async function countCompletedByMitra(mitraId) {
  if (!pool) {
    return [...memoryOrdersV2.values()].filter(o => (o.mitra_id === mitraId || o.member_ids?.includes(mitraId)) && o.status === 'COMPLETED').length;
  }
  const { rows } = await query(
    "SELECT COUNT(*)::int AS completed FROM orders o JOIN order_team t ON t.order_id=o.id WHERE t.mitra_id = $1 AND status = 'COMPLETED'", [mitraId]
  );
  return rows[0].completed;
}

export const clearMemoryOrdersV2 = () => memoryOrdersV2.clear();

export default {
  withTransaction,
  listActiveServices,
  findServiceByCode,
  insertOrderV2,
  findOrderById,
  findOrderByNanoId,
  findOrderForMitra,
  atomicUpdateOrder,
  listOrdersV2,
  clearMemoryOrdersV2,
};
