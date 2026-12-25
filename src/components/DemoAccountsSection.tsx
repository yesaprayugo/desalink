import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Zap } from 'lucide-react';
import { getHomePathForRole, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { DemoAccount } from '../lib/demoAccounts';
import type { UserRole } from '../types/database';
import { ROLE_LOGINS } from './auth/roleLogins';

interface DemoAccountsSectionProps {
  currentRole?: UserRole;
  disabled?: boolean;
  onLoadingChange?: (loading: boolean) => void;
}

const DEMO_ACCOUNTS_ENABLED = __DESALINK_DEMO_ACCOUNTS_ENABLED__;

/** Tombol masuk cepat: satu klik untuk masuk sebagai akun demo tiap peran. */
export function DemoAccountsSection({
  currentRole,
  disabled = false,
  onLoadingChange,
}: DemoAccountsSectionProps) {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const { showToast } = useToast();
  const [activeRole, setActiveRole] = useState<UserRole | null>(null);
  const [accounts, setAccounts] = useState<DemoAccount[]>([]);

  useEffect(() => {
    if (!DEMO_ACCOUNTS_ENABLED) return;
    let active = true;
    // Dimuat dinamis agar kredensial demo tidak masuk bundle production
    // ketika fitur demo dimatikan (default).
    import('../lib/demoAccounts')
      .then((mod) => {
        if (active) setAccounts(mod.DEMO_ACCOUNTS);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!DEMO_ACCOUNTS_ENABLED) return null;

  const isBusy = disabled || activeRole !== null;

  const handleQuickLogin = async (account: DemoAccount) => {
    if (isBusy) return;
    setActiveRole(account.role);
    onLoadingChange?.(true);
    try {
      const user = await signIn(account.email, account.password, [account.role], {
        isDemo: true,
        demoLabel: account.accountName,
      });
      showToast('Berhasil masuk', `Selamat datang, ${user.full_name}.`);
      navigate(getHomePathForRole(user.role));
    } catch (err) {
      showToast(
        'Gagal masuk cepat',
        err instanceof Error ? err.message : 'Akun demo ini tidak dapat digunakan.',
        'error'
      );
    } finally {
      setActiveRole(null);
      onLoadingChange?.(false);
    }
  };

  return (
    <section
      aria-labelledby="masuk-cepat"
      className="mt-6 border-t border-outline-variant pt-5"
    >
      <h2 id="masuk-cepat" className="flex items-center gap-1.5 text-sm font-bold">
        <Zap className="h-4 w-4 text-primary" />
        Masuk cepat
      </h2>
      <p className="mt-0.5 text-xs text-on-surface-muted">
        Satu klik memakai akun demo, tanpa mengisi email.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {ROLE_LOGINS.map(({ role, label, icon, iconClass }) => {
          const account = accounts.find((item) => item.role === role);
          return (
            <button
              key={role}
              type="button"
              disabled={isBusy || !account}
              onClick={() => account && handleQuickLogin(account)}
              className={`flex min-h-[56px] items-center gap-2.5 rounded-2xl border bg-surface px-3 py-2 text-left text-sm font-semibold transition hover:border-primary hover:bg-mint/60 disabled:cursor-not-allowed disabled:opacity-60 ${
                currentRole === role ? 'border-primary' : 'border-outline-variant'
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
              >
                {activeRole === role ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
              </span>
              {label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
