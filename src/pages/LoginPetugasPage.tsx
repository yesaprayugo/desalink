import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogIn, Truck } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { DemoAccountsSection } from '../components/DemoAccountsSection';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginPetugasPage() {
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
      const userProfile = await signIn(email, password, ['petugas']);
      showToast('Berhasil masuk Petugas', `Selamat bertugas, ${userProfile.full_name}.`);
      navigate('/petugas');
    } catch (err) {
      showToast(
        'Gagal masuk Petugas',
        err instanceof Error ? err.message : 'Periksa email dan kata sandi akun petugas Anda.',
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
            <div className="flex items-center justify-between gap-3">
              <BrandLogo variant="light" size="md" />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/35 px-3 py-1 text-[11px] font-extrabold text-on-lime">
                <Truck className="h-3.5 w-3.5" />
                Lapangan
              </span>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Aplikasi Petugas Pengangkutan
              </p>
              <h1 className="font-display text-2xl font-extrabold text-on-surface">
                Login Petugas Lapangan
              </h1>
            </div>
          </div>

          <p className="mt-3 text-sm text-on-surface-muted">
            Masuk untuk membuka peta rumah pelanggan, menandai pengangkutan harian, mencatat iuran
            tunai, dan memantau rekap setoran.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="petugasEmail" className="block text-sm font-semibold text-on-surface">
                Email Petugas
              </label>
              <input
                id="petugasEmail"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="petugas.kalisapu@desalink.id"
                className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
              />
            </div>

            <div>
              <label
                htmlFor="petugasPassword"
                className="block text-sm font-semibold text-on-surface"
              >
                Kata Sandi
              </label>
              <input
                id="petugasPassword"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-lime px-6 py-3 text-sm font-extrabold text-on-lime shadow-sm transition hover:brightness-95 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {isSubmitting ? 'Memverifikasi...' : 'Masuk Aplikasi Petugas'}
            </button>
          </form>

          <DemoAccountsSection
            currentRole="petugas"
            disabled={loading}
            onFillCredentials={(demoEmail, demoPassword) => {
              setEmail(demoEmail);
              setPassword(demoPassword);
            }}
            onLoadingChange={setDemoLoading}
          />

          <div className="mt-6 space-y-3 border-t border-outline-variant pt-4 text-center text-xs text-on-surface-muted">
            <p>Akun petugas dibuatkan oleh Admin Desa masing-masing.</p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
              <Link to="/admin/login" className="font-semibold text-primary hover:underline">
                Login Admin Desa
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
