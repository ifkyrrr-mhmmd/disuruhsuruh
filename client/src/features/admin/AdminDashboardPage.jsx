import React, { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { usePolling } from '../../hooks/usePolling';
import { useAudioAlert } from '../../hooks/useAudioAlert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/Tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/Select';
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
import DsAnalyticsPanel from './DsAnalyticsPanel';

const PAGE_SIZE = 50;

export default function AdminDashboardPage() {
  const [mainSection, setMainSection] = useState('ORDERS');
  const [orders, setOrders] = useState(null);
  const [stats, setStats] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [page, setPage] = useState(0);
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

  const fetchData = useCallback(async (tab = activeTab, pageIndex = page) => {
    const request = ++requestId.current;
    // Ambil satu pesanan ekstra untuk mengecek apakah masih ada halaman berikutnya.
    const params = new URLSearchParams({ limit: PAGE_SIZE + 1, offset: pageIndex * PAGE_SIZE });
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
      setOrders((previous) => previous?.length ? previous : null);
      failed.push('daftar pesanan');
    }

    if (fetchedStats?.total != null) {
      const prev = previousCountRef.current;
      if (prev && (fetchedStats.total > prev.total || fetchedStats.awaiting_final_price > prev.awaiting_final_price)) {
        play('alert');
      }
      previousCountRef.current = fetchedStats;
      setStats(fetchedStats);
    } else {
      failed.push('ringkasan pesanan');
    }
    setLoadError(failed.length ? `Gagal memuat ${failed.join(' dan ')}. Periksa koneksi Anda. Data sebelumnya mungkin masih tampil.` : '');
  }, [activeTab, page, logout, navigate, play]);

  const changePage = (tab, pageIndex = 0) => {
    setActiveTab(tab);
    setPage(pageIndex);
    setOrders(null);
    setLoadError('');
    fetchData(tab, pageIndex);
  };

  usePolling(fetchData, 7000, { enabled: true, immediate: true });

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
  const filterLabel = ({ label, count }) => count == null ? label : `${label} (${count})`;

  return (
    <div className="bg-white bg-[radial-gradient(ellipse_at_50%_44%,rgba(255,226,201,0.32)_0%,transparent_58%)] text-stone-900 font-sans">
      <Tabs value={mainSection} onValueChange={setMainSection} orientation="vertical" className="min-h-screen md:pl-56">
        <AdminHeader
          adminName={user?.name}
          isMuted={isMuted}
          onToggleMute={toggleMute}
          onOpenManualModal={() => setShowManualModal(true)}
          onRefresh={() => fetchData()}
          onExportCsv={handleExportCsv}
          onLogout={handleLogout}
        />

        <main className="max-w-7xl mx-auto px-4 pt-6 pb-20">
          <TabsContent value="ORDERS" className="space-y-4">
            <div className="flex items-center justify-between gap-2 sm:hidden">
              <h1 className="text-xl font-extrabold tracking-tight">Pesanan</h1>
              <button type="button" onClick={() => setShowManualModal(true)}
                className="min-h-11 rounded-xl bg-brand-700 px-3 text-xs font-bold text-white">
                + Pesanan manual
              </button>
            </div>
            {loadError && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <p>{loadError}</p>
                <button type="button" onClick={() => fetchData()} className="mt-2 font-bold underline">Coba lagi</button>
              </div>
            )}
            {stats && <AdminStatsGrid stats={stats} />}

            <div className="lg:hidden">
              <Select value={activeTab} onValueChange={(tab) => changePage(tab)}>
                <SelectTrigger aria-label="Filter status pesanan"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {orderFilterTabs.map((tab) => (
                    <SelectItem key={tab.id} value={tab.id}>{filterLabel(tab)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Tabs className="hidden lg:block" value={activeTab} onValueChange={(tab) => changePage(tab)}>
              <TabsList className="flex-wrap" aria-label="Filter status pesanan">
                {orderFilterTabs.map((tab) => (
                  <TabsTrigger key={tab.id} value={tab.id}>{filterLabel(tab)}</TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            {!orders && !loadError && <p role="status" className="text-sm text-stone-600">Memuat pesanan.</p>}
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
              <nav aria-label="Halaman pesanan" className="flex items-center justify-between gap-2 text-xs font-bold">
                <button type="button" className="rounded-xl bg-white border p-2.5 disabled:opacity-50"
                  disabled={page === 0} onClick={() => changePage(activeTab, page - 1)}>Sebelumnya</button>
                <span>Halaman {page + 1}</span>
                <button type="button" className="rounded-xl bg-white border p-2.5 disabled:opacity-50"
                  disabled={!orders || orders.length <= PAGE_SIZE} onClick={() => changePage(activeTab, page + 1)}>Selanjutnya</button>
              </nav>
            )}
          </TabsContent>

          <TabsContent value="ACCOUNTS">
            <AccountManagerPanel currentAdminId={user?.id} />
          </TabsContent>

          <TabsContent value="ANALYTICS">
            <DsAnalyticsPanel />
          </TabsContent>
        </main>
      </Tabs>

      {selectedDetailOrder && (
        <OrderDetailModal
          order={orders?.find((order) => order.id === selectedDetailOrder.id) ?? selectedDetailOrder}
          onClose={() => setSelectedDetailOrder(null)}
        />
      )}

      <AssignMitraDialogV2 key={selectedAssignOrder?.id}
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
