import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  ChevronDown,
  Globe,
  Home,
  Loader2,
  LogIn,
  MapPin,
  Sparkles,
  Truck,
} from 'lucide-react';
import { getHomePathForRole, useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { DemoAccount, DemoRoleGroup } from '../../data/demoAccounts';
import type { UserRole } from '../../types/database';

interface DemoAccountsSectionProps {
  currentRole?: UserRole;
  disabled?: boolean;
  onFillCredentials?: (email: string, password: string) => void;
  onLoadingChange?: (loading: boolean) => void;
}

const DEMO_ACCOUNTS_ENABLED = __DESALINK_DEMO_ACCOUNTS_ENABLED__;

const ROLE_VISUALS: Record<
  UserRole,
  { icon: React.ReactNode; iconBg: string; badgeClass: string }
> = {
  super_admin: {
    icon: <Globe className="h-4 w-4" />,
    iconBg: 'bg-primary text-lime',
    badgeClass: 'bg-primary/10 text-primary',
  },
  admin_desa: {
    icon: <Building2 className="h-4 w-4" />,
    iconBg: 'bg-mint text-primary',
    badgeClass: 'bg-mint text-primary',
  },
  petugas: {
    icon: <Truck className="h-4 w-4" />,
    iconBg: 'bg-lime/40 text-on-lime',
    badgeClass: 'bg-lime/35 text-on-lime',
  },
  warga: {
    icon: <Home className="h-4 w-4" />,
    iconBg: 'bg-emerald/15 text-primary',
    badgeClass: 'bg-emerald/15 text-primary',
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

  const [activeAccountId, setActiveAccountId] = useState<string | null>(null);
  const [expandedRole, setExpandedRole] = useState<UserRole | null>(
    currentRole && currentRole !== 'super_admin' ? currentRole : 'admin_desa'
  );

  const [roleGroups, setRoleGroups] = useState<DemoRoleGroup[]>([]);

  useEffect(() => {
    if (!DEMO_ACCOUNTS_ENABLED) return;
    let active = true;
    // Dimuat dinamis agar kredensial demo tidak masuk bundle production
    // ketika fitur demo dimatikan (default).
    import('../../data/demoAccounts')
      .then((mod) => {
        if (active) setRoleGroups(mod.DEMO_ROLE_GROUPS);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const isBusy = disabled || activeAccountId !== null;

  const handleSelectDemo = async (account: DemoAccount) => {
    if (isBusy) return;

    onFillCredentials?.(account.email, account.password);
    setActiveAccountId(account.id);
    onLoadingChange?.(true);

    try {
      const userProfile = await signIn(account.email, account.password, [account.role], {
        isDemo: true,
        demoLabel: account.label,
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
      setActiveAccountId(null);
      onLoadingChange?.(false);
    }
  };

  const toggleGroup = (role: UserRole) => {
    setExpandedRole((prev) => (prev === role ? null : role));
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
        Pilih peran dan akun desa simulasi di bawah ini untuk mengisi kredensial otomatis serta
        langsung masuk ke dasbor.
      </p>

      <div className="mt-3 space-y-2">
        {roleGroups.map((group) => {
          const visual = ROLE_VISUALS[group.role];
          const isCurrentRole = currentRole === group.role;
          const isSingleAccount = group.accounts.length === 1;
          const isExpanded = !isSingleAccount && expandedRole === group.role;

          // Kartu Super Admin (1 akun utama langsung klik)
          if (isSingleAccount) {
            const singleAccount = group.accounts[0];
            const isLoadingThis = activeAccountId === singleAccount.id;

            return (
              <button
                key={group.role}
                type="button"
                disabled={isBusy}
                onClick={() => handleSelectDemo(singleAccount)}
                className={`group flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border bg-surface px-3.5 py-2.5 text-left transition focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60 ${
                  isCurrentRole
                    ? 'border-primary/45 ring-1 ring-primary/15 hover:border-primary hover:bg-mint/45'
                    : 'border-outline-variant hover:border-emerald hover:bg-mint/40'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${visual.iconBg}`}
                  >
                    {isLoadingThis ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      visual.icon
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-extrabold text-on-surface group-hover:text-primary">
                        {group.title}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${visual.badgeClass}`}
                      >
                        {group.badgeText}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-on-surface-muted">
                      {isLoadingThis
                        ? 'Memverifikasi akun...'
                        : `${singleAccount.accountName} · ${singleAccount.email}`}
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-mint px-2.5 py-1 text-[11px] font-bold text-primary transition group-hover:bg-primary group-hover:text-on-primary">
                  <LogIn className="h-3 w-3" />
                  Masuk
                </span>
              </button>
            );
          }

          // Kartu Expandable untuk Admin Desa, Petugas, & Warga
          return (
            <div
              key={group.role}
              className={`overflow-hidden rounded-xl border bg-surface transition ${
                isCurrentRole
                  ? 'border-primary/45 ring-1 ring-primary/15'
                  : 'border-outline-variant'
              }`}
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => toggleGroup(group.role)}
                className="flex min-h-[54px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-mint/40"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${visual.iconBg}`}
                  >
                    {visual.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-extrabold text-on-surface">
                        {group.title}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${visual.badgeClass}`}
                      >
                        {group.badgeText}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-on-surface-muted">
                      {group.subtitle}
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-on-surface-muted transition-transform duration-200 ${
                    isExpanded ? 'rotate-180 text-primary' : ''
                  }`}
                />
              </button>

              {isExpanded && (
                <div className="space-y-1.5 border-t border-outline-variant/80 bg-mint/25 p-2">
                  {group.accounts.map((account) => {
                    const isLoadingThis = activeAccountId === account.id;
                    return (
                      <button
                        key={account.id}
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSelectDemo(account)}
                        className="group flex w-full items-center justify-between gap-2.5 rounded-xl border border-outline-variant/80 bg-surface px-3 py-2 text-left transition hover:border-primary hover:bg-mint/50 focus:outline-none focus:ring-2 focus:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-xs font-bold text-on-surface group-hover:text-primary">
                              {account.label}
                            </p>
                            {account.statusHint && (
                              <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-on-surface-muted">
                                {account.statusHint}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-on-surface-muted">
                            {isLoadingThis
                              ? 'Memverifikasi & mengarahkan ke dasbor...'
                              : `${account.accountName} · ${account.email}`}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-on-surface-muted/85">
                            <MapPin className="h-3 w-3 shrink-0 text-emerald" />
                            <span className="truncate">{account.areaLabel}</span>
                          </p>
                        </div>

                        <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-mint px-2.5 text-[11px] font-bold text-primary transition group-hover:bg-primary group-hover:text-on-primary">
                          {isLoadingThis ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <>
                              <LogIn className="h-3 w-3" />
                              Masuk
                            </>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
