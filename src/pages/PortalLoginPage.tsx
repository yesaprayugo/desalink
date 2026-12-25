import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { AuthPageShell } from '../components/auth/AuthPageShell';
import { ROLE_LOGINS } from '../components/auth/roleLogins';
import { DemoAccountsSection } from '../components/DemoAccountsSection';

export function PortalLoginPage() {
  return (
    <AuthPageShell
      title="Masuk ke DesaLink"
      description="Pilih peran sesuai akun Anda."
      backTo="/"
      backLabel="Kembali ke Beranda"
    >
      <ul className="mt-6 space-y-3">
        {ROLE_LOGINS.map((item) => (
          <li key={item.role}>
            <Link
              to={item.loginPath}
              className="group flex items-center gap-3.5 rounded-2xl border border-outline-variant p-4 transition hover:border-primary hover:bg-mint/60"
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${item.iconClass}`}
              >
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-sm font-bold">{item.label}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-on-surface-muted">
                  {item.description}
                </span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-on-surface-muted group-hover:text-primary" />
            </Link>
          </li>
        ))}
      </ul>

      <DemoAccountsSection />

      <p className="mt-6 text-center text-sm text-on-surface-muted">
        Warga baru?{' '}
        <Link to="/register" className="font-semibold text-primary hover:underline">
          Daftar di sini
        </Link>
      </p>
    </AuthPageShell>
  );
}
