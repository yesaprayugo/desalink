import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Building2, Globe, Truck, Home } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { DemoAccountsSection } from '../components/DemoAccountsSection';

export function PortalLoginPage() {
  const portals = [
    {
      title: 'Admin Desa / BUMDes',
      subtitle: 'Kelola warga, tarif, jadwal, tagihan & laporan kas desa',
      to: '/admin/login',
      icon: <Building2 className="h-5 w-5" />,
      badge: 'Desa Mitra',
      iconBg: 'bg-mint text-primary',
    },
    {
      title: 'Petugas Lapangan',
      subtitle: 'Peta rumah pelanggan, status angkut harian & setoran tunai',
      to: '/petugas/login',
      icon: <Truck className="h-5 w-5" />,
      badge: 'Operasional',
      iconBg: 'bg-lime/40 text-on-lime',
    },
    {
      title: 'Super Admin (Pengelola Platform)',
      subtitle: 'Kelola seluruh desa mitra, pengajuan kemitraan & akun Admin Desa',
      to: '/super-admin/login',
      icon: <Globe className="h-5 w-5" />,
      badge: 'Pusat',
      iconBg: 'bg-primary text-lime',
    },
  ];

  return (
    <div className="flex min-h-screen flex-col justify-center bg-surface-deep px-4 py-10 text-on-surface-deep">
      <div className="mx-auto w-full max-w-lg">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-lime hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
          <BrandLogo variant="dark" size="sm" />
        </div>

        <div className="mt-4 overflow-hidden rounded-3xl border border-white/15 bg-surface p-7 text-on-surface shadow-elevated sm:p-8">
          <div className="space-y-2.5">
            <BrandLogo variant="light" size="md" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Pilih Pintu Masuk Akun
              </p>
              <h1 className="font-display text-2xl font-extrabold text-on-surface">
                Portal Pengelola &amp; Petugas
              </h1>
            </div>
            <p className="text-sm text-on-surface-muted">
              Silakan pilih halaman login sesuai peran akun Anda di platform DesaLink.
            </p>
          </div>

          <div className="mt-6 space-y-3">
            {portals.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="group flex items-center justify-between gap-4 rounded-2xl border border-outline-variant bg-surface p-4 transition hover:border-emerald hover:bg-mint/60 hover:shadow-soft"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${item.iconBg}`}
                  >
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-sm font-extrabold text-on-surface">
                        {item.title}
                      </p>
                      <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-bold text-on-surface-muted">
                        {item.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-on-surface-muted">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-on-surface-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            ))}
          </div>

          <DemoAccountsSection />

          <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-outline-variant pt-5 text-xs text-on-surface-muted sm:flex-row">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
            >
              <Home className="h-3.5 w-3.5" />
              Masuk sebagai Warga (/login)
            </Link>
            <Link to="/daftar-mitra" className="font-semibold text-primary hover:underline">
              Ajukan Kemitraan Desa
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
