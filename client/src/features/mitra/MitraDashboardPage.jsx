import React, { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bike, ChevronDown, LogOut, Power, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import api from '../../lib/api';
import { formatRupiah } from '../../lib/utils';
import { useAuth } from '../../hooks/useAuth';
import { usePolling } from '../../hooks/usePolling';
import { useAudioAlert } from '../../hooks/useAudioAlert';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/Tabs';
import ModernConfirmDialog from '../../components/ui/ModernConfirmDialog';
import ModernAlertDialog from '../../components/ui/ModernAlertDialog';
import MitraOrderCard from './MitraOrderCard';
import MitraAdjustmentDialog from './MitraAdjustmentDialog';

export default function MitraDashboardPage() {
  const [scope, setScope] = useState('active');
  const [orders, setOrders] = useState([]);
  const [togglingAvail, setTogglingAvail] = useState(false);
  const [adjustOrder, setAdjustOrder] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [alertModal, setAlertModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  React.useEffect(() => {
    if (!showProfile) return;
    const controller = new AbortController();
    setStats(null);
    api.get('/mitra/profile-stats', { portal: 'mitra', signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setStats(data.data); })
      .catch(() => { if (!controller.signal.aborted) setStats({ error: true }); });
    return () => controller.abort();
  }, [showProfile]);

  const requestId = useRef(0);
  const prevActiveCountRef = useRef(0);

  const { user, logout, updateMitraAvailability } = useAuth('mitra');
  const { play, isMuted, toggleMute } = useAudioAlert(false);
  const navigate = useNavigate();

  const fetchOrders = useCallback(async (targetScope = scope) => {
    const request = ++requestId.current;
    try {
      const res = await api.get(`/mitra/orders?scope=${targetScope}`, { portal: 'mitra' });
      if (request !== requestId.current) return;
      const fetched = res.data?.data?.orders;
      if (!Array.isArray(fetched)) throw new Error('Daftar tugas tidak tersedia.');
      if (targetScope === 'active') {
        if (prevActiveCountRef.current > 0 && fetched.length > prevActiveCountRef.current) {
          play('chime');
        }
        prevActiveCountRef.current = fetched.length;
      }
      setOrders(fetched);
      setError(null);
    } catch (err) {
      if (request !== requestId.current) return;
      if (err.status === 401 || err.status === 403) {
        await logout();
        navigate('/mitra/login', { replace: true });
        return;
      }

      setError('Gagal memuat daftar tugas. Periksa koneksi internet Anda.');
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, [logout, navigate, play, scope]);

  usePolling(fetchOrders, 7000, { enabled: true, immediate: true });

  const changeScope = (nextScope) => {
    setScope(nextScope);
    setOrders([]);
    setError(null);
    setLoading(true);
    fetchOrders(nextScope);
  };

  const handleToggleAvailability = async () => {
    const nextAvail = !user?.is_available;
    setTogglingAvail(true);
    try {
      await updateMitraAvailability(nextAvail);
    } catch (err) {
      setAlertModal({
        title: 'Gagal Mengubah Status Kerja',
        message: err.message || 'Coba ulangi beberapa saat lagi.',
        variant: 'error',
      });
    } finally {
      setTogglingAvail(false);
    }
  };

  const runConfirmedAction = async (actionFn, successTitle) => {
    setConfirmLoading(true);
    try {
      await actionFn();
      setConfirmModal(null);
      await fetchOrders();
      if (successTitle) {
        setAlertModal({ title: successTitle, message: 'Status pesanan telah diperbarui.', variant: 'success' });
      }
    } catch (err) {
      setConfirmModal(null);
      setAlertModal({
        title: 'Aksi Gagal Diproses',
        message: err.message || 'Terjadi kendala saat memperbarui pesanan.',
        variant: 'error',
      });
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleStart = (order) => {
    setConfirmModal({
      title: 'Mulai Kerjakan Pesanan?',
      message: `Konfirmasi mulai mengerjakan pesanan ${order.nano_id} sekarang.`,
      confirmLabel: 'Ya, Mulai Sekarang',
      onConfirm: () =>
        runConfirmedAction(
          () =>
            api.patch(
              `/mitra/orders/${order.id}/start`,
              { expected_status: 'MITRA_ASSIGNED' },
              { portal: 'mitra' }
            ),
          'Pesanan Dimulai'
        ),
    });
  };

  const handleCompleteMatch = (order, reimbursementAmount) => {
    const servicePrice = Number(order.final_price ?? order.initial_estimated_price);
    const total = servicePrice + reimbursementAmount;
    setConfirmModal({
      title: 'Terbitkan Tagihan Final?',
      message: `Tagihan ${order.nano_id} sebesar ${formatRupiah(total)} (jasa ${formatRupiah(servicePrice)}${reimbursementAmount > 0 ? ` + belanja ${formatRupiah(reimbursementAmount)}` : ''}).`,
      confirmLabel: 'Ya, Terbitkan Tagihan',
      onConfirm: () =>
        runConfirmedAction(
          () =>
            api.post(
              `/mitra/orders/${order.id}/complete-match`,
              {
                expected_status: 'IN_PROGRESS',
                expected_price: servicePrice,
                items_reimbursement_amount: reimbursementAmount,
              },
              { portal: 'mitra' }
            ),
          'Tagihan Diterbitkan'
        ),
    });
  };

  const handleConfirmCod = (order, expectedAmount) => {
    setConfirmModal({
      title: 'Konfirmasi Terima Uang Tunai?',
      message: `Pastikan Anda sudah menerima uang tunai tepat sebesar ${formatRupiah(expectedAmount)} dari pelanggan.`,
      confirmLabel: 'Ya, Uang Diterima',
      onConfirm: () =>
        runConfirmedAction(
          () =>
            api.post(
              `/mitra/orders/${order.id}/confirm-cod`,
              { expected_status: 'AWAITING_PAYMENT', expected_amount: expectedAmount },
              { portal: 'mitra' }
            ),
          'Pesanan Selesai & Lunas'
        ),
    });
  };

  const isAvailable = user?.is_available !== false;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-charcoal-900 pb-20">
      <header className="sticky top-0 z-30 bg-white border-b border-stone-200 shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <button type="button" aria-expanded={showProfile} aria-label="Profil Mitra"
            onClick={() => setShowProfile(!showProfile)} className="flex items-center gap-2 min-w-0 text-left">
            <span className="w-8 h-8 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0">
              <Bike className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="font-extrabold text-sm text-charcoal-900 block truncate">
                {user?.name || 'Portal Mitra'}
              </span>
              <span className="text-xs text-stone-600 block">
                {showProfile ? 'Tutup profil' : 'Lihat profil'}
              </span>
            </span>
            <ChevronDown className={`h-4 w-4 shrink-0 ${showProfile ? 'rotate-180' : ''}`} />
          </button>

          <div className="flex items-center justify-between gap-1.5 shrink-0">
            <button
              type="button"
              disabled={togglingAvail}
              aria-pressed={isAvailable}
              onClick={handleToggleAvailability}
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl border transition ${
                isAvailable
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                  : 'bg-stone-100 text-stone-600 border-stone-300 hover:bg-stone-200'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{isAvailable ? 'Siap Kerja' : 'Libur'}</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
              className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-brand-600" />}
            </button>

            <button
              type="button"
              onClick={() => fetchOrders()}
              aria-label="Muat ulang daftar tugas"
              className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/mitra/login', { replace: true });
              }}
              aria-label="Keluar dari portal mitra"
              className="p-2 rounded-xl text-stone-500 hover:text-red-600 hover:bg-red-50"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
        {showProfile && (
          <div className="mx-auto max-w-3xl px-4 pb-3 text-sm text-stone-700 break-words">
            <p className="font-bold">{user?.name} (@{user?.username})</p>
            <p>{user?.phone && `${user.phone} · `}{isAvailable ? 'Siap kerja' : 'Libur'}</p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-semibold" role="status">
              {!stats ? 'Memuat ringkasan…' : stats.error ? 'Ringkasan belum tersedia.' : (
                <>
                  <span>{stats.completed} pekerjaan selesai</span>
                  <span>{stats.rating == null ? 'Belum dinilai' : 'Rating ' + stats.rating.toLocaleString('id-ID', { minimumFractionDigits: 1 }) + '/5'}</span>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-5">
        <Tabs value={scope} onValueChange={changeScope}>
          <TabsList aria-label="Daftar tugas">
            <TabsTrigger value="active">Tugas Aktif</TabsTrigger>
            <TabsTrigger value="history">Riwayat</TabsTrigger>
          </TabsList>
        </Tabs>

        {loading && <p role="status" className="text-sm text-stone-600">Memuat daftar tugas…</p>}
        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p>{error} {orders.length > 0 && 'Data terakhir masih ditampilkan.'}</p>
            <button type="button" className="mt-2 font-bold underline" onClick={() => fetchOrders()}>Coba lagi</button>
          </div>
        )}
        {!loading && !error && orders.length === 0 && (
          <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-1">
            <p className="text-sm font-bold text-charcoal-900">
              {scope === 'active' ? 'Belum ada tugas aktif saat ini' : 'Belum ada riwayat pesanan'}
            </p>
            {scope === 'active' && <p className="text-xs text-stone-500">
              {isAvailable
                ? 'Halaman ini otomatis diperbarui setiap beberapa detik saat Admin menugaskan pesanan baru.'
                : 'Aktifkan status Siap Kerja agar Admin dapat menugaskan pesanan ke Anda.'}
            </p>}
          </div>
        )}
        {orders.length > 0 && (
          <div className="space-y-4">
            {orders.map((order) => (
              <MitraOrderCard
                key={order.id}
                order={order}
                onStart={handleStart}
                onCompleteMatch={handleCompleteMatch}
                onOpenAdjustment={setAdjustOrder}
                onConfirmCod={handleConfirmCod}
              />
            ))}
          </div>
        )}
      </main>

      <MitraAdjustmentDialog
        order={adjustOrder}
        isOpen={Boolean(adjustOrder)}
        onClose={() => setAdjustOrder(null)}
        onSuccess={() => {
          setAdjustOrder(null);
          fetchOrders();
          setAlertModal({
            title: 'Pengajuan Penyesuaian Terkirim',
            message: 'Admin akan segera memfinalisasi harga baru untuk pesanan ini.',
            variant: 'success',
          });
        }}
      />

      <ModernConfirmDialog
        isOpen={Boolean(confirmModal)}
        title={confirmModal?.title}
        message={confirmModal?.message}
        confirmLabel={confirmModal?.confirmLabel}
        cancelLabel="Batal"
        isLoading={confirmLoading}
        onConfirm={confirmModal?.onConfirm}
        onCancel={() => setConfirmModal(null)}
      />

      <ModernAlertDialog
        isOpen={Boolean(alertModal)}
        title={alertModal?.title}
        message={alertModal?.message}
        variant={alertModal?.variant || 'info'}
        onClose={() => setAlertModal(null)}
      />
    </div>
  );
}
