import { Link } from 'react-router-dom';
import { MapPin, ArrowUpRight, Shield } from 'lucide-react';
import { BrandLogo } from '../BrandLogo';

export function Footer() {
  return (
    <footer className="mt-20 bg-surface-deep text-on-surface-deep/85">
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center">
              <BrandLogo variant="dark" size="md" />
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-on-surface-deep/75">
              Satu Platform, Banyak Desa, Lingkungan Terjaga. Platform pengelolaan layanan
              pengangkutan sampah rumah tangga multi-desa yang transparan dan berkelanjutan.
            </p>
            <p className="flex items-start gap-2 text-sm text-on-surface-deep/90">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-lime" />
              <span>Tegal, Jawa Tengah, Indonesia</span>
            </p>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold text-on-primary">Produk</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a href="/#fitur" className="transition hover:text-lime">
                  Fitur Utama
                </a>
              </li>
              <li>
                <a href="/#cara-kerja" className="transition hover:text-lime">
                  Cara Kerja
                </a>
              </li>
              <li>
                <a href="/#desa-mitra" className="transition hover:text-lime">
                  Desa Mitra Aktif
                </a>
              </li>
              <li>
                <a href="/#harga" className="transition hover:text-lime">
                  Paket Harga
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold text-on-primary">Akses Layanan</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/register" className="transition hover:text-lime">
                  Daftar Mandiri Warga
                </Link>
              </li>
              <li>
                <Link to="/login" className="transition hover:text-lime">
                  Login Warga
                </Link>
              </li>
              <li>
                <Link to="/daftar-mitra" className="inline-flex items-center gap-1 transition hover:text-lime">
                  Ajukan Kemitraan Desa
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold text-on-primary">Portal Pengelola</h4>
            <p className="mt-3 text-xs leading-relaxed text-on-surface-deep/75">
              Pintu masuk terpisah khusus pengelola platform, perangkat desa, dan petugas lapangan.
            </p>
            <ul className="mt-3.5 space-y-2 text-sm">
              <li>
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-1.5 font-semibold text-lime transition hover:underline"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Login Admin Desa
                </Link>
              </li>
              <li>
                <Link
                  to="/petugas/login"
                  className="inline-flex items-center gap-1.5 transition hover:text-lime"
                >
                  <ArrowUpRight className="h-3.5 w-3.5 text-lime" />
                  Login Petugas Lapangan
                </Link>
              </li>
              <li>
                <Link
                  to="/super-admin/login"
                  className="inline-flex items-center gap-1.5 transition hover:text-lime"
                >
                  <ArrowUpRight className="h-3.5 w-3.5 text-lime" />
                  Login Super Admin Platform
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-white/15 pt-6 text-xs text-on-surface-deep/65 sm:flex-row sm:items-center">
          <span>© 2026 Desalink — Tegal, Jawa Tengah. Seluruh hak cipta dilindungi.</span>
          <span>100% Iuran Sampah Warga Masuk Langsung ke Kas Desa Mitra.</span>
        </div>
      </div>
    </footer>
  );
}
