import React, { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bike, LogOut, Power, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import api from '../../lib/api';
import { formatRupiah } from '../../lib/utils';
import { useAuth } from '../../hooks/useAuth';
import { usePolling } from '../../hooks/usePolling';
import { useAudioAlert } from '../../hooks/useAudioAlert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/Tabs';
import ModernConfirmDialog from '../../components/ui/ModernConfirmDialog';
import ModernAlertDialog from '../../components/ui/ModernAlertDialog';
import MitraOrderCard from './MitraOrderCard';
import MitraAdjustmentDialog from './MitraAdjustmentDialog';

export default function MitraDashboardPage() {
  const [scope, setScope] = useState('active');
  const [taskData, setTaskData] = useState({});
  const { orders = [], state = 'loading' } = taskData[scope] || {};
  const [togglingAvail, setTogglingAvail] = useState(false);
  const [adjustOrder, setAdjustOrder] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [alertModal, setAlertModal] = useState(null);
  const prevActiveCountRef = useRef(0);

  const { user, logout, updateMitraAvailability } = useAuth('mitra');
  const { play, isMuted, toggleMute } = useAudioAlert(false);
  const navigate = useNavigate();

  const fetchOrders = useCallback(async () => {
    try {
      const res = await api.get(`/mitra/orders?scope=${scope}`, { portal: 'mitra' });
      const fetched = res.data?.data?.orders || [];
      if (scope === 'active') {
        if (prevActiveCountRef.current > 0 && fetched.length > prevActiveCountRef.current) {
          play('chime');
        }
        prevActiveCountRef.current = fetched.length;
      }
      setTaskData((previous) => ({ ...previous, [scope]: { orders: fetched, state: 'ready' } }));
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        await logout();
        navigate('/mitra/login', { replace: true });
        return;
      }
      setTaskData((previous) => ({ ...previous, [scope]: { ...previous[scope], state: 'error' } }));
    }
  }, [logout, navigate, play, scope]);

  usePolling(fetchOrders, 7000, { enabled: true, immediate: true });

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
    const total = (Number(order.initial_estimated_price) || 0) + reimbursementAmount;
    setConfirmModal({
      title: 'Terbitkan Tagihan Final?',
      message: `Total tagihan ke pelanggan adalah ${formatRupiah(total)} (Jasa ${formatRupiah(order.initial_estimated_price)}${reimbursementAmount > 0 ? ` + Talangan ${formatRupiah(reimbursementAmount)}` : ''}).`,
      confirmLabel: 'Ya, Terbitkan Tagihan',
      onConfirm: () =>
        runConfirmedAction(
          () =>
            api.post(
              `/mitra/orders/${order.id}/complete-match`,
              {
                expected_status: 'IN_PROGRESS',
                expected_price: Number(order.initial_estimated_price) || 0,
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
        <div className="mx-auto flex min-h-16 max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-brand-700 text-white flex items-center justify-center shrink-0">
              <Bike className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="font-extrabold text-sm text-charcoal-900 block break-words">
                {user?.name || 'Portal Mitra'}
              </span>
              <span className="text-[10px] font-bold text-stone-600 block">
                {isAvailable ? 'Status: Siap Kerja' : 'Status: Libur'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={togglingAvail}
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
              aria-label={isMuted ? "Aktifkan suara notifikasi" : "Bisukan suara notifikasi"}
              className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-brand-700" />}
            </button>

            <button
              type="button"
              onClick={fetchOrders}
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
        return;
              }}
              aria-label="Keluar dari portal mitra"
              className="p-2 rounded-xl text-stone-600 hover:text-red-600 hover:bg-red-50"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-5">
        <Tabs value={scope} onValueChange={setScope}>
          <TabsList>
            <TabsTrigger value="active">Tugas Aktif</TabsTrigger>
            <TabsTrigger value="history">Riwayat Selesai</TabsTrigger>
          </TabsList>
          <TabsContent value={scope} className="mt-4 space-y-4">
            {state === 'error' && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                <p>Daftar tugas belum bisa diperbarui.</p>
                <button type="button" onClick={fetchOrders} className="min-h-11 rounded-lg bg-white px-3 font-bold">Coba lagi</button>
              </div>
            )}
            {state === 'loading' && <p role="status" className="text-sm text-stone-700">Memuat tugas…</p>}
            {state === 'ready' && orders.length === 0 && (
              <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-1">
                <p className="text-sm font-bold text-charcoal-900">
                  {scope === 'active' ? 'Belum ada tugas aktif saat ini' : 'Belum ada riwayat pesanan'}
                </p>
                <p className="text-xs text-stone-600">
                  {isAvailable
                    ? 'Halaman ini otomatis diperbarui setiap beberapa detik saat Admin menugaskan pesanan baru.'
                    : 'Aktifkan status Siap Kerja di kanan atas agar Admin dapat menugaskan pesanan ke Anda.'}
                </p>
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
          </TabsContent>
        </Tabs>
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
