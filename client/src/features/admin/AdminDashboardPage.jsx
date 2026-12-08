import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, ClipboardList, Users } from 'lucide-react';
import api from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { usePolling } from '../../hooks/usePolling';
import { useAudioAlert } from '../../hooks/useAudioAlert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/Tabs';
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

const INITIAL_STATS = {
  total: 0,
  pending_review: 0,
  awaiting_final_price: 0,
  awaiting_payment: 0,
  active: 0,
  completed: 0,
  refund_requested: 0,
  revenue_idr: 0,
};

export default function AdminDashboardPage() {
  const [mainSection, setMainSection] = useState('ORDERS');
  const [orders, setOrders] = useState([]);
  const [dataState, setDataState] = useState("loading");
  const [stats, setStats] = useState(INITIAL_STATS);
  const [activeTab, setActiveTab] = useState('ALL');
  const [selectedDetailOrder, setSelectedDetailOrder] = useState(null);
  const [selectedAssignOrder, setSelectedAssignOrder] = useState(null);
  const [selectedFinalizeOrder, setSelectedFinalizeOrder] = useState(null);
  const [selectedCancelOrder, setSelectedCancelOrder] = useState(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [alertModal, setAlertModal] = useState(null);
  const previousCountRef = useRef({ orders: 0, finalize: 0 });

  const { user, logout } = useAuth('admin');
  const { play, isMuted, toggleMute } = useAudioAlert(false);
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    try {
      const [ordersRes, statsRes] = await Promise.all([
        api.get('/admin/orders', { portal: 'admin' }),
        api.get('/admin/stats', { portal: 'admin' }),
      ]);

      const fetchedOrders = ordersRes.data?.data?.orders || [];
      const fetchedStats = statsRes.data?.data || INITIAL_STATS;
      const finalizeCount = Number(fetchedStats.awaiting_final_price) || 0;

      if (
        (previousCountRef.current.orders > 0 && fetchedOrders.length > previousCountRef.current.orders) ||
        (previousCountRef.current.orders > 0 && finalizeCount > previousCountRef.current.finalize)
      ) {
        play('alert');
      }
      previousCountRef.current = { orders: fetchedOrders.length, finalize: finalizeCount };

      setOrders(fetchedOrders);
      setStats(fetchedStats);
      setDataState("ready");
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        await logout();
        navigate('/admin/login', { replace: true });
        return;
      }
      setDataState("error");
    }
  }, [logout, navigate, play]);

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

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (activeTab === 'ALL') return true;
      if (activeTab === 'PENDING') return order.status === 'PENDING_REVIEW';
      if (activeTab === 'FINALIZE') return order.status === 'AWAITING_FINAL_PRICE';
      if (activeTab === 'AWAITING_PAYMENT') return order.status === 'AWAITING_PAYMENT';
      if (activeTab === 'ACTIVE') {
        return ['CONFIRMED', 'PAYMENT_CONFIRMED', 'MITRA_ASSIGNED', 'IN_PROGRESS'].includes(order.status);
      }
      if (activeTab === 'COMPLETED') return order.status === 'COMPLETED';
      if (activeTab === 'REFUND') {
        return order.status === 'REFUND_REQUESTED' || order.status === 'REFUNDED';
      }
      return true;
    });
  }, [orders, activeTab]);

  const orderFilterTabs = [
    { id: 'ALL', label: `Semua (${orders.length})` },
    { id: 'PENDING', label: `Pending (${stats.pending_review ?? 0})` },
    { id: 'FINALIZE', label: `Butuh Finalisasi (${stats.awaiting_final_price ?? 0})` },
    { id: 'ACTIVE', label: `Aktif (${stats.active ?? 0})` },
    { id: 'AWAITING_PAYMENT', label: `Menunggu Bayar (${stats.awaiting_payment ?? 0})` },
    { id: 'COMPLETED', label: `Selesai (${stats.completed ?? 0})` },
    { id: 'REFUND', label: `Refund (${stats.refund_requested ?? 0})` },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-charcoal-900 pb-20 font-sans">
      <AdminHeader
        adminName={user?.name}
        isMuted={isMuted}
        onToggleMute={toggleMute}
        onOpenManualModal={() => setShowManualModal(true)}
        onRefresh={fetchData}
        onExportCsv={handleExportCsv}
        onLogout={handleLogout}
      />

      <main className="max-w-7xl mx-auto px-4 pt-6 space-y-6">
        <Tabs value={mainSection} onValueChange={setMainSection} className="space-y-5">
          <TabsList className="grid max-w-full grid-cols-3 gap-1 rounded-xl border border-stone-200 bg-white p-1.5 sm:flex sm:w-fit">
            <TabsTrigger value="ORDERS" className="inline-flex min-w-0 justify-center whitespace-normal px-1.5 text-center sm:gap-1.5 sm:px-3">
              <ClipboardList className="hidden size-4 shrink-0 sm:block" />
              <span>Pesanan</span>
            </TabsTrigger>
            <TabsTrigger value="ACCOUNTS" className="inline-flex min-w-0 justify-center whitespace-normal px-1.5 text-center sm:gap-1.5 sm:px-3">
              <Users className="hidden size-4 shrink-0 sm:block" />
              <span>Akun</span>
            </TabsTrigger>
            <TabsTrigger value="ANALYTICS" className="inline-flex min-w-0 justify-center whitespace-normal px-1.5 text-center sm:gap-1.5 sm:px-3">
              <BarChart3 className="hidden size-4 shrink-0 sm:block" />
              <span>Analitik</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ORDERS" className="space-y-5">
            {(dataState === 'ready' || orders.length > 0) && <AdminStatsGrid stats={stats} />}

            {dataState === 'error' && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                <p>Data pesanan tidak bisa diperbarui. Pesanan yang tampil mungkin belum terbaru.</p>
                <button type="button" onClick={fetchData} className="min-h-11 rounded-lg bg-white px-3 font-bold">Coba lagi</button>
              </div>
            )}
            <label className="flex max-w-full flex-wrap items-center gap-2 text-sm font-bold text-stone-800">
              Status pesanan
              <select value={activeTab} onChange={(event) => setActiveTab(event.target.value)} className="max-w-full rounded-lg border border-stone-300 bg-white p-2 text-base">
                {orderFilterTabs.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            {dataState === 'loading' && <p role="status" className="text-sm text-stone-700">Memuat pesanan…</p>}
            {(dataState === 'ready' || orders.length > 0) && <OrderTableV2
              orders={filteredOrders}
              onViewDetail={setSelectedDetailOrder}
              onAssignMitra={setSelectedAssignOrder}
              onFinalizePrice={setSelectedFinalizeOrder}
              onCancelOrder={setSelectedCancelOrder}
            />}
          </TabsContent>

          <TabsContent value="ACCOUNTS">
            <AccountManagerPanel currentAdminId={user?.id} />
          </TabsContent>

          <TabsContent value="ANALYTICS">
            <DsAnalyticsPanel />
          </TabsContent>
        </Tabs>
      </main>

      {selectedDetailOrder && (
        <OrderDetailModal
          order={selectedDetailOrder}
          onClose={() => setSelectedDetailOrder(null)}
        />
      )}

      <AssignMitraDialogV2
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
        onSuccess={fetchData}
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
