import { predictSentiment } from '../adapters/sentiment.adapter.js';
import { ClientError, ConflictError, NotFoundError } from '../exceptions/index.js';
import { findDetailsByOrderId } from '../repositories/orderDetail.repository.js';
import { createReview, findReview, listPendingReviewIds, saveAnalysis } from '../repositories/orderReview.repository.js';
import { findOrderById, findOrderByNanoId } from '../repositories/orderV2.repository.js';

const getServiceCategory = async (order) => {
  if (order.service_type === 'bersih_rumah') return 'cleaning_rumah';
  if (order.service_type !== 'antar_barang') return order.service_type;
  const { actual, initial } = await findDetailsByOrderId({ orderId: order.id, serviceType: order.service_type });
  const vehicle = actual?.vehicle_type ?? initial?.vehicle_type ?? order.dynamic_payload?.vehicle_type;
  return vehicle === 'mobil' ? 'antar_barang_mobil' : 'antar_barang_motor';
};

const pendingAnalyses = new Map();
const retryDelays = [2000, 15000, 60000, 300000];

const predictAndSave = async (order, text, attempt) => {
  try {
    const analysis = await predictSentiment({
      text, serviceCategory: await getServiceCategory(order), orderId: order.id,
    });
    await saveAnalysis(order.id, analysis);
    return true;
  } catch (err) {
    // Jangan masukkan teks ulasan atau data pemesan ke log.
    const status = err.response?.status;
    console.warn('[Sentiment] Analisis belum tersimpan:', status || err.code || 'INVALID_RESPONSE');
    const retryable = !status || status >= 500 || status === 408 || status === 429;
    if (retryable && attempt < retryDelays.length) {
      const orderId = order.id;
      setTimeout(() => resumeReview(orderId, attempt + 1), retryDelays[attempt]).unref();
    }
    return false;
  }
};

// Satu permintaan aktif per pesanan, termasuk saat server memulihkan ulasan tertunda.
const analyzeReview = (order, text, attempt = 0) => {
  if (pendingAnalyses.has(order.id)) return pendingAnalyses.get(order.id);
  const pending = predictAndSave(order, text, attempt).finally(() => pendingAnalyses.delete(order.id));
  pendingAnalyses.set(order.id, pending);
  return pending;
};

export const submitReview = async (nanoId, { rating, text }) => {
  const order = await findOrderByNanoId(nanoId);
  if (!order) throw new NotFoundError('Pesanan tidak ditemukan.');
  if (order.status !== 'COMPLETED') throw new ConflictError('Hanya pesanan selesai yang bisa dinilai.');

  // Simpan bintang dan ulasan sebelum menghubungi layanan di luar transaksi database.
  if (!/[\p{L}\p{N}]/u.test(text || '')) text = null;
  const created = await createReview(order, rating, text || null);
  if (!created) throw new ConflictError('Pesanan ini sudah dinilai atau statusnya berubah.');
  // Pelanggan bisa langsung menerima konfirmasi meski model masih dimuat.
  if (text) void analyzeReview(order, text);
  return { rating };
};

export const retryReviewAnalysis = async (orderId, attempt = 0) => {
  const order = await findOrderById(orderId);
  if (!order) throw new NotFoundError('Pesanan tidak ditemukan.');
  const review = await findReview(orderId);
  if (order.status !== 'COMPLETED' || !/[\p{L}\p{N}]/u.test(review?.review_text || '')) {
    throw new ConflictError('Tidak ada ulasan untuk dianalisis.');
  }
  if (review.analysis) return;
  const saved = await analyzeReview(order, review.review_text, attempt);
  if (!saved) {
    throw new ClientError('Analisis belum berhasil. Coba lagi nanti.', 503, 'SENTIMENT_UNAVAILABLE');
  }
};

// Baca ulang sebelum mencoba lagi agar hasil yang sudah tersimpan tidak diprediksi ulang.
async function resumeReview(orderId, attempt) {
  try {
    await retryReviewAnalysis(orderId, attempt);
  } catch (err) {
    if (!(err instanceof ClientError)) console.warn('[Sentiment] Gagal memuat ulasan:', err.code);
  }
}

export const resumePendingReviews = async () => {
  try {
    const ids = await listPendingReviewIds();
    for (const id of ids) await resumeReview(id, 0);
  } catch (err) {
    console.warn('[Sentiment] Gagal memuat daftar ulasan tertunda:', err.code);
  }
};
