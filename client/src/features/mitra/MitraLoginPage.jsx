import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

export default function MitraLoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { isAuthenticated, login } = useAuth('mitra');
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/mitra/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login({ username, password });
      navigate('/mitra/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Username atau kata sandi mitra tidak valid.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f7f9] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-charcoal-900 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Beranda disuruhsuruh</span>
        </Link>

        <div className="mt-4 flex items-center justify-center gap-2 text-xl font-extrabold tracking-tight">
          <span className="brand-mark size-9" />
          <span>
            disuruh<span className="text-brand-600">suruh</span>
          </span>
        </div>
        <h1 className="mt-6 text-center text-2xl font-extrabold tracking-tight">Masuk sebagai mitra</h1>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm border border-stone-200 rounded-2xl border border-stone-200 sm:px-10">
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="mitra-username" className="block text-xs font-bold text-stone-700 mb-1.5">
                Username Mitra:
              </label>
              <input
                id="mitra-username"
                type="text"
                autoComplete="username"
                placeholder="Contoh: mitrabudi"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full text-sm py-3 px-4 bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
                autoFocus
                required
              />
            </div>

            <div>
              <label htmlFor="mitra-password" className="block text-xs font-bold text-stone-700 mb-1.5">
                Kata Sandi:
              </label>
              <input
                id="mitra-password"
                type="password"
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full text-sm py-3 px-4 bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
                required
              />
            </div>

            {error && (
              <div
                className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-700 font-medium"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center gap-2 py-3.5 px-4 rounded-xl shadow font-bold text-sm text-white bg-brand-600 hover:bg-brand-700 transition active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <span>Masuk</span>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
