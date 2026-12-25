import type { UserRole } from '../types/database';

export interface DemoAccount {
  role: UserRole;
  accountName: string;
  email: string;
  password: string;
}

/**
 * Akun demo resmi yang terhubung dengan data seeder di `supabase/seed.sql`.
 * Seluruh akun menggunakan autentikasi Supabase Auth dan validasi role standar.
 */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: 'super_admin',
    accountName: 'Super Admin DesaLink',
    email: 'superadmin@desalink.id',
    password: 'Password123!',
  },
  {
    role: 'admin_desa',
    accountName: 'Ahmad Fauzi',
    email: 'admin.kalisapu@desalink.id',
    password: 'Password123!',
  },
  {
    role: 'petugas',
    accountName: 'Slamet Riyadi',
    email: 'petugas.kalisapu@desalink.id',
    password: 'Password123!',
  },
  {
    role: 'warga',
    accountName: 'Sari Wulandari',
    email: 'warga.kalisapu@desalink.id',
    password: 'Password123!',
  },
];
