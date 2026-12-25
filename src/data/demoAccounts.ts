import type { UserRole } from '../types/database';

export interface DemoAccount {
  id: string;
  role: UserRole;
  label: string;
  accountName: string;
  areaLabel: string;
  statusHint?: string;
  email: string;
  password: string;
  loginPath: string;
  dashboardPath: string;
  welcomeTitle: string;
  welcomeMessage: (fullName: string) => string;
}

export interface DemoRoleGroup {
  role: UserRole;
  title: string;
  subtitle: string;
  badgeText: string;
  accounts: DemoAccount[];
}

const DEFAULT_DEMO_PASSWORD = 'Password123!';

/**
 * Daftar akun demo terstruktur berdasarkan peran & wilayah desa.
 * Seluruh akun terdaftar di `supabase/seed.sql` untuk pengujian autentikasi riil Supabase.
 */
export const DEMO_ROLE_GROUPS: DemoRoleGroup[] = [
  {
    role: 'super_admin',
    title: 'Super Admin',
    subtitle: 'Pengelola pusat seluruh desa mitra',
    badgeText: '1 Akun Utama',
    accounts: [
      {
        id: 'super-admin-main',
        role: 'super_admin',
        label: 'Super Admin DesaLink',
        accountName: 'Super Admin DesaLink',
        areaLabel: 'Pusat Platform',
        statusHint: 'Akses penuh multi-desa',
        email: 'superadmin@desalink.id',
        password: DEFAULT_DEMO_PASSWORD,
        loginPath: '/super-admin/login',
        dashboardPath: '/super-admin',
        welcomeTitle: 'Berhasil masuk Super Admin',
        welcomeMessage: (fullName) => `Selamat datang, ${fullName}.`,
      },
    ],
  },
  {
    role: 'admin_desa',
    title: 'Admin Desa',
    subtitle: 'Pilih pengelola desa mitra',
    badgeText: '3 Desa',
    accounts: [
      {
        id: 'admin-kalisapu',
        role: 'admin_desa',
        label: 'Admin Desa Kalisapu',
        accountName: 'Ahmad Fauzi',
        areaLabel: 'Kec. Slawi, Kab. Tegal',
        statusHint: 'Aktif • Data lengkap',
        email: 'admin.kalisapu@desalink.id',
        password: DEFAULT_DEMO_PASSWORD,
        loginPath: '/admin/login',
        dashboardPath: '/admin',
        welcomeTitle: 'Berhasil masuk Admin Desa',
        welcomeMessage: (fullName) => `Selamat datang, ${fullName} (Desa Kalisapu).`,
      },
      {
        id: 'admin-procot',
        role: 'admin_desa',
        label: 'Admin Desa Procot',
        accountName: 'Rina Kusuma',
        areaLabel: 'Kec. Slawi, Kab. Tegal',
        statusHint: 'Aktif • BUMDes Procot',
        email: 'admin.procot@desalink.id',
        password: DEFAULT_DEMO_PASSWORD,
        loginPath: '/admin/login',
        dashboardPath: '/admin',
        welcomeTitle: 'Berhasil masuk Admin Desa',
        welcomeMessage: (fullName) => `Selamat datang, ${fullName} (Desa Procot).`,
      },
      {
        id: 'admin-dukuhwaru',
        role: 'admin_desa',
        label: 'Admin Desa Dukuhwaru',
        accountName: 'Hendra Wijaya',
        areaLabel: 'Kec. Dukuhwaru, Kab. Tegal',
        statusHint: 'Aktif • Zona Dukuhwaru',
        email: 'admin.dukuhwaru@desalink.id',
        password: DEFAULT_DEMO_PASSWORD,
        loginPath: '/admin/login',
        dashboardPath: '/admin',
        welcomeTitle: 'Berhasil masuk Admin Desa',
        welcomeMessage: (fullName) => `Selamat datang, ${fullName} (Desa Dukuhwaru).`,
      },
    ],
  },
  {
    role: 'petugas',
    title: 'Petugas Lapangan',
    subtitle: 'Pilih petugas berdasarkan wilayah tugas',
    badgeText: '3 Wilayah',
    accounts: [
      {
        id: 'petugas-kalisapu',
        role: 'petugas',
        label: 'Petugas Kalisapu',
        accountName: 'Slamet Riyadi',
        areaLabel: 'Wilayah: Blok Melati & Flamboyan',
        statusHint: 'Rute Kalisapu',
        email: 'petugas.kalisapu@desalink.id',
        password: DEFAULT_DEMO_PASSWORD,
        loginPath: '/petugas/login',
        dashboardPath: '/petugas',
        welcomeTitle: 'Berhasil masuk Petugas',
        welcomeMessage: (fullName) => `Selamat bertugas di Desa Kalisapu, ${fullName}.`,
      },
      {
        id: 'petugas-procot',
        role: 'petugas',
        label: 'Petugas Procot',
        accountName: 'Agus Setiawan',
        areaLabel: 'Wilayah: RW 01–04 Desa Procot',
        statusHint: 'Rute Procot',
        email: 'petugas.procot@desalink.id',
        password: DEFAULT_DEMO_PASSWORD,
        loginPath: '/petugas/login',
        dashboardPath: '/petugas',
        welcomeTitle: 'Berhasil masuk Petugas',
        welcomeMessage: (fullName) => `Selamat bertugas di Desa Procot, ${fullName}.`,
      },
      {
        id: 'petugas-dukuhwaru',
        role: 'petugas',
        label: 'Petugas Dukuhwaru',
        accountName: 'Bambang Sutrisno',
        areaLabel: 'Wilayah: Zona Utara Dukuhwaru',
        statusHint: 'Rute Dukuhwaru',
        email: 'petugas.dukuhwaru@desalink.id',
        password: DEFAULT_DEMO_PASSWORD,
        loginPath: '/petugas/login',
        dashboardPath: '/petugas',
        welcomeTitle: 'Berhasil masuk Petugas',
        welcomeMessage: (fullName) => `Selamat bertugas di Desa Dukuhwaru, ${fullName}.`,
      },
    ],
  },
  {
    role: 'warga',
    title: 'Warga / Pelanggan',
    subtitle: 'Simulasi profil & tagihan warga berbeda',
    badgeText: '3 Simulasi',
    accounts: [
      {
        id: 'warga-kalisapu-01',
        role: 'warga',
        label: 'Warga Kalisapu 01',
        accountName: 'Sari Wulandari',
        areaLabel: 'Jl. Melati No. 14 · Desa Kalisapu',
        statusHint: 'Tagihan Segera Jatuh Tempo',
        email: 'warga.kalisapu@desalink.id',
        password: DEFAULT_DEMO_PASSWORD,
        loginPath: '/login',
        dashboardPath: '/warga',
        welcomeTitle: 'Berhasil masuk',
        welcomeMessage: (fullName) => `Selamat datang di aplikasi warga DesaLink, ${fullName}.`,
      },
      {
        id: 'warga-kalisapu-02',
        role: 'warga',
        label: 'Warga Kalisapu 02',
        accountName: 'Budi Santoso',
        areaLabel: 'Jl. Anggrek No. 05 · Desa Kalisapu',
        statusHint: 'Simulasi Tagihan Lunas',
        email: 'warga2.kalisapu@desalink.id',
        password: DEFAULT_DEMO_PASSWORD,
        loginPath: '/login',
        dashboardPath: '/warga',
        welcomeTitle: 'Berhasil masuk',
        welcomeMessage: (fullName) => `Selamat datang di aplikasi warga DesaLink, ${fullName}.`,
      },
      {
        id: 'warga-procot',
        role: 'warga',
        label: 'Warga Procot',
        accountName: 'Dewi Lestari',
        areaLabel: 'Jl. Diponegoro No. 22 · Desa Procot',
        statusHint: 'Tagihan Belum Lunas',
        email: 'warga.procot@desalink.id',
        password: DEFAULT_DEMO_PASSWORD,
        loginPath: '/login',
        dashboardPath: '/warga',
        welcomeTitle: 'Berhasil masuk',
        welcomeMessage: (fullName) => `Selamat datang di aplikasi warga DesaLink, ${fullName}.`,
      },
    ],
  },
];

export const DEMO_ACCOUNTS: DemoAccount[] = DEMO_ROLE_GROUPS.flatMap((group) => group.accounts);
