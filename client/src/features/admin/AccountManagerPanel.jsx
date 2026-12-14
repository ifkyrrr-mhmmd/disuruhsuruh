import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  Loader2,
  Power,
  UserPlus,
  Users,
} from 'lucide-react';
import api from '../../lib/api';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../components/ui/Dialog';
import ModernConfirmDialog from '../../components/ui/ModernConfirmDialog';
import ModernAlertDialog from '../../components/ui/ModernAlertDialog';

export default function AccountManagerPanel({ currentAdminId }) {
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  const [alertModal, setAlertModal] = useState(null);

  const [form, setForm] = useState({
    name: '',
    username: '',
    phone: '',
    role: 'MITRA',
    password: '',
  });

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/users', { portal: 'admin' });
      setUsers(res.data?.data?.users || []);
    } catch (err) {
      setAlertModal({
        title: 'Gagal Memuat Akun',
        message: err.message || 'Tidak dapat memuat daftar pengguna.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (event) => {
    event.preventDefault();
    setFormError(null);
    setBusy(true);
    try {
      await api.post('/admin/users', form, { portal: 'admin' });
      setShowCreate(false);
      setForm({ name: '', username: '', phone: '', role: 'MITRA', password: '' });
      await loadUsers();
      setAlertModal({
        title: 'Akun Berhasil Dibuat',
        message: `Akun ${form.role} "${form.name}" sudah aktif dan siap digunakan.`,
        variant: 'success',
      });
    } catch (err) {
      setFormError(err.message || 'Gagal membuat akun baru.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = (target) => {
    const nextActive = !target.is_active;
    setConfirmAction({
      title: nextActive ? 'Aktifkan Akun Kembali?' : 'Nonaktifkan Akun Ini?',
      message: nextActive
        ? `Akun ${target.name} (${target.username}) akan dapat login kembali.`
        : `Akun ${target.name} (${target.username}) akan dinonaktifkan dan seluruh sesi loginnya langsung dicabut.`,
      confirmLabel: nextActive ? 'Ya, Aktifkan' : 'Ya, Nonaktifkan',
      variant: nextActive ? 'brand' : 'danger',
      onConfirm: async () => {
        setBusy(true);
        try {
          await api.patch(
            `/admin/users/${target.id}/status`,
            { is_active: nextActive },
            { portal: 'admin' }
          );
          setConfirmAction(null);
          await loadUsers();
        } catch (err) {
          setConfirmAction(null);
          setAlertModal({
            title: 'Gagal Mengubah Status Akun',
            message: err.message || 'Coba ulangi kembali.',
            variant: 'error',
          });
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    if (!resetTarget) return;
    setFormError(null);
    setBusy(true);
    try {
      await api.patch(
        `/admin/users/${resetTarget.id}/reset-password`,
        { new_password: newPassword },
        { portal: 'admin' }
      );
      const targetName = resetTarget.name;
      setResetTarget(null);
      setNewPassword('');
      setAlertModal({
        title: 'Kata Sandi Direset',
        message: `Kata sandi ${targetName} berhasil diperbarui dan sesi lama sudah dicabut.`,
        variant: 'success',
      });
    } catch (err) {
      setFormError(err.message || 'Gagal mereset kata sandi.');
    } finally {
      setBusy(false);
    }
  };

  const visibleUsers = users.filter((u) => roleFilter === 'ALL' || u.role === roleFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-charcoal-900">Kelola Akun Mitra & Admin</h2>
            <p className="text-[11px] text-stone-500">
              Mitra baru yang dibuat langsung tersedia pada dropdown Penugasan Mitra.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {['ALL', 'MITRA', 'ADMIN'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                roleFilter === r
                  ? 'bg-charcoal-900 text-white border-charcoal-900'
                  : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
              }`}
            >
              {r === 'ALL' ? `Semua (${users.length})` : r}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowCreate(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm transition"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Tambah Akun</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-xs text-stone-500">
          Memuat daftar akun...
        </div>
      ) : visibleUsers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-xs text-stone-500">
          Belum ada akun untuk kategori ini. Klik &quot;Tambah Akun&quot; untuk membuat akun Mitra pertama.
        </div>
      ) : (
        <div className="lg:bg-white lg:rounded-2xl lg:border lg:border-stone-200 lg:shadow-sm lg:overflow-hidden">
          <div className="lg:overflow-x-auto">
            <table className="block lg:table w-full text-left border-collapse text-xs">
              <thead className="hidden lg:table-header-group">
                <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase tracking-wider font-bold text-[10px]">
                  <th className="py-3 px-4">Nama & Username</th>
                  <th className="py-3 px-4">Peran</th>
                  <th className="py-3 px-4">WhatsApp</th>
                  <th className="py-3 px-4">Status Akun</th>
                  <th className="py-3 px-4">Ketersediaan</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="block lg:table-row-group max-lg:space-y-3 max-lg:divide-y-0 divide-y divide-stone-100">
                {visibleUsers.map((u) => {
                  const isSelf = u.id === currentAdminId;
                  return (
                    <tr key={u.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 bg-white rounded-2xl border p-4 shadow-sm [overflow-wrap:anywhere] max-lg:[&>td]:p-0 lg:table-row lg:border-0 lg:shadow-none lg:hover:bg-stone-50/70">
                      <td className="py-3 px-4">
                        <span className="font-bold text-charcoal-900 block">{u.name}</span>
                        <span className="text-[11px] font-mono text-stone-400">@{u.username}</span>
                        {u.role === 'MITRA' && (
                          <span className="block text-xs font-semibold text-stone-600">
                            {u.rating == null ? 'Belum dinilai' : `Rata-rata ${Number(u.rating).toLocaleString('id-ID', { minimumFractionDigits: 1 })}/5`}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.role === 'ADMIN'
                              ? 'bg-charcoal-900 text-white'
                              : 'bg-brand-50 text-brand-700 border border-brand-200'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="col-span-2 py-3 px-4 font-mono text-stone-700">{u.phone}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {u.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {u.role === 'MITRA' ? (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              u.is_available
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-stone-100 text-stone-500'
                            }`}
                          >
                            {u.is_available ? 'Siap Kerja' : 'Libur'}
                          </span>
                        ) : (
                          <span className="hidden text-stone-400 lg:inline">-</span>
                        )}
                      </td>
                      <td className="col-span-2 py-3 px-4 text-right max-lg:mt-2 max-lg:border-t">
                        <div className="inline-flex items-center gap-1.5 max-lg:mt-3 max-lg:w-full max-lg:flex-wrap max-lg:[&>button]:min-h-11 max-lg:[&>button]:flex-1 max-lg:[&>button]:justify-center">
                          <button
                            type="button"
                            onClick={() => {
                              setFormError(null);
                              setNewPassword('');
                              setResetTarget(u);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-[11px]"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Reset Sandi</span>
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleStatus(u)}
                            title={isSelf ? 'Tidak dapat menonaktifkan akun sendiri' : undefined}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold text-[11px] disabled:opacity-40 disabled:cursor-not-allowed ${
                              u.is_active
                                ? 'bg-red-50 hover:bg-red-100 text-red-700'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            <span>{u.is_active ? 'Nonaktifkan' : 'Aktifkan'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={showCreate} onOpenChange={(open) => !open && setShowCreate(false)}>
        <DialogContent className="max-w-md space-y-4">
          <DialogHeader>
            <DialogTitle>Buat Akun Baru (Mitra / Admin)</DialogTitle>
            <DialogDescription>
              Username hanya huruf dan angka tanpa spasi. Kata sandi minimal 8 karakter.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateUser} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Peran Akun:</label>
              <select
                value={form.role}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5"
              >
                <option value="MITRA">MITRA (Kurir / Petugas Lapangan)</option>
                <option value="ADMIN">ADMIN (Operator Dasbor)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Nama Lengkap:</label>
              <input
                type="text"
                required
                minLength={2}
                placeholder="Contoh: Ale Kurir Samarinda"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Username:</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  pattern="[A-Za-z0-9]+"
                  placeholder="mitraale01"
                  value={form.username}
                  onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                  className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">No. WhatsApp:</label>
                <input
                  type="tel"
                  required
                  placeholder="081234567890"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Kata Sandi Awal (Min. 8 Karakter):</label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Minimal 8 karakter"
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5"
              />
            </div>
            {formError && (
              <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-xs font-bold text-stone-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Simpan Akun</span>
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(resetTarget)} onOpenChange={(open) => !open && setResetTarget(null)}>
        <DialogContent className="max-w-sm space-y-4">
          <DialogHeader>
            <DialogTitle>Reset Kata Sandi</DialogTitle>
            <DialogDescription>
              Atur kata sandi baru untuk {resetTarget?.name} (@{resetTarget?.username}). Sesi lama akan otomatis dicabut.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResetPassword} className="space-y-3">
            <input
              type="password"
              required
              minLength={8}
              placeholder="Kata sandi baru (min. 8 karakter)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full text-sm bg-white border border-stone-300 rounded-xl p-2.5"
            />
            {formError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">{formError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-xs font-bold text-stone-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-charcoal-900 text-white text-xs font-bold disabled:opacity-50"
              >
                {busy ? 'Menyimpan...' : 'Reset Sandi'}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ModernConfirmDialog
        isOpen={Boolean(confirmAction)}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmLabel={confirmAction?.confirmLabel}
        cancelLabel="Batal"
        variant={confirmAction?.variant || 'brand'}
        isLoading={busy}
        onConfirm={confirmAction?.onConfirm}
        onCancel={() => setConfirmAction(null)}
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
