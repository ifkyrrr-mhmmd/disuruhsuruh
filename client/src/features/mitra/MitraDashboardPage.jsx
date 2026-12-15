import LogoutDialog from '../../components/LogoutDialog';
import React, { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  LogOut,
  Star,
  Volume2,
  VolumeX,
  Search,
  ClipboardList,
  History,
  CheckCheck,
} from 'lucide-react';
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
  const [search, setSearch] = useState('');
  const [statsVersion, setStatsVersion] = useState(0);
  React.useEffect(() => {
    const controller = new AbortController();

    api
      .get('/mitra/profile-stats', { portal: 'mitra', signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setStats(data.data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setStats({ error: true });
      });
    return () => controller.abort();
  }, [statsVersion, scope, showProfile]);

  const requestId = useRef(0);
  const prevActiveCountRef = useRef(0);

  const { user, logout, updateMitraAvailability } = useAuth('mitra');
  const { play, isMuted, toggleMute } = useAudioAlert(false);
  const navigate = useNavigate();

  const fetchOrders = useCallback(
    async (targetScope = scope) => {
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
    },
    [logout, navigate, play, scope],
  );

  usePolling(fetchOrders, 7000, { enabled: true, immediate: true });

  const changeScope = (nextScope) => {
    setSearch('');
    setScope(nextScope);
    setOrders([]);
    setError(null);
    setLoading(true);
    fetchOrders(nextScope);
  };

  const handleToggleAvailability = async () => {
    const nextAvail = user?.is_available === false;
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
      setStatsVersion((v) => v + 1);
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
              { portal: 'mitra' },
            ),
          'Pesanan Dimulai',
        ),
    });
  };

  const handleCompleteMatch = (order, reimbursementAmount) => {
    const servicePrice = Number(order.final_price ?? order.initial_estimated_price);
    const total = servicePrice + reimbursementAmount;
    const helper = order.dynamic_payload?.needs_helper;
    setConfirmModal({
      title: helper ? 'Kirim ke admin?' : 'Terbitkan Tagihan Final?',
      message: helper ? "Admin akan memastikan biaya helper sebelum menerbitkan tagihan." : `Tagihan ${order.nano_id} sebesar ${formatRupiah(total)} (jasa ${formatRupiah(servicePrice)}${reimbursementAmount > 0 ? ` + belanja ${formatRupiah(reimbursementAmount)}` : ''}).`,
      confirmLabel: helper ? 'Kirim' : 'Ya, Terbitkan Tagihan',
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
              { portal: 'mitra' },
            ),
          helper ? 'Dikirim ke admin' : 'Tagihan Diterbitkan',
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
              { portal: 'mitra' },
            ),
          'Pesanan Selesai & Lunas',
        ),
    });
  };

  const isAvailable = user?.is_available !== false;

  const query = search.trim().toLowerCase();
  const matches = (order) =>
    [order.nano_id, order.customer_name, order.dropoff_address, order.pickup_address]
      .join(' ')
      .toLowerCase()
      .includes(query);
  const name = user?.name || 'Mitra';

  return (
    <div className="min-h-screen bg-[#f6f7f9] pb-16 text-charcoal-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2 md:px-8 md:py-4">
          <div className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <span className="brand-mark size-8" />
            <span>
              disuruh<span className="text-brand-600">suruh</span>
            </span>
            <span className="ml-2 hidden border-l pl-4 text-sm font-semibold text-stone-600 sm:block">
              Portal Mitra
            </span>
          </div>
          <div className="flex gap-1 text-stone-600">
            <button
              onClick={toggleMute}
              aria-label={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
              title={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
              className="grid size-11 place-items-center rounded-xl hover:bg-stone-100"
            >
              {isMuted ? <VolumeX size={19} /> : <Volume2 size={19} />}
            </button>
            <LogoutDialog
              portal="mitra"
              onConfirm={async () => {
                await logout();
                navigate('/mitra/login', { replace: true });
              }}
            >
              <button
                type="button"
                aria-label="Keluar dari portal mitra"
                title="Keluar"
                className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold hover:bg-red-50 hover:text-red-700"
              >
                <LogOut size={18} />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </LogoutDialog>
          </div>
        </div>
      </header>
      <main className="mx-auto grid max-w-6xl items-start gap-4 px-3 py-4 sm:px-6 md:px-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-8 lg:py-9">
        <aside className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 lg:block min-w-0 rounded-2xl border border-stone-200 bg-white px-4 lg:sticky lg:top-6 lg:px-5">
          <button
            className="flex w-full items-center gap-3 py-4 text-left lg:py-5"
            aria-expanded={showProfile}
            aria-label="Profil Mitra"
            onClick={() => setShowProfile(!showProfile)}
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-orange-100 font-bold text-orange-800">
              {name
                .split(' ')
                .slice(0, 2)
                .map((word) => word[0])
                .join('')
                .toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-sm">{name}</strong>
              <span className="text-xs text-stone-500">{showProfile ? 'Tutup profil' : 'Lihat profil'}</span>
            </span>
            <ChevronDown size={16} className={showProfile ? 'rotate-180' : ''} />
          </button>
          {showProfile && (
            <div className="col-span-2 pb-4 text-sm text-stone-600 [overflow-wrap:anywhere]">
              <strong>{name}</strong>
              <p>@{user?.username}</p>
              <p>{user?.phone}</p>
            </div>
          )}
          <button
            role="switch"
            aria-checked={isAvailable}
            aria-label="Siap kerja"
            disabled={togglingAvail}
            onClick={handleToggleAvailability}
            className="flex max-lg:col-start-2 max-lg:row-start-1 max-lg:flex-col-reverse max-lg:gap-1 max-lg:text-xs min-h-14 w-full items-center justify-center lg:justify-between lg:border-t border-stone-100 text-sm font-semibold disabled:opacity-60"
          >
            {isAvailable ? 'Siap kerja' : 'Libur'}
            <span
              className={
                'flex h-6 w-11 items-center rounded-full p-1 ' +
                (isAvailable ? 'justify-end bg-emerald-600' : 'bg-stone-400')
              }
            >
              <span className="size-4 rounded-full bg-white" />
            </span>
          </button>
          <div
            className="flex flex-wrap items-center justify-between gap-2 col-span-2 border-t border-stone-100 py-3 text-xs text-stone-600"
            role="status"
          >
            {!stats ? (
              'Memuat ringkasan…'
            ) : stats.error ? (
              'Ringkasan belum tersedia.'
            ) : (
              <>
                <span className="flex items-center gap-1.5">
                  <CheckCheck size={16} className="text-emerald-700" />
                  <strong>{stats.completed}</strong> tugas selesai
                </span>
                <span aria-label="Rating pelanggan" className="flex items-center gap-1 font-bold">
                  <Star size={15} fill="#ffb52d" stroke="#e99300" />
                  {stats.rating == null
                    ? 'Belum dinilai'
                    : stats.rating.toLocaleString('id-ID', { minimumFractionDigits: 1 }) + ' / 5'}
                </span>
              </>
            )}
          </div>
        </aside>
        <section className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight lg:text-[28px]">Tugas saya</h1>
            {(orders.length > 1 || search) && (
              <label className="flex min-h-11 w-full items-center gap-2 rounded-xl border bg-white px-3 text-stone-500 sm:w-72">
                <Search size={17} />
                <input
                  type="search"
                  aria-label="Cari tugas"
                  placeholder="Cari resi, nama, atau alamat"
                  className="min-w-0 flex-1 bg-transparent text-sm text-stone-900"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            )}
          </div>
          <Tabs value={scope} onValueChange={changeScope}>
            <TabsList
              aria-label="Daftar tugas"
              className="grid grid-cols-2 rounded-xl bg-slate-200/60 p-1 sm:w-80"
            >
              {['active', 'history'].map((key) => (
                <TabsTrigger
                  key={key}
                  value={key}
                  className="min-h-11 rounded-lg border-0 bg-transparent text-sm data-[state=active]:bg-white data-[state=active]:text-orange-800"
                >
                  {key === 'active' ? 'Tugas aktif' : 'Riwayat'}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {loading && (
            <p role="status" className="text-sm text-stone-600">
              Memuat daftar tugas…
            </p>
          )}
          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <p>
                {error} {orders.length > 0 && 'Data terakhir masih ditampilkan.'}
              </p>
              <button type="button" className="mt-2 font-bold underline" onClick={() => fetchOrders()}>
                Coba lagi
              </button>
            </div>
          )}
          {!loading && !error && !orders.some(matches) && (
            <div className="rounded-2xl border bg-white px-4 py-12 text-center lg:py-20">
              <span className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-orange-50 text-orange-700">
                {scope === 'active' ? <ClipboardList size={26} /> : <History size={26} />}
              </span>
              <h2 className="font-bold">
                {query
                  ? 'Tugas tidak ditemukan'
                  : scope === 'active'
                    ? 'Belum ada tugas aktif'
                    : 'Belum ada riwayat'}
              </h2>
              {query ? (
                <button
                  className="mt-2 min-h-11 text-sm font-semibold text-orange-700"
                  onClick={() => setSearch('')}
                >
                  Hapus pencarian
                </button>
              ) : (
                scope === 'active' && (
                  <p className="mt-2 text-sm text-stone-600">
                    {isAvailable
                      ? 'Tugas baru dari admin akan muncul di sini.'
                      : 'Aktifkan Siap kerja untuk menerima tugas baru.'}
                  </p>
                )
              )}
            </div>
          )}
          {orders.length > 0 && (
            <div className="grid gap-4">
              {orders.map((order) => (
                <MitraOrderCard
                  key={order.id}
                  hidden={!matches(order)}
                  order={order}
                  onStart={handleStart}
                  onCompleteMatch={handleCompleteMatch}
                  onOpenAdjustment={setAdjustOrder}
                  onConfirmCod={handleConfirmCod}
                />
              ))}
            </div>
          )}
        </section>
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
