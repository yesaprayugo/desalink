import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getActiveDemoLoginState } from '../../utils/authSession';
import { LogoutConfirmModal } from '../auth/LogoutConfirmModal';
import { BrandLogo } from '../BrandLogo';

export interface MobileNavTab {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

interface MobileBottomNavLayoutProps {
  title: string;
  subtitle: string;
  tabs: MobileNavTab[];
  logoutRedirect: string;
  children: React.ReactNode;
}

export function MobileBottomNavLayout({
  title,
  subtitle,
  tabs,
  logoutRedirect,
  children,
}: MobileBottomNavLayoutProps) {
  const { profile, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      setLogoutModalOpen(false);
      showToast('Sesi telah berakhir', 'Anda telah keluar dari akun dan sesi berhasil dibersihkan.');
      navigate(logoutRedirect, { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-mint pb-24 text-on-surface lg:pb-10">
      {/* Compact Top App Bar (56px) */}
      <header className="no-print sticky top-0 z-30 border-b border-outline-variant bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="shrink-0" aria-label="DesaLink Beranda">
              <BrandLogo variant="light" size="sm" />
            </Link>
            <span aria-hidden="true" className="hidden h-6 w-px bg-outline-variant sm:block" />
            <div className="hidden min-w-0 sm:block">
              <p className="truncate font-display text-sm font-extrabold text-on-surface">
                {title}
              </p>
              <p className="truncate text-[11px] font-medium text-on-surface-muted">{subtitle}</p>
            </div>
          </div>

          {/* Navigasi Desktop (tersembunyi di mobile karena pakai Bottom Nav) */}
          <nav className="hidden items-center gap-1 lg:flex">
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-muted hover:bg-surface-muted hover:text-primary'
                  }`
                }
              >
                {tab.icon}
                {tab.label}
              </NavLink>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            aria-label="Logout dari akun"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-outline-variant px-3 text-xs font-semibold text-on-surface hover:border-status-danger-text hover:bg-status-danger-bg hover:text-status-danger-text"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Area Konten Utama */}
      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 lg:py-8">{children}</main>

      {/* Mobile Fixed Bottom Navigation (64px) */}
      <nav
        aria-label="Navigasi bawah"
        className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-outline-variant bg-surface/95 backdrop-blur-md lg:hidden"
      >
        <div
          className="mx-auto grid h-16 max-w-lg items-center"
          style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        >
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `flex h-full flex-col items-center justify-center gap-1 text-[11px] font-bold transition ${
                  isActive ? 'text-primary' : 'text-on-surface-muted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-8 w-12 items-center justify-center rounded-full transition ${
                      isActive ? 'bg-primary/10 text-primary' : ''
                    }`}
                  >
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <LogoutConfirmModal
        open={logoutModalOpen}
        loading={loggingOut}
        userName={profile?.full_name}
        demoLabel={getActiveDemoLoginState()?.label}
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
}
