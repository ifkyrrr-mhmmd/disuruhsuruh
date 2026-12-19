import { query } from '../db/connection.js';

const service = "CASE WHEN o.service_type='bersih_rumah' THEN 'cleaning_rumah' ELSE o.service_type::text END";
const localDate = "(o.created_at AT TIME ZONE 'Asia/Makassar')";
const paid =
  "o.payment_status='PAID' AND o.status NOT IN ('REFUNDED','CANCELLED_BY_ADMIN','CANCELLED_BY_USER')";
const meaningful = "COALESCE(r.review_text,'') !~ '^[[:space:][:punct:]—–…]*$'";

export async function operationalStats() {
  const { rows } = await query(`SELECT count(*)::int AS total,
    count(*) FILTER (WHERE status='PENDING_REVIEW')::int AS pending_review,
    count(*) FILTER (WHERE status='AWAITING_FINAL_PRICE')::int AS awaiting_final_price,
    count(*) FILTER (WHERE status='AWAITING_PAYMENT')::int AS awaiting_payment,
    count(*) FILTER (WHERE status IN ('CONFIRMED','PAYMENT_CONFIRMED','MITRA_ASSIGNED','IN_PROGRESS'))::int AS active,
    count(*) FILTER (WHERE status IN ('REFUND_REQUESTED','REFUNDED'))::int AS refund,
    count(*) FILTER (WHERE status='REFUND_REQUESTED')::int AS refund_requested,
    count(*) FILTER (WHERE status='COMPLETED')::int AS completed,
    COALESCE(sum(final_price) FILTER (WHERE ${paid}),0)::float AS revenue_idr
    FROM orders o`);
  return rows[0];
}

// One row per order. Refunds and multiple payment attempts cannot duplicate revenue.
export async function analytics({ from, to, service: category, method }) {
  const { rows } = await query(
    `WITH base AS (
    SELECT ${localDate} AS stamp, ${service} AS category,
      COALESCE(o.dropoff_district::text,'Belum tercatat') AS district,
      o.payment_method AS method, ${paid} AS paid, o.status='COMPLETED' AS done,
      o.final_price AS fee, o.initial_estimated_price AS initial,
      r.rating, ${meaningful} AS written, r.analysis->>'sentiment' AS sentiment,
      (r.analysis->>'needs_manual_review')::boolean AS flagged
    FROM orders o LEFT JOIN order_reviews r ON r.order_id=o.id
    WHERE ($1::date IS NULL OR o.created_at >= ($1::date::timestamp AT TIME ZONE 'Asia/Makassar'))
      AND ($2::date IS NULL OR o.created_at < (($2::date+1)::timestamp AT TIME ZONE 'Asia/Makassar'))
      AND ($3::text IS NULL OR ${service}=$3)
      AND ($4::text IS NULL OR o.payment_method::text=$4)
  ), metrics AS (
    SELECT count(*) AS total_orders, count(*) FILTER (WHERE done) AS completed,
      count(*) FILTER (WHERE paid) AS paid_count, COALESCE(sum(fee) FILTER (WHERE paid),0) AS revenue,
      count(*) FILTER (WHERE done AND initial>0) AS comparable,
      count(*) FILTER (WHERE done AND initial>0 AND fee<>initial) AS adjusted,
      round(avg(abs(fee-initial)) FILTER (WHERE done AND initial>0 AND fee<>initial)) AS difference,
      json_build_object('count',count(rating),'average_rating',round(avg(rating),1),
        'positive',count(*) FILTER (WHERE written AND sentiment='positive'),
        'negative',count(*) FILTER (WHERE written AND sentiment='negative'),
        'pending',count(*) FILTER (WHERE written AND sentiment IS NULL),
        'stars_only',count(*) FILTER (WHERE rating IS NOT NULL AND NOT written),
        'needs_manual_review',count(*) FILTER (WHERE written AND flagged)) AS reviews
    FROM base
  )
  SELECT to_json(metrics) AS metrics,
    (SELECT json_agg(t ORDER BY t.stamp) FROM (
      SELECT to_char(stamp,'YYYY-MM-DD HH24') AS stamp, count(*) AS count,
        coalesce(sum(fee) FILTER (WHERE paid),0) AS revenue FROM base GROUP BY 1
    ) t) AS trend,
    (SELECT json_agg(t ORDER BY t.count DESC) FROM (SELECT category AS service_type,count(*) AS count FROM base GROUP BY 1) t) AS by_service,
    (SELECT json_agg(t ORDER BY t.count DESC) FROM (SELECT district,count(*) AS count FROM base GROUP BY 1) t) AS by_district,
    (SELECT json_agg(t ORDER BY t.count DESC) FROM (SELECT method,count(*) AS count FROM base WHERE paid GROUP BY 1) t) AS payments
  FROM metrics`,
    [from, to, category, method],
  );
  return formatAnalytics(rows[0]);
}

