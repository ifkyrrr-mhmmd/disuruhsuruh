import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { usePolling } from '../../hooks/usePolling';
import { useAudioAlert } from '../../hooks/useAudioAlert';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/Tabs';
import OrderTable from '../../components/admin/OrderTable';
import OrderDetailModal from '../../components/admin/OrderDetailModal';
import AssignMitraDialog from '../../components/admin/AssignMitraDialog';
import ModernConfirmDialog from '../../components/ui/ModernConfirmDialog';
import ModernAlertDialog from '../../components/ui/ModernAlertDialog';
import AdminHeader from './AdminHeader';
import AdminStatsGrid from './AdminStatsGrid';
import ManualOrderModal from './ManualOrderModal';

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
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(INITIAL_STATS);
  const [activeTab, setActiveTab] = useState('ALL');
  const [selectedDetailOrder, setSelectedDetailOrder] = useState(null);
  const [selectedAssignOrder, setSelectedAssignOrder] = useState(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null);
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
        (previousCountRef.current.finalize >= 0 && finalizeCount > previousCountRef.current.finalize)
      ) {
        play('alert');
      }
      previousCountRef.current = { orders: fetchedOrders.length, finalize: finalizeCount };

      setOrders(fetchedOrders);
      setStats(fetchedStats);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        await logout();
        navigate('/admin/login', { replace: true });
      }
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

  const tabItems = [
    { id: 'ALL', label: `Semua (${orders.length})` },
    { id: 'PENDING', label: `Pending (${stats.pending_review ?? 0})` },
    { id: 'FINALIZE', label: `Finalisasi Harga (${stats.awaiting_final_price ?? 0})` },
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
        <AdminStatsGrid stats={stats} />

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            {tabItems.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <OrderTable
          orders={filteredOrders}
          onViewDetail={setSelectedDetailOrder}
          onAssignMitra={setSelectedAssignOrder}
          onCompleteOrder={(order) => {
            const nextStatus = order.status === 'MITRA_ASSIGNED' ? 'IN_PROGRESS' : 'COMPLETED';
            setConfirmModal({
              title: 'Konfirmasi Perubahan Status',
              message: `Ubah status pesanan ${order.nano_id} menjadi ${nextStatus}?`,
              confirmLabel: 'Ya, Ubah Status',
              onConfirm: async () => {
                try {
                  await api.patch(`/admin/orders/${order.id}/status`, { status: nextStatus }, { portal: 'admin' });
                  setConfirmModal(null);
                  await fetchData();
                } catch (err) {
                  setConfirmModal(null);
                  setAlertModal({
                    title: 'Gagal Memperbarui Status',
                    message: err.message || 'Terjadi kendala saat memperbarui status.',
                    variant: 'error',
                  });
                }
              },
            });
          }}
        />
      </main>

      {selectedDetailOrder && (
        <OrderDetailModal
          order={selectedDetailOrder}
          onClose={() => setSelectedDetailOrder(null)}
        />
      )}

      {selectedAssignOrder && (
        <AssignMitraDialog
          order={selectedAssignOrder}
          onClose={() => setSelectedAssignOrder(null)}
          onSuccess={() => {
            setSelectedAssignOrder(null);
            fetchData();
          }}
        />
      )}

      <ManualOrderModal
        isOpen={showManualModal}
        onClose={() => setShowManualModal(false)}
        onSuccess={fetchData}
      />

      <ModernConfirmDialog
        isOpen={Boolean(confirmModal)}
        title={confirmModal?.title}
        message={confirmModal?.message}
        confirmLabel={confirmModal?.confirmLabel}
        cancelLabel="Batal"
        variant={confirmModal?.variant || 'brand'}
        onConfirm={confirmModal?.onConfirm}
        onCancel={() => setConfirmModal(null)}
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
