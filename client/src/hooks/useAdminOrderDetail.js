import { useEffect, useState } from 'react';
import api from '../lib/api';

export function useAdminOrderDetail(orderId, review) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Pertahankan rincian yang terbuka saat daftar mendeteksi penilaian atau hasil baru.
    setDetail((current) => current?.id === orderId ? current : null);
    setError('');
    if (!orderId) return;
    let cancelled = false;

    api.get(`/admin/orders/${orderId}`, { portal: 'admin' })
      .then((res) => {
        const data = res.data?.data;
        if (data?.id !== orderId || !data.details) throw new Error();
        if (!cancelled) setDetail(data);
      })
      .catch(() => {
        if (!cancelled) setError('Rincian pesanan gagal dimuat.');
      });

    return () => { cancelled = true; };
  }, [orderId, attempt, review?.rating, review?.sentiment]);

  return { detail: detail?.id === orderId ? detail : null, error, retry: () => setAttempt((n) => n + 1) };
}
