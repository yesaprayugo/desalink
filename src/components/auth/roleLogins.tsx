import React from 'react';
import { Building2, Globe, Home, Truck } from 'lucide-react';
import type { UserRole } from '../../types/database';

export interface RoleLogin {
  role: UserRole;
  label: string;
  description: string;
  loginPath: string;
  icon: React.ReactNode;
  iconClass: string;
}

/** Sumber tunggal nama, ikon, warna, dan alamat login tiap peran. */
export const ROLE_LOGINS: RoleLogin[] = [
  {
    role: 'warga',
    label: 'Warga',
    description: 'Lihat dan bayar tagihan iuran, pantau jadwal pengangkutan sampah.',
    loginPath: '/login',
    icon: <Home className="h-5 w-5" />,
    iconClass: 'bg-emerald/15 text-primary',
  },
  {
    role: 'admin_desa',
    label: 'Admin Desa',
    description: 'Kelola warga, petugas, tarif, tagihan, dan laporan kas desa.',
    loginPath: '/admin/login',
    icon: <Building2 className="h-5 w-5" />,
    iconClass: 'bg-surface-muted text-primary',
  },
  {
    role: 'petugas',
    label: 'Petugas',
    description: 'Buka peta rumah, catat pengangkutan dan iuran tunai.',
    loginPath: '/petugas/login',
    icon: <Truck className="h-5 w-5" />,
    iconClass: 'bg-lime/40 text-on-lime',
  },
  {
    role: 'super_admin',
    label: 'Super Admin',
    description: 'Kelola desa mitra, langganan, dan akun Admin Desa.',
    loginPath: '/super-admin/login',
    icon: <Globe className="h-5 w-5" />,
    iconClass: 'bg-primary text-lime',
  },
];

export function getRoleLogin(role: UserRole): RoleLogin {
  return ROLE_LOGINS.find((item) => item.role === role) ?? ROLE_LOGINS[0];
}
