import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, User, Send } from 'lucide-react';
import { useAuth, getHomePathForRole } from '../../context/AuthContext';
import { BrandLogo } from '../BrandLogo';

export function Navbar() {
  const { profile } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [visible, setVisible] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const lastScrollY = useRef(0);
  const mobileOpenRef = useRef(false);

  useEffect(() => {
    mobileOpenRef.current = mobileOpen;
  }, [mobileOpen]);

  useEffect(() => {
    const onScroll = () => {
      const currentScrollY = window.scrollY;
      setScrolled(currentScrollY > 12);

      if (currentScrollY < 50 || mobileOpenRef.current) {
        setVisible(true);
      } else if (currentScrollY > 80 && currentScrollY > lastScrollY.current + 4) {
        setVisible(false);
      } else if (currentScrollY < lastScrollY.current - 2) {
        setVisible(true);
      }

      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLinks = [
    { label: 'Beranda', href: '#beranda' },
    { label: 'Fitur', href: '#fitur' },
    { label: 'Cara Kerja', href: '#cara-kerja' },
    { label: 'Desa Mitra', href: '#desa-mitra' },
    { label: 'Harga', href: '#harga' },
  ];

  return (
    <header
      className={`sticky top-0 z-50 px-4 pt-3 transition-all duration-300 ease-in-out sm:px-6 ${
        visible
          ? 'translate-y-0 opacity-100'
          : '-translate-y-full opacity-0 pointer-events-none'
      }`}
    >
      <div
        className={`mx-auto flex max-w-6xl items-center justify-between gap-6 rounded-full border px-4 py-2.5 transition-all duration-200 sm:px-6 ${
          scrolled
            ? 'border-outline-variant bg-surface/95 shadow-soft backdrop-blur-md'
            : 'border-outline-variant/70 bg-surface/85 backdrop-blur-md'
        }`}
      >
        {/* Zona 1: Brand Logo */}
        <Link
          to="/"
          aria-label="DesaLink Beranda"
          className="flex shrink-0 items-center whitespace-nowrap"
        >
          <BrandLogo variant="light" size="md" />
        </Link>

        {/* Zona 2: Navigasi Utama (Desktop) */}
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold text-on-surface-muted transition hover:bg-surface-muted hover:text-primary"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zona 3: Aksi Utama */}
        <div className="hidden items-center gap-2.5 sm:flex shrink-0">
          <Link
            to="/daftar-mitra"
            className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap shrink-0 rounded-full border border-outline-variant bg-mint px-4 py-2 text-sm font-semibold text-primary transition hover:border-emerald hover:bg-surface-muted"
          >
            <Send className="h-4 w-4" />
            Daftar Mitra
          </Link>
          {profile ? (
            <Link
              to={getHomePathForRole(profile.role)}
              className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap shrink-0 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary transition hover:bg-primary/90"
            >
              <User className="h-4 w-4" />
              Buka Dasbor
            </Link>
          ) : (
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap shrink-0 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary transition hover:bg-primary/90"
            >
              <User className="h-4 w-4" />
              Login Warga
            </Link>
          )}
        </div>

        {/* Tombol Menu Mobile */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-outline-variant bg-surface text-primary lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Menu Mobile Dropdown */}
      {mobileOpen && (
        <div className="mx-auto mt-2 max-w-6xl rounded-3xl border border-outline-variant bg-surface p-4 shadow-elevated lg:hidden">
          <nav className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold text-on-surface hover:bg-surface-muted"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-outline-variant pt-3 sm:grid-cols-2">
            <Link
              to="/daftar-mitra"
              onClick={() => setMobileOpen(false)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-outline-variant bg-mint px-4 text-sm font-semibold text-primary"
            >
              <Send className="h-4 w-4" />
              Ajukan Mitra Desa
            </Link>
            <Link
              to={profile ? getHomePathForRole(profile.role) : '/login'}
              onClick={() => setMobileOpen(false)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-on-primary"
            >
              <User className="h-4 w-4" />
              {profile ? 'Buka Dasbor' : 'Login Warga'}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
