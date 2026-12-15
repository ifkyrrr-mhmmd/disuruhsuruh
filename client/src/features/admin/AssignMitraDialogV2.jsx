import React, { useEffect, useState } from 'react';
import { AlertCircle, Bike, Loader2, MessageCircle, UserCheck } from 'lucide-react';
import { calculateHouseCleaningSop } from '../../../../server/src/utils/cleaningTariff';
import api from '../../lib/api';
import { createWaLink, formatRupiah } from '../../lib/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/Dialog';
import ModernConfirmDialog from '../../components/ui/ModernConfirmDialog';

export default function AssignMitraDialogV2({ order, onClose, onSuccess, onGoToAccounts }) {
  const [mitras, setMitras] = useState([]);
  const [loadingMitras, setLoadingMitras] = useState(true);
  const [selectedMitraId, setSelectedMitraId] = useState(order?.mitra_id || '');
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!order) return;
    let cancelled = false;

    const fetchMitras = async () => {
      try {
        setLoadingMitras(true);
        const res = await api.get('/admin/users?role=MITRA&active=true', { portal: 'admin' });
        if (!cancelled) {
          const list = (res.data?.data?.users || []).map(m => {
            const busy = m.busy_orders?.some(id => id !== order.id);
            return { ...m, busy, is_available: m.is_available && !busy };
          }).sort((a,b) => Number(b.is_available) - Number(a.is_available));
          setMitras(list);
          if (!selectedMitraId) {
            const firstReady = list.find((m) => m.is_available);
            if (firstReady) setSelectedMitraId(firstReady.id);
          }
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Gagal memuat daftar mitra.');
      } finally {
        if (!cancelled) setLoadingMitras(false);
      }
    };

    fetchMitras();
    return () => {
      cancelled = true;
    };
  }, [order]);

  const initial = order?.dynamic_payload || {};
  const [workers, setWorkers] = useState(Number(initial.worker_count ?? 2));
  const [hours, setHours] = useState(Number(initial.duration_hours ?? 2));
  const [members, setMembers] = useState(order?.member_ids || []);
  if (!order) return null;
  const house = ['cleaning_rumah', 'bersih_rumah'].includes(order.service_type);
  const helper = initial.vehicle_type === 'mobil' && initial.needs_helper;
  const extra = house ? workers - 1 : (order.service_type === 'cleaning_tandon' || helper) ? 1 : 0;
  const memberIds = Array.from({ length: extra }, (_, i) => members[i] || '');
  const eligible = mitras.filter(m => m.is_available && m.id !== selectedMitraId);
  const complete = memberIds.every(id => eligible.some(m => m.id === id));
  const changed =
    house && (workers !== Number(initial.worker_count ?? 2) || hours !== Number(initial.duration_hours ?? 2));
  const amount = changed
    ? calculateHouseCleaningSop({
        distance_km: order.distance_km,
        dirt_level: initial.dirt_level,
        worker_count: workers,
        duration_hours: hours,
      }).recommended_price
    : Number(order.final_price);

  const selectedMitra = mitras.find((m) => m.id === selectedMitraId);
  const readyCount = mitras.filter((m) => m.is_available).length;

  const waPing = createWaLink(
    order.customer_phone,
    `Halo ${order.customer_name}, kami dari Admin disuruhsuruh Samarinda untuk konfirmasi pesanan [${order.nano_id}].`,
  );

  const executeAssign = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await api.patch(
        `/admin/orders/${order.id}/assign`,
        {
          mitra_id: selectedMitraId,
          member_ids: memberIds,
          ...(changed && { cleaning_plan: { worker_count: workers, duration_hours: hours } }),
          expected_status: order.status,
        },
        { portal: 'admin' },
      );
      setConfirmOpen(false);
      onSuccess();
    } catch (err) {
      setConfirmOpen(false);
      setError(err.message || 'Gagal menugaskan mitra.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Dialog open={Boolean(order)} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-sm:p-4 max-sm:max-h-[92dvh] [overflow-wrap:anywhere] max-sm:[&_input]:text-base max-sm:[&_textarea]:text-base max-w-lg space-y-4">
          <DialogHeader className="pr-9">
            <DialogTitle>Tugaskan mitra</DialogTitle>
            <DialogDescription>
              Resi {order.nano_id} · {order.service_type.replace(/_/g, ' ')} · Estimasi{' '}
              {formatRupiah(order.initial_estimated_price)}
            </DialogDescription>
          </DialogHeader>
          {house && (
            <fieldset
              disabled={order.payment_status !== 'UNPAID'}
              className="grid grid-cols-2 gap-3 text-xs font-semibold"
            >
              <legend className="mb-2 capitalize">{initial.dirt_level || 'General cleaning'}</legend>
              <label>
                Jumlah petugas
                <select
                  className="mt-1 w-full rounded-xl border bg-white p-3"
                  value={workers}
                  onChange={(e) => setWorkers(Number(e.target.value))}
                >
                  {[1, 2, 3].map((n) => (
                    <option key={n} value={n}>
                      {n} orang
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Durasi per petugas
                <select
                  className="mt-1 w-full rounded-xl border bg-white p-3"
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value))}
                >
                  {Array.from({ length: 23 }, (_, i) => 1 + i / 2).map((n) => (
                    <option key={n} value={n}>
                      {n.toLocaleString('id-ID')} jam
                    </option>
                  ))}
                </select>
              </label>
              <p className="col-span-2">
                {changed ? 'Harga baru' : 'Harga tercatat'} · {formatRupiah(amount)}
              </p>
            </fieldset>
          )}

          {helper && <p className="text-sm">Helper Rp60.000/orang/jam. Konfirmasi durasi saat finalisasi.</p>}
          {!loadingMitras && extra > 0 && readyCount < extra + 1 && (
            <p role="status" className="text-sm text-amber-800">
              Perlu {extra + 1} mitra. Saat ini {readyCount} tersedia.
            </p>
          )}
          {memberIds.map((id, i) => (
            <label key={i} className="block text-sm font-semibold">
              {helper ? 'Helper' : 'Anggota tim ' + (i + 1)}
              <select className="mt-1 w-full min-h-11 rounded-xl border bg-white px-3" value={eligible.some(m => m.id === id) ? id : ''}
                onChange={e => setMembers(memberIds.map((v,j) => i === j ? e.target.value : v))}>
                <option value="">Pilih anggota</option>
                {eligible.filter(m => m.id === id || !memberIds.includes(m.id)).map(m =>
                  <option key={m.id} value={m.id}>{m.name} (@{m.username})</option>)}
              </select>
            </label>
          ))}
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 text-xs">
            <div className="text-emerald-950">
              <span className="font-bold block">
                {order.customer_name} ({order.customer_phone})
              </span>
              <span className="text-emerald-800 line-clamp-1">{order.dropoff_address}</span>
            </div>
            <a
              href={waPing}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-3 py-2 rounded-lg"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Chat WA</span>
            </a>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-700">
                {house || extra > 0 ? 'Penanggung jawab' : 'Pilih mitra'} ·{' '}
                {readyCount} tersedia
              </span>
            </div>

            {loadingMitras ? (
              <div className="p-6 text-center text-xs text-stone-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Memuat daftar mitra...</span>
              </div>
            ) : mitras.length === 0 ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-2">
                <p className="font-bold">Belum ada akun Mitra terdaftar.</p>
                <p>Buat akun Mitra terlebih dahulu di Tab Kelola Akun agar langsung muncul di sini.</p>
                {onGoToAccounts && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToAccounts();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
                  >
                    Buka Tab Kelola Akun
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {mitras.map((mitra) => {
                  const isReady = Boolean(mitra.is_available);
                  const isSelected = selectedMitraId === mitra.id;
                  return (
                    <button
                      key={mitra.id}
                      type="button"
                      disabled={!isReady}
                      onClick={() => {
                        setSelectedMitraId(mitra.id);
                        setMembers(prev => prev.map(id => id === mitra.id ? '' : id));
                      }}
                      className={`w-full text-left p-3 rounded-xl border-2 flex items-center justify-between gap-3 transition ${
                        !isReady
                          ? 'opacity-50 cursor-not-allowed bg-stone-50 border-stone-200'
                          : isSelected
                            ? 'border-brand-600 bg-brand-50/70 shadow-sm'
                            : 'border-stone-200 bg-white hover:bg-stone-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${isSelected ? 'bg-brand-600 text-white' : 'bg-stone-100 text-stone-600'}`}
                        >
                          <Bike className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="font-bold text-xs text-charcoal-900 block truncate">
                            {mitra.name}
                          </span>
                          <span className="text-[11px] text-stone-500 font-mono">
                            @{mitra.username} · {mitra.phone}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          isReady ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                        }`}
                      >
                        {isReady ? 'Siap Kerja' : mitra.busy ? 'Sedang bertugas' : 'Libur'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2 [&>button]:min-h-11 max-sm:[&>button]:flex-auto max-sm:[&>button]:justify-center">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-700"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!complete || !selectedMitraId || !selectedMitra?.is_available || submitting}
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow disabled:opacity-50"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Tugaskan Mitra</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <ModernConfirmDialog
        isOpen={confirmOpen}
        title="Konfirmasi Penugasan Mitra"
        message={`Tugaskan ${[selectedMitra?.name, ...memberIds.map(id => eligible.find(m => m.id === id)?.name)].filter(Boolean).join(', ')} untuk menangani pesanan ${order.nano_id}${house ? ' · ' + workers + ' petugas × ' + hours + ' jam · ' + formatRupiah(amount) : ''}?`}
        confirmLabel="Ya, Tugaskan"
        cancelLabel="Batal"
        isLoading={submitting}
        onConfirm={executeAssign}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
