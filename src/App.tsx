import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { DaftarMitraPage } from './pages/DaftarMitraPage';
import { RegisterWargaPage } from './pages/RegisterWargaPage';
import { LoginWargaPage } from './pages/LoginWargaPage';
import { LoginSuperAdminPage } from './pages/LoginSuperAdminPage';
import { LoginAdminDesaPage } from './pages/LoginAdminDesaPage';
import { LoginPetugasPage } from './pages/LoginPetugasPage';
import { PortalLoginPage } from './pages/PortalLoginPage';
import { SuperAdminPortal } from './pages/superadmin/SuperAdminPortal';
import { AdminDesaPortal } from './pages/admin/AdminDesaPortal';
import { PetugasApp } from './pages/petugas/PetugasApp';
import { WargaApp } from './pages/warga/WargaApp';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Rute Publik & Pintu Masuk Terpisah Per Peran */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/daftar-mitra" element={<DaftarMitraPage />} />
            <Route path="/register" element={<RegisterWargaPage />} />
            <Route path="/login" element={<LoginWargaPage />} />
            <Route path="/super-admin/login" element={<LoginSuperAdminPage />} />
            <Route path="/admin/login" element={<LoginAdminDesaPage />} />
            <Route path="/petugas/login" element={<LoginPetugasPage />} />
            <Route path="/portal/login" element={<PortalLoginPage />} />

            {/* Portal Super Admin */}
            <Route
              path="/super-admin/*"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <SuperAdminPortal />
                </ProtectedRoute>
              }
            />

            {/* Portal Admin Desa */}
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute allowedRoles={['admin_desa']}>
                  <AdminDesaPortal />
                </ProtectedRoute>
              }
            />

            {/* Aplikasi Mobile-First Petugas Lapangan */}
            <Route
              path="/petugas/*"
              element={
                <ProtectedRoute allowedRoles={['petugas']}>
                  <PetugasApp />
                </ProtectedRoute>
              }
            />

            {/* Aplikasi Mobile-First Warga */}
            <Route
              path="/warga/*"
              element={
                <ProtectedRoute allowedRoles={['warga']}>
                  <WargaApp />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
