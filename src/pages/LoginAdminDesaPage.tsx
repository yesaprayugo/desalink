import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, LogIn } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { DemoAccountsSection } from '../components/DemoAccountsSection';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginAdminDesaPage() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const isSubmitting = loading || demoLoading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const userProfile = await signIn(email, password, ['admin_desa']);
      showToast('Berhasil masuk Admin Desa', `Selamat datang, ${userProfile.full_name}.`);
      navigate('/admin');
    } catch (err) {
      showToast(
        'Gagal masuk Admin Desa',
        err instanceof Error ? err.message : 'Periksa email dan kata sandi akun Admin Desa Anda.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-[#0F3D2E] via-[#134B39] to-[#08241B] px-4 py-10">
      <div className="mx-auto w-full max-w-lg">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-lime hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
          <BrandLogo variant="dark" size="sm" />
        </div>

        <div className="mt-4 overflow-hidden rounded-3xl border border-white/15 bg-surface p-7 text-on-surface shadow-elevated sm:p-8">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <BrandLogo variant="light" size="md" />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-[11px] font-bold text-primary">
                <Building2 className="h-3.5 w-3.5 text-emerald" />
                Pemerintah Desa
              </span>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Portal Pengelola Desa &amp; BUMDes
              </p>
              <h1 className="font-display text-2xl font-extrabold text-on-surface">
                Login Admin Desa
              </h1>
            </div>
          </div>

          <p className="mt-3 text-sm text-on-surface-muted">
            Kelola verifikasi warga, tarif iuran, jadwal &amp; petugas lapangan, penerbitan tagihan
            bulanan, serta laporan kas desa Anda.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="adminDesaEmail" className="block text-sm font-semibold text-on-surface">
                Email Admin Desa
              </label>
              <input
                id="adminDesaEmail"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin.kalisapu@desalink.id"
                className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
              />
            </div>

            <div>
              <label
                htmlFor="adminDesaPassword"
                className="block text-sm font-semibold text-on-surface"
              >
                Kata Sandi
              </label>
              <input
                id="adminDesaPassword"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-bold text-on-primary transition hover:bg-primary/90 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4 text-lime" />
              {isSubmitting ? 'Memverifikasi...' : 'Masuk Portal Admin Desa'}
            </button>
          </form>

          <DemoAccountsSection
            currentRole="admin_desa"
            disabled={loading}
            onFillCredentials={(demoEmail, demoPassword) => {
              setEmail(demoEmail);
              setPassword(demoPassword);
            }}
            onLoadingChange={setDemoLoading}
          />

          <div className="mt-6 space-y-3 border-t border-outline-variant pt-4 text-center text-xs text-on-surface-muted">
            <p>
              Desa Anda belum terdaftar sebagai mitra?{' '}
              <Link to="/daftar-mitra" className="font-semibold text-primary hover:underline">
                Ajukan Kemitraan Desa
              </Link>
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
              <Link to="/petugas/login" className="font-semibold text-primary hover:underline">
                Login Petugas
              </Link>
              <span>•</span>
              <Link to="/super-admin/login" className="font-semibold text-primary hover:underline">
                Login Super Admin
              </Link>
              <span>•</span>
              <Link to="/login" className="font-semibold text-primary hover:underline">
                Login Warga
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
