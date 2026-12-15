import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export default function PortalLoginPage({ portal }) {
  const dashboard = '/' + portal + '/dashboard';
  const isAdmin = portal === 'admin';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { isAuthenticated, login } = useAuth(portal);
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate(dashboard, { replace: true });
    }
  }, [dashboard, isAuthenticated, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login({ username, password });
      navigate(dashboard, { replace: true });
    } catch (err) {
      setError(err.message || 'Username atau kata sandi tidak valid.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f7f9] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex items-center justify-center gap-2 text-xl font-extrabold tracking-tight">
          <span className="brand-mark size-9" />
          <span>
            disuruh<span className="text-brand-600">suruh</span>
          </span>
        </div>
        <h1 className="mt-6 text-center text-2xl font-extrabold tracking-tight">Masuk sebagai {portal}</h1>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm border border-stone-200 rounded-2xl sm:px-10">
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label htmlFor={portal + '-username'} className="block text-xs font-bold text-stone-700 mb-1.5">
                Username {isAdmin ? 'Admin' : 'Mitra'}:
              </label>
              <input
                id={portal + '-username'}
                type="text"
                autoComplete="username"
                placeholder={isAdmin ? 'Contoh: superadmin' : 'Contoh: mitrabudi'}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full text-base sm:text-sm py-3 px-4 bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
                autoFocus
                required
              />
            </div>

            <div>
              <label htmlFor={portal + '-password'} className="block text-xs font-bold text-stone-700 mb-1.5">
                Kata Sandi:
              </label>
              <input
                id={portal + '-password'}
                type="password"
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full text-base sm:text-sm py-3 px-4 bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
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
