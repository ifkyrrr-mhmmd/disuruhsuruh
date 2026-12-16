import { ConflictError } from '../exceptions/index.js';
import { verifyMidtransSignature, verifyPaidTransaction } from '../adapters/midtrans.adapter.js';
import { findByNanoId as findLegacyByNanoId, updateOrder as updateLegacyOrder } from '../models/order.model.js';
import orderRepo from '../repositories/order.repository.js';
import paymentRepo from '../repositories/payment.repository.js';

const resolveOrderByNotificationId = async (rawOrderId) => {
  const candidates = [rawOrderId];
  if (rawOrderId.includes('-')) {
    candidates.push(rawOrderId.split('-')[0]);
  }

  for (const nanoId of candidates) {
    const currentOrder = await orderRepo.findOrderByNanoId(nanoId);
    if (currentOrder) return { order: currentOrder, usesOrderRepository: true };
  }

  for (const nanoId of candidates) {
    const legacyOrder = await findLegacyByNanoId(nanoId);
    if (legacyOrder) return { order: legacyOrder, usesOrderRepository: false };
  }

  return { order: null, usesOrderRepository: false };
};

export const handleMidtransNotification = async (req, res, next) => {
  try {
    const notification = req.body;
    const { order_id, transaction_status, fraud_status, transaction_id, gross_amount } = notification;
    if (typeof order_id !== 'string' || !order_id) {
      return res.status(400).json({ status: 'fail', message: 'Parameter order_id wajib disertakan' });
    }

    const localMock = process.env.PAYMENT_MOCK_ENABLED === 'true' && process.env.NODE_ENV !== 'production';
    const mockAllowed = localMock && notification.is_test_mock === true;
    if (!mockAllowed && !verifyMidtransSignature(notification)) {
      return res.status(403).json({ status: 'fail', message: 'Signature Midtrans tidak valid' });
    }

    const { order, usesOrderRepository } = await resolveOrderByNotificationId(String(order_id));
    if (!order && !mockAllowed && process.env.MIDTRANS_IS_PRODUCTION === 'false'
      && /^ds_sandbox_check_\d+$/.test(order_id) && transaction_status === 'expire') {
      return res.status(200).json({ status: 'success', message: 'Pemeriksaan Sandbox selesai.' });
    }
    if (!order) {
      return res.status(404).json({ status: 'fail', message: `Order ${order_id} tidak ditemukan` });
    }

    const latestPayment = usesOrderRepository ? await paymentRepo.findLatestByOrderId(order.id) : null;
    const activeMethod = latestPayment?.method || order.payment_method;
    if (activeMethod !== 'QRIS_DIGITAL') {
      return res.status(409).json({
        status: 'fail',
        message: 'Notifikasi QRIS tidak cocok dengan metode pembayaran pesanan.',
      });
    }

    const providerId = latestPayment?.midtrans_transaction_id;
    const mockInvoice = localMock && providerId?.startsWith('trx_mock_');
    if (mockAllowed && !mockInvoice) return res.status(403).json({ status: 'fail' });
    if (providerId && !mockInvoice && providerId !== transaction_id) {
      return res.status(409).json({ status: 'fail', message: 'Transaksi tidak sesuai dengan tagihan.' });
    }

    const expectedAmount = latestPayment
      ? Number(latestPayment.amount)
      : (Number(order.final_price) || 0) + (Number(order.items_reimbursement_amount) || 0);
    const notifiedAmount = Number(gross_amount);
    if (!Number.isFinite(notifiedAmount) || notifiedAmount <= 0 || notifiedAmount !== Math.round(expectedAmount)) {
      return res.status(409).json({
        status: 'fail',
        message: 'Nominal notifikasi tidak sesuai dengan nominal pesanan.',
      });
    }

    // Idempotent: notifikasi duplikat tidak boleh mengubah pesanan yang sudah dibayar.
    if (order.payment_status === 'PAID' || latestPayment?.status === 'PAID') {
      return res.status(200).json({
        status: 'success',
        message: 'Pembayaran sudah tercatat sebelumnya.',
        data: { order_id, order_status: order.status, payment_status: 'PAID' },
      });
    }

    const isPaid = (transaction_status === 'capture' && fraud_status === 'accept') || transaction_status === 'settlement';
    if (isPaid && !mockInvoice && !(await verifyPaidTransaction(notification))) {
      return res.status(503).json({ status: 'fail', message: 'Pembayaran belum terverifikasi.' });
    }
    const closedStatuses = ['EXPIRED', 'CANCELLED_BY_USER', 'CANCELLED_BY_ADMIN', 'REFUNDED'];

    if (closedStatuses.includes(order.status)) {
      if (isPaid && order.status !== 'REFUNDED') {
        if (usesOrderRepository) {
          await orderRepo.atomicUpdateOrder({
            id: order.id,
            updateFields: {
              payment_status: 'PAID',
              payment_transaction_id: transaction_id || order.payment_transaction_id,
            },
          });
          if (latestPayment) {
            await paymentRepo.markPaymentPaid(latestPayment.id, order.id);
          }
        } else {
          await updateLegacyOrder(order.id, {
            payment_status: 'PAID',
            payment_transaction_id: transaction_id || order.payment_transaction_id,
          });
        }
        return res.status(200).json({
          status: 'success',
          message: 'Pembayaran diterima setelah pesanan ditutup. Pesanan tidak dibuka kembali dan perlu verifikasi admin.',
        });
      }
      return res.status(200).json({
        status: 'success',
        message: 'Notifikasi diabaikan karena pesanan sudah ditutup.',
      });
    }

    if (usesOrderRepository) {
      if (isPaid) {
        const nextStatus = order.status === 'AWAITING_PAYMENT'
          ? 'COMPLETED'
          : (order.mitra_id ? 'MITRA_ASSIGNED' : 'CONFIRMED');

        await orderRepo.withTransaction(async (client) => {
          const updated = await orderRepo.atomicUpdateOrder(
            {
              id: order.id,
              expectedStatus: order.status,
              updateFields: {
                status: nextStatus,
                payment_status: 'PAID',
                payment_transaction_id: transaction_id || order.payment_transaction_id,
              },
            },
            client
          );
          if (!updated) throw new ConflictError('Status tagihan telah berubah.');
          if (latestPayment && !(await paymentRepo.markPaymentPaid(latestPayment.id, order.id, client))) {
            throw new ConflictError('Tagihan ini tidak lagi aktif.');
          }
        });

        return res.status(200).json({
          status: 'success',
          message: 'Notifikasi pembayaran QRIS berhasil diproses.',
          data: { order_id, order_status: nextStatus, payment_status: 'PAID' },
        });
      }

      if (transaction_status === 'expire' || transaction_status === 'cancel' || transaction_status === 'deny') {
        // Postpaid safety: pekerjaan mitra sudah selesai, jangan batalkan pesanan.
        // Cukup kedaluwarsakan tagihan QRIS agar customer bisa ganti COD atau buat QRIS baru.
        if (latestPayment) await paymentRepo.expireUnpaidPayments(order.id, null, latestPayment.id);
        return res.status(200).json({
          status: 'success',
          message: 'Tagihan QRIS kedaluwarsa. Pelanggan dapat mengganti metode pembayaran atau memuat ulang QRIS.',
          data: { order_id, order_status: order.status, payment_status: 'UNPAID' },
        });
      }

      return res.status(200).json({
        status: 'success',
        message: 'Status notifikasi tidak memerlukan perubahan.',
        data: { order_id, order_status: order.status, payment_status: order.payment_status },
      });
    }

    let nextOrderStatus = order.status;
    let nextPaymentStatus = order.payment_status;
    if (isPaid) {
      nextOrderStatus = order.assigned_mitra_name ? 'MITRA_ASSIGNED' : 'CONFIRMED';
      nextPaymentStatus = 'PAID';
    } else if (transaction_status === 'expire') {
      nextOrderStatus = 'EXPIRED';
      nextPaymentStatus = 'UNPAID';
    } else if (transaction_status === 'cancel' || transaction_status === 'deny') {
      nextOrderStatus = 'CANCELLED_BY_ADMIN';
      nextPaymentStatus = 'UNPAID';
    } else if (transaction_status === 'pending') {
      nextOrderStatus = 'AWAITING_PAYMENT';
      nextPaymentStatus = 'UNPAID';
    } else {
      return res.status(200).json({ status: 'success', message: 'Status notifikasi tidak memerlukan perubahan.' });
    }

    await updateLegacyOrder(order.id, {
      status: nextOrderStatus,
      payment_status: nextPaymentStatus,
      payment_transaction_id: transaction_id || order.payment_transaction_id,
    });

    return res.status(200).json({
      status: 'success',
      message: 'Notifikasi pembayaran berhasil diproses',
      data: { order_id, order_status: nextOrderStatus, payment_status: nextPaymentStatus },
    });
  } catch (error) {
    return next(error);
  }
};

export default { handleMidtransNotification };
