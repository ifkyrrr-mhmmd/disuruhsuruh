import crypto from 'crypto';
import { query, pool } from '../db/connection.js';

const memoryPayments = new Map();

const exec = (dbClient, text, params) => (dbClient ? dbClient.query(text, params) : query(text, params));

export const createPayment = async (
  {
    orderId,
    method = 'COD',
    status = 'UNPAID',
    amount = 0,
    qrisQrUrl = null,
    midtransTransactionId = null,
    expiresAt = null,
  },
  dbClient = null
) => {
  const id = crypto.randomUUID();
  const now = new Date();

  if (!pool) {
    const record = {
      id,
      order_id: orderId,
      method,
      status,
      amount: Number(amount) || 0,
      qris_qr_url: qrisQrUrl,
      midtrans_transaction_id: midtransTransactionId,
      expires_at: expiresAt,
      paid_at: null,
      created_at: now,
      updated_at: now,
    };
    const list = memoryPayments.get(orderId) || [];
    list.push(record);
    memoryPayments.set(orderId, list);
    return record;
  }

  const res = await exec(
    dbClient,
    `INSERT INTO payments (
       id, order_id, method, status, amount, qris_qr_url, midtrans_transaction_id, expires_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [id, orderId, method, status, Number(amount) || 0, qrisQrUrl, midtransTransactionId, expiresAt]
  );
  return res.rows[0];
};

export const findLatestByOrderId = async (orderId, dbClient = null) => {
  if (!pool) {
    const list = memoryPayments.get(orderId) || [];
    return list.length > 0 ? list[list.length - 1] : null;
  }
  const res = await exec(
    dbClient,
    'SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1',
    [orderId]
  );
  return res.rows[0] || null;
};

export const expireUnpaidPayments = async (orderId, dbClient = null, paymentId = null) => {
  if (!pool) {
    const list = memoryPayments.get(orderId) || [];
    list.forEach((p) => {
      if (p.status === 'UNPAID' && (!paymentId || p.id === paymentId)) {
        p.status = 'EXPIRED';
        p.updated_at = new Date();
      }
    });
    return;
  }
  await exec(
    dbClient,
    `UPDATE payments SET status = 'EXPIRED', updated_at = NOW()
     WHERE order_id = $1 AND status = 'UNPAID' AND ($2::uuid IS NULL OR id = $2)`,
    [orderId, paymentId]
  );
};

export const markPaymentPaid = async (paymentId, orderId, dbClient = null) => {
  if (!pool) {
    const list = memoryPayments.get(orderId) || [];
    const target = list.find((p) => p.id === paymentId);
    if (!target || target.status !== 'UNPAID') return null;
    target.status = 'PAID';
    target.paid_at = new Date();
    target.updated_at = new Date();
    return target;
  }
  const res = await exec(
    dbClient,
    `UPDATE payments SET status = 'PAID', paid_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND status = 'UNPAID'
     RETURNING *`,
    [paymentId]
  );
  return res.rows[0] || null;
};

export const clearMemoryPayments = () => memoryPayments.clear();

export default {
  createPayment,
  findLatestByOrderId,
  expireUnpaidPayments,
  markPaymentPaid,
  clearMemoryPayments,
};
