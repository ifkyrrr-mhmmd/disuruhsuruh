import React, { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { usePolling } from '../../hooks/usePolling';
import { useAudioAlert } from '../../hooks/useAudioAlert';
import { Tabs, TabsContent } from '../../components/ui/Tabs';
import { Choice, SearchBox, services } from './Controls';
import { Download, Plus } from 'lucide-react';
import './admin.css';
import OrderDetailModal from '../../components/admin/OrderDetailModal';
import ModernAlertDialog from '../../components/ui/ModernAlertDialog';
import AdminHeader from './AdminHeader';
import AdminStatsGrid from './AdminStatsGrid';
import OrderTableV2 from './OrderTableV2';
import AssignMitraDialogV2 from './AssignMitraDialogV2';
import FinalizePriceDialog from './FinalizePriceDialog';
import CancelOrderDialog from './CancelOrderDialog';
import ManualOrderModal from './ManualOrderModal';
import AccountManagerPanel from './AccountManagerPanel';
import ReviewsPage from './ReviewsPage';
const DsAnalyticsPanel = React.lazy(() => import('./DsAnalyticsPanel'));

const PAGE_SIZE = 12;

export default function AdminDashboardPage() {
  const [mainSection, setMainSection] = useState('ORDERS');
  const [orders, setOrders] = useState(null);
  const [stats, setStats] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [service, setService] = useState('');
  const requestId = useRef(0);
  const [activeTab, setActiveTab] = useState('ALL');
  const [selectedDetailOrder, setSelectedDetailOrder] = useState(null);
  const [selectedAssignOrder, setSelectedAssignOrder] = useState(null);
  const [selectedFinalizeOrder, setSelectedFinalizeOrder] = useState(null);
  const [selectedCancelOrder, setSelectedCancelOrder] = useState(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [alertModal, setAlertModal] = useState(null);
  const previousCountRef = useRef(null);

  const { user, logout } = useAuth('admin');
  const { play, isMuted, toggleMute } = useAudioAlert(false);
  const navigate = useNavigate();

  const fetchData = useCallback(
    async (tab = activeTab, pageIndex = page) => {
      const request = ++requestId.current;
      // Ambil satu pesanan ekstra untuk mengecek apakah masih ada halaman berikutnya.
      const params = new URLSearchParams({ limit: PAGE_SIZE + 1, offset: pageIndex * PAGE_SIZE });
      if (search.trim()) params.set('q', search.trim());
      if (service) params.set('service', service);
      if (tab !== 'ALL') params.set('status', tab);
      const [orderResult, statsResult] = await Promise.allSettled([
        api.get(`/admin/orders?${params}`, { portal: 'admin' }),
        api.get('/admin/stats', { portal: 'admin' }),
      ]);
      if (request !== requestId.current) return;
      if ([orderResult, statsResult].some((res) => [401, 403].includes(res.reason?.status))) {
        await logout();
        navigate('/admin/login', { replace: true });
        return;
      }

      const fetchedOrders = orderResult.value?.data?.data?.orders;
      const fetchedStats = statsResult.value?.data?.data;
      const failed = [];
      if (Array.isArray(fetchedOrders)) setOrders(fetchedOrders);
      else {
        setOrders((previous) => (previous?.length ? previous : null));
        failed.push('daftar pesanan');
      }

      if (fetchedStats?.total != null) {
        const prev = previousCountRef.current;
        if (
          prev &&
          (fetchedStats.total > prev.total || fetchedStats.awaiting_final_price > prev.awaiting_final_price)
        ) {
          play('alert');
        }
        previousCountRef.current = fetchedStats;
        setStats(fetchedStats);
      } else {
        failed.push('ringkasan pesanan');
      }
      setLoadError(
        failed.length
          ? `Gagal memuat ${failed.join(' dan ')}. Periksa koneksi Anda. Data sebelumnya mungkin masih tampil.`
          : '',
      );
    },
    [activeTab, page, service, search, logout, navigate, play],
  );

  const changePage = (tab, pageIndex = 0) => {
    setActiveTab(tab);
    setPage(pageIndex);
  };

  usePolling(fetchData, 7000, { immediate: false });
  const latest = useRef(fetchData);
  React.useEffect(() => {
    latest.current = fetchData;
  }, [fetchData]);
  React.useEffect(() => {
    requestId.current++;
    setOrders(null);
    setLoadError('');
    const timer = setTimeout(() => latest.current(), 200);
    return () => clearTimeout(timer);
  }, [activeTab, page, search, service]);
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [mainSection, page]);

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/admin/export', { portal: 'admin', responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `disuruhsuruh-rekap-${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setAlertModal({
        title: 'Gagal Unduh Rekap CSV',
        message: err.message || 'Terjadi gangguan saat mengunduh data.',
        variant: 'error',
      });
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const orderFilterTabs = [
    { id: 'ALL', label: 'Semua', count: stats?.total },
    { id: 'PENDING_REVIEW', label: 'Perlu Ditinjau', count: stats?.pending_review },
    { id: 'AWAITING_FINAL_PRICE', label: 'Butuh Finalisasi', count: stats?.awaiting_final_price },
    { id: 'ACTIVE', label: 'Aktif', count: stats?.active },
    { id: 'AWAITING_PAYMENT', label: 'Menunggu Bayar', count: stats?.awaiting_payment },
    { id: 'COMPLETED', label: 'Selesai', count: stats?.completed },
    { id: 'REFUND', label: 'Refund', count: stats?.refund },
  ];
  const filterLabel = ({ label, count }) => (count == null ? label : `${label} (${count})`);

  return (
    <div className="ds-admin">
      <Tabs
        value={mainSection}
        onValueChange={setMainSection}
        orientation="vertical"
        className="min-h-screen md:pl-60"
      >
        <AdminHeader
          adminName={user?.name}
          isMuted={isMuted}
          onToggleMute={toggleMute}
          onLogout={handleLogout}
        />
        <main className="mx-auto max-w-[1600px] px-3 py-5 sm:p-6 xl:p-8">
          <TabsContent value="ORDERS" className="space-y-5">
            <div className="ds-title">
              <h1>Operasional Pesanan</h1>
              <button className="ds-btn primary" onClick={() => setShowManualModal(true)}>
                <Plus size={16} /> Pesanan manual
              </button>
            </div>
            {loadError && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <p>{loadError}</p>
                <button type="button" onClick={() => fetchData()} className="mt-2 font-bold underline">
                  Coba lagi
                </button>
              </div>
            )}
            {stats && <AdminStatsGrid stats={stats} active={activeTab} select={changePage} />}
            <div className="ds-tools">
              <SearchBox
                label="Cari resi atau pelanggan"
                value={search}
                change={(v) => {
                  setSearch(v);
                  setPage(0);
                }}
              />
              <Choice
                label="Jenis layanan"
                value={service}
                options={{ all: 'Semua layanan', ...services }}
                onChange={(v) => {
                  setService(v);
                  setPage(0);
                }}
              />
              <button className="ds-btn" onClick={handleExportCsv}>
                <Download size={15} /> CSV semua pesanan
              </button>
            </div>
            <div className="xl:hidden">
              <Choice
                label="Status pesanan"
                value={activeTab}
                options={Object.fromEntries(orderFilterTabs.map((t) => [t.id, filterLabel(t)]))}
                onChange={changePage}
              />
            </div>
            <div className="ds-pills max-xl:!hidden">
              {orderFilterTabs.map((t) => (
                <button key={t.id} aria-pressed={activeTab === t.id} onClick={() => changePage(t.id)}>
                  {filterLabel(t)}
                </button>
              ))}
            </div>
            {!orders && !loadError && (
              <p role="status" className="text-sm text-stone-600">
                Memuat pesanan.
              </p>
            )}
            {orders && (
              <OrderTableV2
                orders={orders.slice(0, PAGE_SIZE)}
                onViewDetail={setSelectedDetailOrder}
                onAssignMitra={setSelectedAssignOrder}
                onFinalizePrice={setSelectedFinalizeOrder}
                onCancelOrder={setSelectedCancelOrder}
              />
            )}
            {(page > 0 || orders?.length > PAGE_SIZE) && (
              <nav
                aria-label="Halaman pesanan"
                className="flex items-center justify-between gap-2 text-xs font-bold"
              >
                <button
                  type="button"
                  className="rounded-xl bg-white border p-2.5 disabled:opacity-50"
                  disabled={page === 0}
                  onClick={() => changePage(activeTab, page - 1)}
                >
                  Sebelumnya
                </button>
                <span>Halaman {page + 1}</span>
                <button
                  type="button"
                  className="rounded-xl bg-white border p-2.5 disabled:opacity-50"
                  disabled={!orders || orders.length <= PAGE_SIZE}
                  onClick={() => changePage(activeTab, page + 1)}
                >
                  Selanjutnya
                </button>
              </nav>
            )}
          </TabsContent>

          <TabsContent value="ACCOUNTS">
            <AccountManagerPanel currentAdminId={user?.id} />
          </TabsContent>

          <TabsContent value="ANALYTICS" className="ds-analytics-tab">
            <React.Suspense fallback={<p>Memuat grafik…</p>}>
              <DsAnalyticsPanel onReviews={() => setMainSection('REVIEWS')} />
            </React.Suspense>
          </TabsContent>
          <TabsContent value="REVIEWS">
            <ReviewsPage onDetail={setSelectedDetailOrder} />
          </TabsContent>
        </main>
      </Tabs>

      {selectedDetailOrder && (
        <OrderDetailModal
          order={orders?.find((order) => order.id === selectedDetailOrder.id) ?? selectedDetailOrder}
          onClose={() => setSelectedDetailOrder(null)}
        />
      )}

      <AssignMitraDialogV2
        key={selectedAssignOrder?.id}
        order={selectedAssignOrder}
        onClose={() => setSelectedAssignOrder(null)}
        onGoToAccounts={() => setMainSection('ACCOUNTS')}
        onSuccess={() => {
          setSelectedAssignOrder(null);
          fetchData();
        }}
      />

      <FinalizePriceDialog
        order={selectedFinalizeOrder}
        onClose={() => setSelectedFinalizeOrder(null)}
        onSuccess={() => {
          setSelectedFinalizeOrder(null);
          fetchData();
          setAlertModal({
            title: 'Harga Final Disetujui',
            message: 'Tagihan final sudah diterbitkan ke halaman pelacakan pelanggan.',
            variant: 'success',
          });
        }}
      />

      <CancelOrderDialog
        order={selectedCancelOrder}
        onClose={() => setSelectedCancelOrder(null)}
        onSuccess={() => {
          setSelectedCancelOrder(null);
          fetchData();
        }}
      />

      <ManualOrderModal
        isOpen={showManualModal}
        onClose={() => setShowManualModal(false)}
        onSuccess={() => fetchData()}
      />

      <ModernAlertDialog
        isOpen={Boolean(alertModal)}
        title={alertModal?.title}
        message={alertModal?.message}
        variant={alertModal?.variant || 'error'}
        onClose={() => setAlertModal(null)}
      />
    </div>
  );
}
