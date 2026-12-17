import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogIn } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { DemoAccountsSection } from '../components/DemoAccountsSection';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginWargaPage() {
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
      await signIn(email, password, ['warga']);
      showToast('Berhasil masuk', 'Selamat datang di aplikasi warga DesaLink.');
      navigate('/warga');
    } catch (err) {
      showToast(
        'Gagal masuk',
        err instanceof Error ? err.message : 'Periksa email dan kata sandi Anda.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-mint px-4 py-10">
      <div className="mx-auto w-full max-w-lg">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </Link>

        <div className="mt-4 overflow-hidden rounded-3xl border border-outline-variant bg-surface p-7 shadow-soft sm:p-8">
          <div className="space-y-3">
            <BrandLogo variant="light" size="md" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Akses Layanan Warga
              </p>
              <h1 className="font-display text-2xl font-extrabold text-on-surface">
                Login Warga
              </h1>
            </div>
          </div>

          <p className="mt-3 text-sm text-on-surface-muted">
            Masuk untuk melihat tagihan bulanan, membayar iuran sampah secara online via Midtrans,
            dan memantau jadwal pengangkutan.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-on-surface">
                Email Terdaftar
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="warga.kalisapu@desalink.id"
                className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-on-surface">
                Kata Sandi
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi Anda"
                className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-semibold text-on-primary transition hover:bg-primary/90 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {isSubmitting ? 'Memverifikasi...' : 'Masuk ke Aplikasi Warga'}
            </button>
          </form>

          <DemoAccountsSection
            currentRole="warga"
            disabled={loading}
            onFillCredentials={(demoEmail, demoPassword) => {
              setEmail(demoEmail);
              setPassword(demoPassword);
            }}
            onLoadingChange={setDemoLoading}
          />

          <div className="mt-6 space-y-3 border-t border-outline-variant pt-5 text-center text-sm">
            <p className="text-on-surface-muted">
              Belum memiliki akun warga?{' '}
              <Link to="/register" className="font-semibold text-primary hover:underline">
                Daftar Mandiri di sini
              </Link>
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs text-on-surface-muted">
              <Link to="/admin/login" className="font-semibold text-primary hover:underline">
                Login Admin Desa
              </Link>
              <span>•</span>
              <Link to="/petugas/login" className="font-semibold text-primary hover:underline">
                Login Petugas
              </Link>
              <span>•</span>
              <Link to="/super-admin/login" className="font-semibold text-primary hover:underline">
                Login Super Admin
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
