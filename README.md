<div align="center">

![DesaLink Logo](./public/logo-desalink.jpg)

# DesaLink

**Platform Digital Manajemen Sampah & Iuran Kebersihan Desa Berbasis Multi-Tenant (B2B2C)**

[![React](https://img.shields.io/badge/React-TypeScript-0F3D2E?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-Bundler-10B981?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Styling-0F3D2E?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-10B981?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Midtrans](https://img.shields.io/badge/Midtrans-Snap_Payment-0F3D2E?style=flat-square)](https://midtrans.com/)
[![Vercel](https://img.shields.io/badge/Vercel-Serverless_API-0F3D2E?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com/)

</div>

---

## Tentang DesaLink

**DesaLink** adalah platform manajemen layanan pengangkutan sampah dan penagihan iuran kebersihan bulanan berbasis web dengan arsitektur **multi-tenant B2B2C**. Sistem ini dirancang khusus untuk menghubungkan **Pemerintah Desa / BUMDes**, **Petugas Lapangan**, dan **Warga** dalam satu ekosistem digital yang transparan, terstruktur, dan mudah digunakan di perangkat desktop maupun seluler.

### Permasalahan yang Diselesaikan
- **Menggantikan pencatatan manual berbasis kertas** menjadi penagihan digital *real-time* yang otomatis tercatat dan mudah diaudit.
- **Pemetaan rumah warga berbasis GPS** menggunakan peta interaktif agar petugas lapangan mudah menemukan rute dan titik lokasi pengangkutan.
- **Transparansi layanan pengangkutan sampah** dengan riwayat status pengangkutan (`Diangkut` / `Terlewat`) yang dapat dipantau langsung oleh warga dan admin desa.
- **Rekonsiliasi pembayaran tunai & non-tunai** yang menyatukan transaksi digital (Midtrans Snap) dan setoran tunai lapangan dalam satu laporan kas desa.
- **Isolasi data antar-desa (Multi-Tenant)** menggunakan PostgreSQL Row Level Security (RLS) sehingga data setiap desa mitra terjaga ketat dan tidak saling bercampur.

---

## Fitur Utama Sistem

### 1. Landing Page Publik
- Informasi layanan, keunggulan platform, alur kerja sistem, dan skema kemitraan desa.
- Daftar desa mitra aktif yang telah tergabung bersama DesaLink.
- Formulir pendaftaran pengajuan kemitraan bagi desa baru serta tautan portal masuk sesuai peran.

### 2. Super Admin (Pengelola Platform)
- Manajemen data desa mitra beserta status operasionalnya.
- Pemantauan langganan & penagihan kemitraan desa (aktivasi awal dan langganan bulanan), penerbitan tagihan, pengingat WhatsApp, konfirmasi lunas manual, serta kontrol status `Aktif` / `Suspended`.
- Peninjauan dan persetujuan pengajuan kemitraan desa baru dari halaman publik.
- Pengelolaan akses & fitur reset kata sandi untuk akun Admin Desa.

### 3. Admin Desa (Pemerintah Desa / BUMDes)
- Verifikasi pendaftaran warga baru beserta pemeriksaan titik koordinat lokasi rumah.
- Manajemen kategori tarif iuran lokal desa (tambah, ubah nominal/biaya admin, aktif/nonaktifkan, hapus) yang otomatis tersinkronisasi dengan penerbitan tagihan bulanan.
- Penjadwalan rute dan penugasan petugas pengangkut sampah per wilayah/RT/RW.
- Penerbitan tagihan bulanan otomatis untuk seluruh warga aktif serta penyesuaian nominal tagihan individual yang belum lunas (disertai catatan penyesuaian).
- Pemantauan laporan pemasukan kas desa (perbandingan online vs tunai), daftar tunggakan, log pengangkutan, serta ekspor laporan ke CSV dan cetak.
- Pengelolaan langganan kemitraan desa, cetak kuitansi SPJ, serta fitur reset kata sandi untuk akun Warga dan Petugas di wilayah desanya.

### 4. Petugas Lapangan
- Peta interaktif lokasi rumah pelanggan berbasis **Leaflet & OpenStreetMap** lengkap dengan indikator warna status tagihan/pengangkutan dan tautan navigasi Google Maps.
- Pencatatan status pengangkutan harian di lapangan (`Diangkut` atau `Terlewat` beserta catatan kendala).
- Pencatatan pembayaran iuran secara tunai langsung di lapangan yang otomatis memperbarui status tagihan warga menjadi `Lunas`.
- Halaman rekap setoran harian untuk memudahkan serah terima uang tunai ke Admin Desa.

### 5. Warga (Pelanggan)
- Dasbor mandiri responsif (desktop & mobile) menampilkan ringkasan status layanan, jadwal pengangkutan berikutnya, informasi petugas yang bertugas, serta titik lokasi rumah.
- Pemantauan status tagihan bulanan dengan notifikasi pengingat menjelang jatuh tempo (`Segera Jatuh Tempo`) dan keterlambatan (`Menunggak`).
- Pembayaran iuran digital secara langsung melalui **Midtrans Snap** (mendukung **QRIS**, **Virtual Account**, dan **E-Wallet**) serta tampilan invoice/kuitansi digital siap cetak.
- Riwayat lengkap pengangkutan sampah, riwayat pembayaran, pengelolaan profil, serta fitur ganti kata sandi mandiri.

---

## Teknologi yang Digunakan

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, Lucide Icons, Leaflet & OpenStreetMap |
| **Backend & Database** | Supabase (PostgreSQL, Supabase Auth, Row Level Security / RLS), Vercel Serverless Functions (`/api`) |
| **Payment Gateway** | Midtrans Snap (mendukung mode Sandbox & Production) |

---

## Struktur Direktori

```text
desalink/
├── public/                        # Aset statis publik (logo resmi, favicon, gambar latar)
│   ├── logo-desalink.jpg
│   ├── logo-desalink.svg
│   └── favicon.svg
├── api/                           # Vercel Serverless Functions (server-side only)
│   ├── create-payment.ts          # Pembuatan transaksi Midtrans Snap untuk tagihan warga
│   ├── create-village-payment.ts  # Pembuatan transaksi Midtrans Snap untuk tagihan desa mitra
│   ├── payment-webhook.ts         # Webhook notifikasi pembayaran Midtrans
│   ├── midtrans-webhook.ts        # Alias endpoint webhook Midtrans
│   ├── verify-payment.ts          # Verifikasi status pembayaran warga
│   ├── verify-village-payment.ts  # Verifikasi status pembayaran desa mitra
│   ├── manage-user.ts             # Pembuatan/manajemen akun pengguna berbasis peran
│   └── reset-password.ts          # Reset kata sandi berjenjang dengan validasi RLS/peran
├── src/
│   ├── components/                # Komponen UI reusable (Logo, Peta, Modal Invoice, Layout, dsb.)
│   │   ├── landing/               # Komponen halaman utama publik (Navbar, Hero, Fitur, dsb.)
│   │   └── layouts/               # Kerangka navigasi & sidebar per peran
│   ├── context/                   # React Context (AuthContext & ToastContext)
│   ├── lib/                       # Inisialisasi klien Supabase & utilitas format Rupiah/tanggal
│   ├── pages/                     # Halaman aplikasi berdasarkan peran
│   │   ├── superadmin/            # Dasbor & manajemen langganan Super Admin
│   │   ├── admin/                 # Dasbor Admin Desa, tagihan, tarif, laporan & langganan desa
│   │   ├── petugas/               # Antarmuka peta & operasional Petugas Lapangan
│   │   └── warga/                 # Dasbor beranda, riwayat, dan profil Warga
│   ├── services/                  # Lapisan kueri & mutasi data ke Supabase dan API Serverless
│   └── types/                     # Definisi tipe TypeScript untuk skema database
├── supabase/                      # Skrip SQL skema database, RLS, dan migrasi
│   ├── schema.sql                 # Skema inti tabel, view, fungsi helper, dan kebijakan RLS
│   ├── supabase_village_billing.sql   # Migrasi sistem langganan & invoice B2B desa mitra
│   ├── supabase_tariff_management.sql # Migrasi pengelolaan kategori tarif & penyesuaian tagihan
│   └── seed.sql                   # Contoh struktur data awal (opsional untuk pengembangan)
├── index.html                     # Entry HTML & pemuatan script Midtrans Snap
├── vercel.json                    # Konfigurasi routing SPA dan Serverless API Vercel
└── package.json                   # Daftar dependensi dan skrip NPM
```

---

## Panduan Instalasi Lokal

### Prasyarat
- **Node.js** versi 20 atau lebih baru & **npm**
- Akun & proyek **Supabase** (PostgreSQL + Auth)
- Akun **Midtrans** (Sandbox untuk pengembangan atau Production untuk live)
- **Vercel CLI** (opsional namun disarankan untuk menjalankan endpoint `/api/*` secara lokal)

### Langkah-Langkah Instalasi

1. **Clone repositori**
   ```bash
   git clone https://github.com/username/desalink.git
   cd desalink
   ```

2. **Instal seluruh dependensi**
   ```bash
   npm install
   ```

3. **Konfigurasi Environment Variables**

   Salin file `.env.example` menjadi `.env.local`:
   ```bash
   cp .env.example .env.local
   ```

   Lalu isi `.env.local` dengan konfigurasi proyek Supabase dan Midtrans milik Anda sendiri:
   ```env
   # Konfigurasi Frontend (Vite)
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   VITE_MIDTRANS_CLIENT_KEY=your_midtrans_client_key
   VITE_MIDTRANS_IS_PRODUCTION=false
   VITE_APP_URL=http://localhost:3000

   # Konfigurasi Backend Serverless (JANGAN pernah diekspos ke frontend/publik)
   SUPABASE_URL=https://your-project-id.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
   MIDTRANS_SERVER_KEY=your_midtrans_server_key
   MIDTRANS_IS_PRODUCTION=false
   ```

   > **Catatan Keamanan:** Jangan pernah mengunggah file `.env.local`, `SUPABASE_SERVICE_ROLE_KEY`, maupun `MIDTRANS_SERVER_KEY` ke repositori publik.

4. **Migrasi Database di Supabase**

   Buka **Supabase Dashboard → SQL Editor**, lalu jalankan skrip SQL berikut secara berurutan:
   1. `supabase/schema.sql` — membuat seluruh tabel inti, view `bills_with_status`, fungsi helper, dan kebijakan RLS multi-tenant.
   2. `supabase/supabase_village_billing.sql` — menambahkan tabel `village_invoices` dan kolom status langganan B2B desa mitra.
   3. `supabase/supabase_tariff_management.sql` — melengkapi kolom pengelolaan tarif iuran warga dan catatan penyesuaian tagihan.

5. **Jalankan Server Pengembangan Lokal**

   - Untuk menjalankan antarmuka frontend saja (Vite):
     ```bash
     npm run dev
     ```
   - Untuk menjalankan frontend sekaligus Serverless API (`/api/*` termasuk Midtrans Snap & reset sandi):
     ```bash
     npx vercel dev
     ```

   Aplikasi akan dapat diakses melalui browser di alamat lokal yang ditampilkan pada terminal (default `http://localhost:5173` untuk Vite atau `http://localhost:3000` untuk Vercel Dev).

---

## Tim Penyusun

| Nama Lengkap | NIM |
| :--- | :--- |
| **YESA ANGGIT PRAYUGO** | `23215053` |
| **NABE'ELA AYU NING TYAZ ZAHRA** | `23215052` |
