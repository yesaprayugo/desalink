import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Globe, Lock } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { DemoAccountsSection } from '../components/DemoAccountsSection';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginSuperAdminPage() {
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
      const userProfile = await signIn(email, password, ['super_admin']);
      showToast('Berhasil masuk', `Selamat datang, ${userProfile.full_name}.`);
      navigate('/super-admin');
    } catch (err) {
      showToast(
        'Gagal masuk Super Admin',
        err instanceof Error ? err.message : 'Periksa email dan kata sandi akun Super Admin.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-surface-deep px-4 py-10 text-on-surface-deep">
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
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[11px] font-bold text-lime">
                <Globe className="h-3.5 w-3.5" />
                Platform
              </span>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Pengelola Platform DesaLink
              </p>
              <h1 className="font-display text-2xl font-extrabold text-on-surface">
                Login Super Admin
              </h1>
            </div>
          </div>

          <p className="mt-3 text-sm text-on-surface-muted">
            Khusus pengelola pusat platform DesaLink untuk manajemen seluruh desa mitra, persetujuan
            kemitraan, dan pembuatan akun Admin Desa.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="superAdminEmail" className="block text-sm font-semibold text-on-surface">
                Email Super Admin
              </label>
              <input
                id="superAdminEmail"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="superadmin@desalink.id"
                className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
              />
            </div>

            <div>
              <label
                htmlFor="superAdminPassword"
                className="block text-sm font-semibold text-on-surface"
              >
                Kata Sandi
              </label>
              <input
                id="superAdminPassword"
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
              <Lock className="h-4 w-4 text-lime" />
              {isSubmitting ? 'Memverifikasi...' : 'Masuk Dasbor Super Admin'}
            </button>
          </form>

          <DemoAccountsSection
            currentRole="super_admin"
            disabled={loading}
            onFillCredentials={(demoEmail, demoPassword) => {
              setEmail(demoEmail);
              setPassword(demoPassword);
            }}
            onLoadingChange={setDemoLoading}
          />

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-outline-variant pt-4 text-xs text-on-surface-muted">
            <Link to="/admin/login" className="font-semibold text-primary hover:underline">
              Login Admin Desa
            </Link>
            <span>•</span>
            <Link to="/petugas/login" className="font-semibold text-primary hover:underline">
              Login Petugas
            </Link>
            <span>•</span>
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Login Warga
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
