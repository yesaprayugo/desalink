import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Clock,
  History,
  Home,
  LogOut,
  Menu,
  Truck,
  User,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { LogoutConfirmModal } from '../../components/auth/LogoutConfirmModal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getActiveDemoLoginState } from '../../utils/authSession';

export interface WargaNotificationItem {
  id: string;
  title: string;
  description: string;
  tone: 'warning' | 'danger' | 'info';
  to?: string;
}

interface WargaLayoutProps {
  residentName: string;
  villageName: string;
  notifications?: WargaNotificationItem[];
  children: React.ReactNode;
}

export function WargaLayout({
  residentName,
  villageName,
  notifications = [],
  children,
}: WargaLayoutProps) {
  const { profile, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutsideClick = (ev: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(ev.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const requestLogout = () => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setLogoutModalOpen(true);
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      setLogoutModalOpen(false);
      showToast('Sesi telah berakhir', 'Anda telah keluar dari akun dan sesi berhasil dibersihkan.');
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const tabs = [
    { to: '/warga', label: 'Beranda', icon: <Home className="h-4 w-4" />, mobileIcon: <Home className="h-5 w-5" />, end: true },
    { to: '/warga/riwayat', label: 'Riwayat', icon: <History className="h-4 w-4" />, mobileIcon: <History className="h-5 w-5" /> },
    { to: '/warga/profil', label: 'Profil', icon: <User className="h-4 w-4" />, mobileIcon: <User className="h-5 w-5" /> },
  ];

  const notifCount = notifications.length;

  return (
    <div className="min-h-screen bg-[#F4F7F5] pb-20 text-[#0B1F17] md:pb-10">
      {/* STICKY CLEAN WHITE TOP NAVIGATION BAR */}
      <header className="no-print sticky top-0 z-40 border-b border-emerald-900/5 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* LEFT: Existing DesaLink Logo + Vertical Divider + Citizen Info (Desktop) */}
          <div className="flex min-w-0 items-center gap-3.5">
            <Link to="/warga" className="shrink-0" aria-label="DesaLink Beranda Warga">
              <BrandLogo variant="light" size="sm" />
            </Link>

            <span
              aria-hidden="true"
              className="hidden h-7 w-px bg-emerald-900/10 md:block"
            />

            {/* Citizen Name & Village Info (Desktop — static info only) */}
            <div className="hidden min-w-0 md:block">
              <p className="max-w-[180px] truncate font-display text-sm font-bold leading-tight text-[#0B1F17]">
                {residentName}
              </p>
              <p className="max-w-[180px] truncate text-[11px] font-medium text-[#5A7065]">
                {villageName}
              </p>
            </div>
          </div>

          {/* CENTER: Pill-shaped Navigation Menu (Desktop >= 768px) */}
          <nav
            aria-label="Navigasi warga"
            className="hidden items-center gap-1 rounded-full border border-emerald-900/5 bg-[#F4F7F5] p-1 md:flex"
          >
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `inline-flex min-h-[38px] items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#0E5A36] text-white shadow-xs'
                      : 'text-[#4E6359] hover:bg-white/70 hover:text-[#0E5A36]'
                  }`
                }
              >
                {tab.icon}
                {tab.label}
              </NavLink>
            ))}
          </nav>

          {/* RIGHT: Notification Bell + Keluar (Desktop) / Bell + Hamburger (Mobile) */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notification Bell with Red Counter Badge */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifikasi warga"
                className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#1F352B] transition hover:bg-[#F4F7F5]"
              >
                <Bell className="h-5 w-5" />
                {notifCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 font-mono text-[10px] font-bold leading-none text-white ring-2 ring-white">
                    {notifCount > 9 ? '9+' : notifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-emerald-900/10 bg-white p-3 shadow-elevated">
                  <div className="flex items-center justify-between border-b border-emerald-900/5 pb-2.5">
                    <p className="font-display text-xs font-extrabold text-[#0B1F17]">
                      Notifikasi Layanan
                    </p>
                    <span className="rounded-full bg-[#EAF5EE] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0E5A36]">
                      {notifCount} aktif
                    </span>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-5 text-center text-xs text-[#5A7065]">
                      Semua tagihan dan jadwal pengangkutan Anda berjalan lancar.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-1.5">
                      {notifications.map((n) => (
                        <Link
                          key={n.id}
                          to={n.to || '/warga'}
                          onClick={() => setNotifOpen(false)}
                          className="flex items-start gap-2.5 rounded-xl p-2.5 transition hover:bg-[#F4F7F5]"
                        >
                          <span
                            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                              n.tone === 'danger'
                                ? 'bg-red-100 text-red-600'
                                : n.tone === 'warning'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-emerald-100 text-[#0E5A36]'
                            }`}
                          >
                            {n.tone === 'danger' ? (
                              <AlertTriangle className="h-3.5 w-3.5" />
                            ) : n.tone === 'warning' ? (
                              <Clock className="h-3.5 w-3.5" />
                            ) : (
                              <Truck className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0B1F17]">{n.title}</p>
                            <p className="mt-0.5 text-[11px] leading-snug text-[#5A7065]">
                              {n.description}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Rounded Pill Outline Logout Button (Desktop) */}
            <button
              type="button"
              onClick={requestLogout}
              aria-label="Logout dari akun"
              className="hidden min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-emerald-900/15 bg-white px-4 text-xs font-semibold text-[#0B1F17] transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 md:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>

            {/* Mobile Hamburger Menu Button (< 768px) */}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen((v) => !v);
                setNotifOpen(false);
              }}
              aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[#0B1F17] transition hover:bg-[#F4F7F5] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Down Drawer Menu (< 768px) */}
        {mobileMenuOpen && (
          <div className="border-t border-emerald-900/10 bg-white px-4 pb-4 pt-3 shadow-elevated md:hidden">
            <div className="rounded-2xl bg-[#F4F7F5] px-3.5 py-3">
              <p className="truncate font-display text-sm font-bold text-[#0B1F17]">
                {residentName}
              </p>
              <p className="truncate text-xs text-[#5A7065]">{villageName}</p>
            </div>

            <div className="mt-3 space-y-1">
              {tabs.map((tab) => (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  end={tab.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-[#0E5A36] text-white'
                        : 'text-[#4E6359] hover:bg-[#F4F7F5]'
                    }`
                  }
                >
                  {tab.icon}
                  {tab.label}
                </NavLink>
              ))}
            </div>

            <button
              type="button"
              onClick={requestLogout}
              className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50/70 px-4 text-sm font-bold text-red-700 transition hover:bg-red-100"
            >
              <LogOut className="h-4 w-4" />
              Logout dari Akun
            </button>
          </div>
        )}
      </header>

      {/* MAIN CONTENT CONTAINER */}
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 md:py-7">{children}</main>

      {/* FIXED MOBILE BOTTOM NAVIGATION BAR (< 768px) */}
      <nav
        aria-label="Navigasi bawah warga"
        className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-emerald-900/10 bg-white/95 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-3 items-center">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `flex h-full flex-col items-center justify-center gap-1 text-[11px] font-bold transition ${
                  isActive ? 'text-[#0E5A36]' : 'text-[#6A7E74]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                      isActive ? 'bg-[#0E5A36]/12 text-[#0E5A36]' : ''
                    }`}
                  >
                    {tab.mobileIcon}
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
        userName={profile?.full_name || residentName}
        demoLabel={getActiveDemoLoginState()?.label}
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
}
