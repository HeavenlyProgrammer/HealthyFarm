import type { ReactElement } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, roleHomePath, useAuth, type UserRole } from './lib/auth';
import { Account } from './pages/Account';
import { AdminDashboard } from './pages/AdminDashboard';
import { CowDetail } from './pages/CowDetail';
import { CowList } from './pages/CowList';
import { CowNew } from './pages/CowNew';
import { ForgotPassword } from './pages/ForgotPassword';
import { History } from './pages/History';
import { Login } from './pages/Login';
import { ReferralSend } from './pages/ReferralSend';
import { Register } from './pages/Register';
import { Result } from './pages/Result';
import { Scan } from './pages/Scan';
import { Vaccines } from './pages/Vaccines';
import { VetInbox } from './pages/VetInbox';
import { VetReview } from './pages/VetReview';

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-[#F4F7F6] flex items-center justify-center">
      <div className="text-[16px] font-semibold text-[#5B5F5F]">Memuat aplikasi...</div>
    </div>
  );
}

function PublicOnly({ children }: { children: ReactElement }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user) return <Navigate to={roleHomePath(user.role)} replace />;
  return children;
}

function RequireRole({
  roles,
  children,
}: {
  roles: UserRole[];
  children: ReactElement;
}) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/masuk" replace />;
  if (!roles.includes(user.role)) {
    return <Navigate to={roleHomePath(user.role)} replace />;
  }
  return children;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/masuk"
        element={
          <PublicOnly>
            <Login />
          </PublicOnly>
        }
      />
      <Route
        path="/daftar"
        element={
          <PublicOnly>
            <Register />
          </PublicOnly>
        }
      />
      <Route
        path="/lupa-kata-sandi"
        element={
          <PublicOnly>
            <ForgotPassword />
          </PublicOnly>
        }
      />

      {/* Farmer routes */}
      <Route
        path="/"
        element={
          <RequireRole roles={['peternak']}>
            <CowList />
          </RequireRole>
        }
      />
      <Route
        path="/sapi/baru"
        element={
          <RequireRole roles={['peternak']}>
            <CowNew />
          </RequireRole>
        }
      />
      <Route
        path="/sapi/:id"
        element={
          <RequireRole roles={['peternak']}>
            <CowDetail />
          </RequireRole>
        }
      />
      <Route
        path="/pindai"
        element={
          <RequireRole roles={['peternak']}>
            <Scan />
          </RequireRole>
        }
      />
      <Route
        path="/hasil/:id"
        element={
          <RequireRole roles={['peternak']}>
            <Result />
          </RequireRole>
        }
      />
      <Route
        path="/rujukan/:scanId"
        element={
          <RequireRole roles={['peternak']}>
            <ReferralSend />
          </RequireRole>
        }
      />
      <Route
        path="/riwayat"
        element={
          <RequireRole roles={['peternak']}>
            <History />
          </RequireRole>
        }
      />
      <Route
        path="/vaksin"
        element={
          <RequireRole roles={['peternak']}>
            <Vaccines />
          </RequireRole>
        }
      />
      <Route
        path="/akun"
        element={
          <RequireRole roles={['peternak']}>
            <Account />
          </RequireRole>
        }
      />

      {/* Vet routes */}
      <Route
        path="/dokter"
        element={
          <RequireRole roles={['dokter_hewan']}>
            <VetInbox />
          </RequireRole>
        }
      />
      <Route
        path="/dokter/:id"
        element={
          <RequireRole roles={['dokter_hewan']}>
            <VetReview />
          </RequireRole>
        }
      />

      {/* Admin route */}
      <Route
        path="/admin"
        element={
          <RequireRole roles={['admin']}>
            <AdminDashboard />
          </RequireRole>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
