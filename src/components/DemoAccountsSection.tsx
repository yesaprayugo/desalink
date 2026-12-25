import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Globe, Home, Loader2, Sparkles, Truck } from 'lucide-react';
import { getHomePathForRole, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { DemoAccount } from '../lib/demoAccounts';
import type { UserRole } from '../types/database';

interface DemoAccountsSectionProps {
  currentRole?: UserRole;
  disabled?: boolean;
  onFillCredentials?: (email: string, password: string) => void;
  onLoadingChange?: (loading: boolean) => void;
}

const DEMO_ACCOUNTS_ENABLED = __DESALINK_DEMO_ACCOUNTS_ENABLED__;

const ROLE_VISUALS: Record<
  UserRole,
  { icon: React.ReactNode; iconBg: string }
> = {
  super_admin: {
    icon: <Globe className="h-4 w-4" />,
    iconBg: 'bg-primary text-lime',
  },
  admin_desa: {
    icon: <Building2 className="h-4 w-4" />,
    iconBg: 'bg-mint text-primary',
  },
  petugas: {
    icon: <Truck className="h-4 w-4" />,
    iconBg: 'bg-lime/40 text-on-lime',
  },
  warga: {
    icon: <Home className="h-4 w-4" />,
    iconBg: 'bg-emerald/15 text-primary',
  },
};

export function DemoAccountsSection({
  currentRole,
  disabled = false,
  onFillCredentials,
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

  const isBusy = disabled || activeRole !== null;

  const handleSelectDemo = async (account: DemoAccount) => {
    if (isBusy) return;

    onFillCredentials?.(account.email, account.password);
    setActiveRole(account.role);
    onLoadingChange?.(true);

    try {
      const userProfile = await signIn(account.email, account.password, [account.role], {
        isDemo: true,
        demoLabel: account.buttonLabel,
      });
      showToast(account.welcomeTitle, account.welcomeMessage(userProfile.full_name));
      navigate(getHomePathForRole(userProfile.role));
    } catch (err) {
      showToast(
        'Gagal masuk akun demo',
        err instanceof Error ? err.message : 'Tidak dapat masuk dengan akun demo ini.',
        'error'
      );
    } finally {
      setActiveRole(null);
      onLoadingChange?.(false);
    }
  };

  if (!DEMO_ACCOUNTS_ENABLED) return null;

  return (
    <section
      aria-label="Akun Demo DesaLink"
      className="mt-6 rounded-2xl border border-outline-variant bg-mint/35 p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 shrink-0 text-primary" />
          <h2 className="font-display text-sm font-extrabold text-on-surface">
            Akun Demo DesaLink
          </h2>
        </div>
        <span className="rounded-full bg-surface px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary ring-1 ring-outline-variant">
          1-Klik Masuk
        </span>
      </div>

      <p className="mt-1 text-xs leading-relaxed text-on-surface-muted">
        Pilih peran di bawah untuk mengisi akun demo secara otomatis dan langsung masuk ke dasbor.
      </p>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {accounts.map((account) => {
          const visual = ROLE_VISUALS[account.role];
          const isCurrent = currentRole === account.role;
          const isLoadingThis = activeRole === account.role;

          return (
            <button
              key={account.role}
              type="button"
              disabled={isBusy}
              onClick={() => handleSelectDemo(account)}
              className={`group flex min-h-[54px] w-full items-center gap-2.5 rounded-xl border bg-surface px-3 py-2.5 text-left transition focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60 ${
                isCurrent
                  ? 'border-primary/45 ring-1 ring-primary/15 hover:border-primary hover:bg-mint/45'
                  : 'border-outline-variant hover:border-emerald hover:bg-mint/40'
              }`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${visual.iconBg}`}
              >
                {isLoadingThis ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  visual.icon
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold leading-tight text-on-surface group-hover:text-primary">
                  {account.buttonLabel}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-on-surface-muted">
                  {isLoadingThis ? 'Memverifikasi akun...' : account.email}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
