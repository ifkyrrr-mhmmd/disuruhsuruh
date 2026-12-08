import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, ProtectedRoute } from './context/AuthContext';
import LandingPage from './pages/LandingPage';

const OrderPage = lazy(() => import('./features/order/OrderPage'));
const TrackingPage = lazy(() => import('./features/tracking/TrackingPage'));
const AdminLoginPage = lazy(() => import('./features/admin/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('./features/admin/AdminDashboardPage'));
const MitraLoginPage = lazy(() => import('./features/mitra/MitraLoginPage'));
const MitraDashboardPage = lazy(() => import('./features/mitra/MitraDashboardPage'));

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const anchor = hash === '#lacak' ? document.getElementById('lacak') : null;
    if (anchor) {
      anchor.scrollIntoView({ block: 'start' });
      return;
    }
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname, hash]);

  return null;
}

function PageLoader() {
  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center p-4">
      <div className="w-9 h-9 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
      <span className="text-xs font-semibold text-stone-600 mt-3">Memuat halaman...</span>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <ScrollToTop />
        <div className="min-h-screen bg-[#FAF7F2] text-charcoal-900 flex flex-col font-sans">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/order" element={<OrderPage />} />
              <Route path="/track/:nanoId" element={<TrackingPage />} />
              <Route path="/mitra" element={<MitraLoginPage />} />
              <Route path="/mitra/login" element={<MitraLoginPage />} />
              <Route
                path="/mitra/dashboard"
                element={
                  <ProtectedRoute portal="mitra">
                    <MitraDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/admin" element={<AdminLoginPage />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute portal="admin">
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </div>
      </Router>
    </AuthProvider>
  );
}
