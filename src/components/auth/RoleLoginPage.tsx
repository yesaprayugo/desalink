import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { getHomePathForRole, useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { UserRole } from '../../types/database';
import { DemoAccountsSection } from '../DemoAccountsSection';
import { AuthPageShell } from './AuthPageShell';
import { getRoleLogin } from './roleLogins';

interface RoleLoginPageProps {
  role: UserRole;
  footer?: React.ReactNode;
}

const INPUT_CLASS =
  'min-h-[48px] w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface';

export function RoleLoginPage({ role, footer }: RoleLoginPageProps) {
  const navigate = useNavigate();
  const { profile, signIn } = useAuth();
  const { showToast } = useToast();
  const { label, description } = getRoleLogin(role);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [quickLoading, setQuickLoading] = useState(false);
  const busy = submitting || quickLoading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await signIn(email, password, [role]);
      showToast('Berhasil masuk', `Selamat datang, ${user.full_name}.`);
      navigate(getHomePathForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Periksa email dan kata sandi Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthPageShell
      title={`Masuk sebagai ${label}`}
      description={description}
      backTo="/portal/login"
      backLabel="Ganti peran"
    >
      {profile && !busy && (
        <p className="mt-5 rounded-2xl bg-surface-muted px-4 py-3 text-sm">
          Anda sudah masuk sebagai <strong>{profile.full_name}</strong>.{' '}
          <Link
            to={getHomePathForRole(profile.role)}
            className="font-semibold text-primary underline"
          >
            Buka dasbor
          </Link>
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@email.com"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-semibold">
            Kata Sandi
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              className={`${INPUT_CLASS} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-on-surface-muted hover:text-primary"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-2xl bg-status-danger-bg px-4 py-3 text-sm text-status-danger-text"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-sm font-semibold text-on-primary transition hover:bg-primary/90 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          {submitting ? 'Memeriksa akun...' : 'Masuk'}
        </button>
      </form>

      {footer && <p className="mt-4 text-center text-sm text-on-surface-muted">{footer}</p>}

      <DemoAccountsSection
        currentRole={role}
        disabled={submitting}
        onLoadingChange={setQuickLoading}
      />
    </AuthPageShell>
  );
}
