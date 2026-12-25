import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, User, X } from 'lucide-react';
import { useAuth, getLoginPathForRole } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { BrandLogo } from '../BrandLogo';
import { LogoutConfirmModal } from '../auth/LogoutConfirmModal';
import { getActiveDemoLoginState } from '../../utils/authSession';

export interface SidebarNavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
  badge?: number;
}

interface DesktopSidebarLayoutProps {
  roleLabel: string;
  subtitle?: string;
  navItems: SidebarNavItem[];
  pageTitle: string;
  headerAction?: React.ReactNode;
  accountPlacement?: 'sidebar' | 'header';
  headerAccountSubtitle?: string;
  children: React.ReactNode;
}

export function DesktopSidebarLayout({
  roleLabel,
  subtitle,
  navItems,
  pageTitle,
  headerAction,
  accountPlacement = 'sidebar',
  headerAccountSubtitle,
  children,
}: DesktopSidebarLayoutProps) {
  const { profile, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const requestSignOut = () => {
    setDrawerOpen(false);
    setLogoutModalOpen(true);
  };

  const handleConfirmSignOut = async () => {
    setLoggingOut(true);
    const redirectPath = getLoginPathForRole(profile?.role);
    try {
      await signOut();
      setLogoutModalOpen(false);
      showToast('Sesi telah berakhir', 'Anda telah keluar dari akun dan sesi berhasil dibersihkan.');
      navigate(redirectPath, { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const renderNav = (onClickItem?: () => void) => (
    <nav className="flex flex-1 flex-col gap-1.5 px-3 py-4">
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onClickItem}
          className={({ isActive }) =>
            `flex min-h-[46px] items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition ${
              isActive
                ? 'bg-primary text-on-primary shadow-soft'
                : 'text-on-surface-muted hover:bg-surface-muted hover:text-primary'
            }`
          }
        >
          <span className="flex items-center gap-3 truncate">
            {item.icon}
            <span className="truncate">{item.label}</span>
          </span>
          {typeof item.badge === 'number' && item.badge > 0 && (
            <span className="rounded-lg bg-status-danger-bg px-2 py-0.5 font-mono text-xs font-bold text-status-danger-text tabular-nums">
              {item.badge}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-mint text-on-surface lg:flex">
      {/* Sidebar Desktop */}
      <aside className="no-print hidden w-68 shrink-0 flex-col border-r border-outline-variant bg-surface lg:flex">
        <div className="border-b border-outline-variant px-5 py-5">
          <Link to="/" className="inline-flex items-center">
            <BrandLogo variant="light" size="md" />
          </Link>
          <p className="mt-3 text-xs font-bold uppercase tracking-wider text-primary">{roleLabel}</p>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-on-surface-muted">{subtitle}</p>
          )}
        </div>

        {renderNav()}

        {accountPlacement === 'sidebar' && (
          <div className="border-t border-outline-variant p-4">
            <div className="rounded-2xl bg-mint p-3.5">
              <p className="truncate font-display text-sm font-bold text-on-surface">
                {profile?.full_name}
              </p>
              <p className="truncate text-xs text-on-surface-muted">{profile?.email || roleLabel}</p>
            </div>
            <button
              type="button"
              onClick={requestSignOut}
              className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-outline-variant bg-surface px-4 text-sm font-semibold text-on-surface transition hover:border-status-danger-text hover:bg-status-danger-bg hover:text-status-danger-text"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        )}
      </aside>

      {/* Drawer Mobile */}
      {drawerOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-surface-deep/60 backdrop-blur-xs lg:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="flex h-full w-72 flex-col bg-surface shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-outline-variant px-5 py-4">
              <div>
                <BrandLogo variant="light" size="sm" />
                {accountPlacement === 'header' ? (
                  <>
                    <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-primary">
                      {roleLabel}
                    </p>
                    {subtitle && (
                      <p className="mt-0.5 truncate text-xs text-on-surface-muted">{subtitle}</p>
                    )}
                  </>
                ) : (
                  <p className="mt-1 text-xs text-on-surface-muted">{subtitle || roleLabel}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-outline-variant"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav(() => setDrawerOpen(false))}
            {accountPlacement === 'sidebar' && (
              <div className="border-t border-outline-variant p-4">
                <button
                  type="button"
                  onClick={requestSignOut}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-outline-variant text-sm font-semibold text-status-danger-text hover:bg-status-danger-bg"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={`no-print sticky top-0 z-30 border-b border-outline-variant bg-surface/95 px-4 py-3.5 backdrop-blur sm:px-6 lg:px-8 ${
            accountPlacement === 'header'
              ? 'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4'
              : 'flex items-center justify-between gap-4'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka navigasi"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-outline-variant bg-surface text-primary lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-extrabold text-on-surface sm:text-xl">
                {pageTitle}
              </h1>
              <p className="truncate text-xs text-on-surface-muted">
                {subtitle || roleLabel}
              </p>
            </div>
          </div>

          {accountPlacement === 'header' ? (
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-outline-variant/60 pt-2.5 sm:justify-end sm:border-t-0 sm:pt-0">
              <div className="flex min-w-0 items-center gap-2.5">
                <div
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-mint text-primary"
                >
                  <User className="h-4 w-4" />
                </div>
                <div className="min-w-0 text-left">
                  <p className="max-w-[180px] truncate font-display text-sm font-bold leading-tight text-on-surface sm:max-w-[220px]">
                    {profile?.full_name || roleLabel}
                  </p>
                  <p className="max-w-[180px] truncate text-xs text-on-surface-muted sm:max-w-[220px]">
                    {headerAccountSubtitle || subtitle || roleLabel}
                  </p>
                </div>
              </div>

              <span
                aria-hidden="true"
                className="hidden h-7 w-px bg-outline-variant sm:block"
              />

              <button
                type="button"
                onClick={requestSignOut}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-2xl border border-outline-variant bg-surface px-3.5 text-sm font-semibold text-on-surface transition hover:border-status-danger-text hover:bg-status-danger-bg hover:text-status-danger-text"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          ) : (
            headerAction && <div className="shrink-0">{headerAction}</div>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      <LogoutConfirmModal
        open={logoutModalOpen}
        loading={loggingOut}
        userName={profile?.full_name}
        demoLabel={getActiveDemoLoginState()?.label}
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmSignOut}
      />
    </div>
  );
}
