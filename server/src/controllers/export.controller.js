import { listOrders } from '../repositories/order.repository.js';

const csvCell = (value) => {
  const safe = String(value ?? '').replace(/[\r\n]/g, ' ').replace(/\"/g, '\"\"');
  const formulaSafe = /^\s*[=+@\-\t]/.test(safe) ? `'${safe}` : safe;
  return `\"${formulaSafe}\"`;
};

export const exportOrdersCsv = async (req, res, next) => {
  try {
    const orders = await listOrders({ limit: 10000 });

    const headers = [
      'ID',
      'NanoID',
      'Waktu',
      'Layanan',
      'Pelanggan',
      'WhatsApp',
      'Alamat Tujuan',
      'Jarak (km)',
      'Metode Bayar',
      'Status Bayar',
      'Harga Awal',
      'Harga Final',
      'Alasan Override',
      'Mitra',
      'Status',
    ];

    const rows = orders.map((o) => [
      csvCell(o.id), csvCell(o.nano_id), csvCell(new Date(o.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })),
      csvCell(o.service_type), csvCell(o.customer_name), csvCell(o.customer_phone),
      csvCell(o.dropoff_address), csvCell(o.distance_km || 0), csvCell(o.payment_method),
      csvCell(o.payment_status), csvCell(o.initial_estimated_price || 0),
      csvCell(o.final_price || 0), csvCell(o.price_override_reason),
      csvCell(o.assigned_mitra_name), csvCell(o.status),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');

    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="disuruhsuruh-orders-${Date.now()}.csv"`);
    res.status(200).send(csvContent);
  } catch (error) {
    next(error);
  }
};
