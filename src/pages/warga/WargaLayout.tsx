import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, Clock, History, Home, Truck, User } from 'lucide-react';
import {
  MobileBottomNavLayout,
  type MobileNavTab,
} from '../../components/layouts/MobileBottomNavLayout';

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

const TABS: MobileNavTab[] = [
  { to: '/warga', label: 'Beranda', icon: <Home className="h-5 w-5" />, end: true },
  { to: '/warga/riwayat', label: 'Riwayat', icon: <History className="h-5 w-5" /> },
  { to: '/warga/profil', label: 'Profil', icon: <User className="h-5 w-5" /> },
];

const TONES = {
  danger: {
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
    cls: 'bg-status-danger-bg text-status-danger-text',
  },
  warning: {
    icon: <Clock className="h-3.5 w-3.5" />,
    cls: 'bg-status-warning-bg text-status-warning-text',
  },
  info: { icon: <Truck className="h-3.5 w-3.5" />, cls: 'bg-surface-muted text-primary' },
};

function NotificationBell({ notifications }: { notifications: WargaNotificationItem[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const closeOnOutsideClick = (ev: MouseEvent) => {
      if (!ref.current?.contains(ev.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifikasi (${notifications.length})`}
        aria-expanded={open}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-outline-variant text-on-surface transition hover:bg-surface-muted"
      >
        <Bell className="h-4 w-4" />
        {notifications.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-status-danger-text px-1 font-mono text-[10px] font-bold leading-none text-white">
            {notifications.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-outline-variant bg-surface p-3 shadow-elevated">
          <p className="px-2 pb-2 font-display text-sm font-bold">Notifikasi</p>
          {notifications.length === 0 ? (
            <p className="px-2 py-4 text-sm text-on-surface-muted">Tidak ada notifikasi baru.</p>
          ) : (
            notifications.map((n) => (
              <Link
                key={n.id}
                to={n.to || '/warga'}
                onClick={() => setOpen(false)}
                className="flex items-start gap-2.5 rounded-xl p-2 transition hover:bg-surface-muted"
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${TONES[n.tone].cls}`}
                >
                  {TONES[n.tone].icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold">{n.title}</span>
                  <span className="mt-0.5 block text-xs text-on-surface-muted">
                    {n.description}
                  </span>
                </span>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function WargaLayout({
  residentName,
  villageName,
  notifications = [],
  children,
}: WargaLayoutProps) {
  return (
    <MobileBottomNavLayout
      title={residentName}
      subtitle={`Warga · ${villageName}`}
      tabs={TABS}
      logoutRedirect="/login"
      headerAction={<NotificationBell notifications={notifications} />}
    >
      {children}
    </MobileBottomNavLayout>
  );
}
