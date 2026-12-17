import type { UserRole } from '../types/database';

export interface DemoAccount {
  role: UserRole;
  buttonLabel: string;
  roleBadge: string;
  accountName: string;
  email: string;
  password: string;
  loginPath: string;
  dashboardPath: string;
  welcomeTitle: string;
  welcomeMessage: (fullName: string) => string;
}

/**
 * Akun demo resmi yang terhubung dengan data seeder di `supabase/seed.sql`.
 * Seluruh akun menggunakan autentikasi Supabase Auth dan validasi role standar.
 */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: 'super_admin',
    buttonLabel: 'Login sebagai Super Admin',
    roleBadge: 'Platform',
    accountName: 'Super Admin DesaLink',
    email: 'superadmin@desalink.id',
    password: 'Password123!',
    loginPath: '/super-admin/login',
    dashboardPath: '/super-admin',
    welcomeTitle: 'Berhasil masuk Super Admin',
    welcomeMessage: (fullName) => `Selamat datang, ${fullName}.`,
  },
  {
    role: 'admin_desa',
    buttonLabel: 'Login sebagai Admin Desa',
    roleBadge: 'Desa Kalisapu',
    accountName: 'Ahmad Fauzi',
    email: 'admin.kalisapu@desalink.id',
    password: 'Password123!',
    loginPath: '/admin/login',
    dashboardPath: '/admin',
    welcomeTitle: 'Berhasil masuk Admin Desa',
    welcomeMessage: (fullName) => `Selamat datang, ${fullName}.`,
  },
  {
    role: 'petugas',
    buttonLabel: 'Login sebagai Petugas',
    roleBadge: 'Lapangan',
    accountName: 'Slamet Riyadi',
    email: 'petugas.kalisapu@desalink.id',
    password: 'Password123!',
    loginPath: '/petugas/login',
    dashboardPath: '/petugas',
    welcomeTitle: 'Berhasil masuk Petugas',
    welcomeMessage: (fullName) => `Selamat bertugas, ${fullName}.`,
  },
  {
    role: 'warga',
    buttonLabel: 'Login sebagai Warga',
    roleBadge: 'Pelanggan',
    accountName: 'Sari Wulandari',
    email: 'warga.kalisapu@desalink.id',
    password: 'Password123!',
    loginPath: '/login',
    dashboardPath: '/warga',
    welcomeTitle: 'Berhasil masuk',
    welcomeMessage: (fullName) => `Selamat datang di aplikasi warga DesaLink, ${fullName}.`,
  },
];
