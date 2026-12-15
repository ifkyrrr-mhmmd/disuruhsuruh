import axios from 'axios';
import crypto from 'crypto';

const midtransBase = () => process.env.MIDTRANS_IS_PRODUCTION === 'true'
  ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';

export const verifyPaidTransaction = async ({ order_id, transaction_id, gross_amount }) => {
  if (typeof transaction_id !== 'string' || !transaction_id || !process.env.MIDTRANS_SERVER_KEY) return false;
  const auth = Buffer.from(process.env.MIDTRANS_SERVER_KEY + ':').toString('base64');
  const url = midtransBase() + '/v2/' + encodeURIComponent(transaction_id) + '/status';
  try {
    const { data } = await axios.get(url, {
      headers: { Authorization: 'Basic ' + auth, Accept: 'application/json' },
      timeout: 5000, maxRedirects: 0,
    });
    return data.order_id === order_id && data.transaction_id === transaction_id &&
      data.payment_type === 'qris' && Number(data.gross_amount) === Number(gross_amount) &&
      data.transaction_status === 'settlement' && (!data.fraud_status || data.fraud_status === 'accept');
  } catch {
    throw Object.assign(new Error('Status Midtrans belum dapat diperiksa.'), { statusCode: 503 });
  }
};

export const generateDynamicQRIS = async (order) => {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  const mockEnabled = process.env.PAYMENT_MOCK_ENABLED === 'true' && process.env.NODE_ENV !== 'production';
  const isDummyKey = !serverKey || serverKey.includes('xxxx');

  const expiryDate = new Date(Date.now() + 15 * 60 * 1000); // 15 Menit

  if (isDummyKey) {
    if (!mockEnabled) {
      const error = new Error('MIDTRANS_NOT_CONFIGURED: Konfigurasi pembayaran QRIS belum tersedia.');
      error.statusCode = 503;
      throw error;
    }
    return {
      qris_qr_url: `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=https://simulator.sandbox.midtrans.com/qris/${order.nano_id}`,
      payment_expiry_at: expiryDate.toISOString(),
      transaction_id: `trx_mock_${order.nano_id}`,
      is_mock: true,
    };
  }

  const authHeader = Buffer.from(`${serverKey}:`).toString('base64');
  const apiBase = midtransBase();
  const payload = {
    payment_type: 'qris',
    transaction_details: {
      order_id: order.nano_id,
      gross_amount: Math.round(Number(order.final_price)),
    },
    qris: {
      acquirer: 'gopay',
    },
    custom_expiry: {
      expiry_duration: 15,
      unit: 'minute',
    },
  };

  try {
    const res = await axios.post(
      `${apiBase}/v2/charge`,
      payload,
      {
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Basic ${authHeader}`,
        },
        timeout: 5000,
        maxRedirects: 0,
      }
    );

    const qrAction = res.data.actions?.find((a) => a.name === 'generate-qr-code');
    const qrUrl = qrAction?.url;
    if (!qrUrl || !res.data.transaction_id || !qrUrl.startsWith(apiBase + '/')) {
      const error = new Error('MIDTRANS_QRIS_ACTION_MISSING: Midtrans tidak mengembalikan URL QRIS.');
      error.statusCode = 502;
      throw error;
    }

    return {
      qris_qr_url: qrUrl,
      payment_expiry_at: expiryDate.toISOString(),
      transaction_id: res.data.transaction_id,
      is_mock: false,
    };
  } catch (err) {
    console.error('[MIDTRANS ADAPTER] QRIS charge failed:', err.message);
    throw err;
  }
};

export const verifyMidtransSignature = (notification) => {
  const { order_id, status_code, gross_amount, signature_key } = notification;
  const secret = process.env.MIDTRANS_SIGNATURE_SECRET_KEY;
  if (!secret || typeof signature_key !== 'string' || !/^[a-f0-9]{128}$/i.test(signature_key)
      || !order_id || !status_code || gross_amount === undefined) return false;

  const rawString = `${order_id}${status_code}${gross_amount}${secret}`;
  const calculatedHash = crypto.createHash('sha512').update(rawString).digest('hex');

  const expected = Buffer.from(calculatedHash, 'hex');
  const received = Buffer.from(String(signature_key), 'hex');
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
};

export default {
  generateDynamicQRIS,
  verifyMidtransSignature,
};
