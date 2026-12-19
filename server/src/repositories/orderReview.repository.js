import { pool, query } from '../db/connection.js';
import { withTransaction } from './order.repository.js';
import { findById } from './user.repository.js';

const memoryReviews = new Map();

export async function getReviewStats(orderIds) {
  if (pool) {
    const { rows } = await query(`
      SELECT COUNT(*)::int AS count, ROUND(AVG(rating), 1)::float AS average_rating,
        (COUNT(*) FILTER (WHERE analysis->>'sentiment' = 'positive'))::int AS positive,
        (COUNT(*) FILTER (WHERE analysis->>'sentiment' = 'negative'))::int AS negative,
        (COUNT(*) FILTER (WHERE review_text IS NULL))::int AS stars_only,
        (COUNT(*) FILTER (WHERE review_text IS NOT NULL AND analysis IS NULL))::int AS pending,
        (COUNT(*) FILTER (WHERE analysis->>'needs_manual_review' = 'true'))::int AS needs_manual_review
      FROM order_reviews`);
    return rows[0];
  }

  const stats = { count: 0, positive: 0, negative: 0, pending: 0, stars_only: 0, needs_manual_review: 0 };
  let sum = 0;
  for (const [id, { rating, review_text, analysis }] of memoryReviews) {
    if (orderIds && !orderIds.has(id)) continue;
    stats.count++;
    sum += rating;
    if (!review_text) stats.stars_only++;
    else if (!analysis) stats.pending++;
    else stats[analysis.sentiment]++;
    if (analysis?.needs_manual_review) stats.needs_manual_review++;
  }
  return { ...stats, average_rating: stats.count ? Math.round(sum * 10 / stats.count) / 10 : null };
}

export const createReview = async (order, rating, text) => {
  if (!pool) {
    if (memoryReviews.has(order.id)) return false;
    memoryReviews.set(order.id, {
      order_id: order.id, member_ids: order.member_ids, mitra_id: order.mitra_id, rating, review_text: text,
      analysis: null, created_at: new Date(),
    });
    for (const id of [order.mitra_id, ...(order.member_ids || [])]) {
      const mitra = await findById(id);
      if (mitra?.role !== 'MITRA') continue;
      const rows = [...memoryReviews.values()].filter(r => r.mitra_id === id || r.member_ids?.includes(id));
      mitra.rating = Math.round(rows.reduce((sum, r) => sum + r.rating, 0) * 10 / rows.length) / 10;
    }
    return true;
  }

  return withTransaction(async (client) => {
    const { rows } = await client.query(
      "SELECT mitra_id FROM orders WHERE id = $1 AND status = 'COMPLETED' FOR UPDATE",
      [order.id]
    );
    if (!rows.length) return false;
    const inserted = await client.query(
      `INSERT INTO order_reviews (order_id, rating, review_text) VALUES ($1, $2, $3)
       ON CONFLICT (order_id) DO NOTHING`,
      [order.id, rating, text]
    );
    if (!inserted.rowCount) return false;

    const team = await client.query('SELECT mitra_id FROM order_team WHERE order_id=$1 ORDER BY mitra_id', [order.id]);
    for (const { mitra_id: mitraId } of team.rows) {
      // Serialkan perhitungan bila dua pesanan Mitra yang sama dinilai bersamaan.
      await client.query("SELECT id FROM users WHERE id = $1 AND role = 'MITRA' FOR UPDATE", [mitraId]);
      await client.query(
        `UPDATE users SET rating = (
           SELECT ROUND(AVG(r.rating), 1) FROM order_reviews r
           JOIN order_team t ON t.order_id = r.order_id WHERE t.mitra_id = $1
         ), updated_at = NOW() WHERE id = $1 AND role = 'MITRA'`,
        [mitraId]
      );
    }
    return true;
  });
};

export const findReview = async (orderId) => {
  if (!pool) return memoryReviews.get(orderId) || null;
  const { rows } = await query('SELECT * FROM order_reviews WHERE order_id = $1', [orderId]);
  const review = rows[0];
  if (review && !/[\p{L}\p{N}]/u.test(review.review_text || '')) {
    return { ...review, review_text: null, analysis: null };
  }
  return review || null;
};

export const listPendingReviewIds = async () => {
  if (!pool) {
    return [...memoryReviews.values()]
      .filter((review) => review.review_text?.trim() && !review.analysis)
      .map((review) => review.order_id);
  }
  const { rows } = await query(
    `SELECT order_id FROM order_reviews
     WHERE analysis IS NULL AND review_text !~ '^[[:space:][:punct:]—–…]*$'
     ORDER BY created_at`
  );
  return rows.map((row) => row.order_id);
};

export const saveAnalysis = async (orderId, analysis) => {
  if (!pool) {
    const review = memoryReviews.get(orderId);
    if (review && !review.analysis) review.analysis = analysis;
    return;
  }
  await query(
    'UPDATE order_reviews SET analysis = $2 WHERE order_id = $1 AND analysis IS NULL',
    [orderId, analysis]
  );
};

// Ambil semua ringkasan dalam satu kueri tanpa membawa teks ulasan ke tabel Admin.
export const getReviewSummaries = async (orderIds) => {
  if (!orderIds.length) return new Map();
  if (!pool) {
    const reviews = orderIds.map((id) => memoryReviews.get(id)).filter(Boolean);
    return new Map(reviews.map((r) => [r.order_id, {
      rating: r.rating, has_text: Boolean(r.review_text),
      sentiment: r.analysis?.sentiment ?? null, needs_manual_review: r.analysis?.needs_manual_review ?? false,
    }]));
  }
  const { rows } = await query(
    `SELECT order_id, rating, COALESCE(review_text,'') !~ '^[[:space:][:punct:]—–…]*$' AS has_text,
            analysis->>'sentiment' AS sentiment,
            COALESCE((analysis->>'needs_manual_review')::boolean, FALSE) AS needs_manual_review
     FROM order_reviews WHERE order_id = ANY($1::uuid[])`,
    [orderIds]
  );
  return new Map(rows.map(({ order_id, ...summary }) => [order_id, summary]));
};