export function formatAnalytics({ metrics, trend, by_service, by_district, payments }) {
  const hours = Array.from({ length: 24 }, (_, i) => ({ hour: String(i).padStart(2, '0') + ':00', count: 0 }));
  for (const point of trend || []) hours[Number(point.stamp.slice(-2))].count += point.count;
  const { comparable, adjusted, difference } = metrics;
  return {
    ...metrics,
    trend: trend || [],
    by_hour: hours,
    by_service: by_service || [],
    by_district: by_district || [],
    payments: payments || [],
    pricing_accuracy: {
      adjusted_orders: adjusted,
      adjustment_rate_pct: comparable ? Math.round((adjusted / comparable) * 10000) / 100 : 0,
      avg_abs_diff_idr: difference ?? 0,
    },
  };
}

export async function reviews({ from, to, service: category, mitra, rating, q, kind, sort, page }) {
  const direction = sort === 'oldest' ? 'ASC' : 'DESC';
  const { rows } = await query(
    `WITH base AS (
    SELECT o.id, o.nano_id, ${service} AS service_type, coalesce(u.name,o.assigned_mitra_name) AS partner,
      r.rating, r.created_at, CASE WHEN ${meaningful} THEN r.review_text END AS comment,
      CASE WHEN NOT (${meaningful}) THEN 'stars' ELSE r.analysis->>'sentiment' END AS kind
    FROM order_reviews r JOIN orders o ON o.id=r.order_id LEFT JOIN users u ON u.id=o.mitra_id
    WHERE ($1::date IS NULL OR ${localDate}::date >= $1)
      AND ($2::date IS NULL OR ${localDate}::date <= $2)
      AND ($3::text IS NULL OR ${service}=$3)
      AND ($4::uuid IS NULL OR o.id IN (SELECT order_id FROM order_team WHERE mitra_id=$4))
      AND ($5::int IS NULL OR r.rating=$5)
      AND ($6::text IS NULL OR strpos(lower(concat_ws(' ',o.nano_id,r.review_text)),lower($6))>0)
  ), filtered AS (SELECT * FROM base WHERE $7::text IS NULL OR kind=$7)
  SELECT (SELECT count(*)::int FROM filtered) AS total,
    (SELECT round(avg(rating),1)::float FROM filtered) AS average,
    (SELECT json_object_agg(rating,n) FROM (SELECT rating,count(*) AS n FROM filtered GROUP BY rating) t) AS stars,
    (SELECT json_agg(t ORDER BY t.created_at ${direction}, t.id) FROM (
      SELECT * FROM filtered ORDER BY created_at ${direction},id LIMIT 10 OFFSET $8
    ) t) AS items,
    (SELECT json_agg(t ORDER BY t.name) FROM (SELECT id,name FROM users WHERE role='MITRA') t) AS partners`,
    [from, to, category, mitra, rating, q, kind, (page - 1) * 10],
  );
  return { ...rows[0], items: rows[0].items || [], partners: rows[0].partners || [] };
}
