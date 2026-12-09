-- ============================================================================
-- Skema Database PostgreSQL & Row Level Security (RLS) — Desalink
-- Platform Pengelolaan Layanan Pengangkutan Sampah Multi-Desa
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABEL INTI (9 TABEL RELASIONAL)
-- ----------------------------------------------------------------------------

-- Daftar desa mitra beserta status langganan platform
CREATE TABLE IF NOT EXISTS public.villages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  district TEXT,
  subscription_status TEXT NOT NULL DEFAULT 'active'
    CHECK (subscription_status IN ('active', 'inactive', 'trial')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Pengajuan kemitraan desa baru dari halaman publik /daftar-mitra
CREATE TABLE IF NOT EXISTS public.partner_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_name TEXT NOT NULL,
  district TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'contacted', 'approved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Profil pengguna yang terhubung 1-ke-1 dengan auth.users Supabase
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  village_id UUID REFERENCES public.villages(id) ON DELETE SET NULL,
  role TEXT NOT NULL
    CHECK (role IN ('super_admin', 'admin_desa', 'petugas', 'warga')),
  full_name TEXT NOT NULL,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Kategori tarif iuran sampah per desa
CREATE TABLE IF NOT EXISTS public.tariffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES public.villages(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Data pelanggan/warga beserta alamat, RT/RW, koordinat peta rumah, dan status verifikasi
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  village_id UUID NOT NULL REFERENCES public.villages(id) ON DELETE CASCADE,
  tariff_id UUID REFERENCES public.tariffs(id) ON DELETE SET NULL,
  address TEXT NOT NULL,
  rt_rw TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Jadwal pengangkutan sampah rutin per area RT/RW dan petugas
CREATE TABLE IF NOT EXISTS public.schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES public.villages(id) ON DELETE CASCADE,
  petugas_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  area_name TEXT NOT NULL,
  day_of_week TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tagihan iuran bulanan pelanggan dengan nomor invoice unik & tanggal jatuh tempo
CREATE TABLE IF NOT EXISTS public.bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES public.villages(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  invoice_number TEXT UNIQUE NOT NULL,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 0),
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (status IN ('unpaid', 'paid')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (customer_id, month, year)
);

-- Catatan pembayaran iuran (Online Midtrans atau Tunai via Petugas/Admin Desa)
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES public.villages(id) ON DELETE CASCADE,
  bill_id UUID NOT NULL REFERENCES public.bills(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('cash', 'online')),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  admin_fee INTEGER NOT NULL DEFAULT 0 CHECK (admin_fee >= 0),
  transaction_code TEXT UNIQUE NOT NULL,
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Log pengangkutan sampah harian oleh petugas lapangan
CREATE TABLE IF NOT EXISTS public.pickups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES public.villages(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  petugas_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  pickup_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'picked_up'
    CHECK (status IN ('picked_up', 'skipped')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indeks performa kueri multi-desa
CREATE INDEX IF NOT EXISTS idx_profiles_village_role ON public.profiles(village_id, role);
CREATE INDEX IF NOT EXISTS idx_customers_village_status ON public.customers(village_id, status);
CREATE INDEX IF NOT EXISTS idx_bills_village_period ON public.bills(village_id, year, month);
CREATE INDEX IF NOT EXISTS idx_bills_customer ON public.bills(customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_village_paid_at ON public.payments(village_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_pickups_village_date ON public.pickups(village_id, pickup_date DESC);

-- ----------------------------------------------------------------------------
-- 2. VIEW OTOMATIS STATUS INVOICE & JATUH TEMPO
-- ----------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.bills_with_status
WITH (security_invoker = true) AS
SELECT
  b.*,
  CASE
    WHEN b.status = 'paid' THEN 'paid'
    WHEN CURRENT_DATE > b.due_date THEN 'overdue'
    WHEN CURRENT_DATE >= (b.due_date - INTERVAL '3 days')::date THEN 'due_soon'
    ELSE 'unpaid'
  END AS billing_state,
  (b.due_date - CURRENT_DATE) AS days_until_due
FROM public.bills b;

-- ----------------------------------------------------------------------------
-- 3. FUNGSI HELPER PERAN & DESA PENGGUNA SAAT INI
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION public.get_my_village_id()
RETURNS UUID AS $$
  SELECT village_id FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- ----------------------------------------------------------------------------
-- 4. AKTIVASI ROW LEVEL SECURITY (RLS) & HAK AKSES ROLE DI SEMUA TABEL
-- ----------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT, INSERT ON public.partner_inquiries TO anon;
GRANT SELECT ON public.villages TO anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;

ALTER TABLE public.villages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tariffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickups ENABLE ROW LEVEL SECURITY;

-- Kebijakan: villages
CREATE POLICY "Publik melihat desa aktif" ON public.villages
  FOR SELECT USING (
    subscription_status = 'active'
    OR id = public.get_my_village_id()
    OR public.get_my_role() = 'super_admin'
  );

CREATE POLICY "Super Admin mengelola desa" ON public.villages
  FOR ALL USING (public.get_my_role() = 'super_admin')
  WITH CHECK (public.get_my_role() = 'super_admin');

-- Kebijakan: partner_inquiries
CREATE POLICY "Publik mengirim pengajuan mitra" ON public.partner_inquiries
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Super Admin mengelola pengajuan mitra" ON public.partner_inquiries
  FOR ALL USING (public.get_my_role() = 'super_admin')
  WITH CHECK (public.get_my_role() = 'super_admin');

-- Kebijakan: profiles
CREATE POLICY "Pengguna melihat profil sendiri" ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "Pengguna memperbarui profil sendiri" ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = public.get_my_role()
    AND village_id IS NOT DISTINCT FROM public.get_my_village_id()
  );

CREATE POLICY "Pengelola desa melihat profil desanya" ON public.profiles
  FOR SELECT USING (
    village_id = public.get_my_village_id()
    AND public.get_my_role() IN ('admin_desa', 'petugas')
  );

CREATE POLICY "Warga melihat profil petugas desanya" ON public.profiles
  FOR SELECT USING (
    village_id = public.get_my_village_id()
    AND role = 'petugas'
  );

CREATE POLICY "Super Admin mengelola semua profil" ON public.profiles
  FOR ALL USING (public.get_my_role() = 'super_admin')
  WITH CHECK (public.get_my_role() = 'super_admin');

CREATE POLICY "Warga membuat profil sendiri saat daftar" ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid() AND role = 'warga');

-- Kebijakan: tariffs
CREATE POLICY "Pengguna desa membaca tarif desanya" ON public.tariffs
  FOR SELECT USING (
    village_id = public.get_my_village_id()
    OR public.get_my_role() = 'super_admin'
  );

CREATE POLICY "Admin Desa mengelola tarif desanya" ON public.tariffs
  FOR ALL USING (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'admin_desa'
  )
  WITH CHECK (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'admin_desa'
  );

-- Kebijakan: schedules
CREATE POLICY "Pengguna desa membaca jadwal desanya" ON public.schedules
  FOR SELECT USING (
    village_id = public.get_my_village_id()
    OR public.get_my_role() = 'super_admin'
  );

CREATE POLICY "Admin Desa mengelola jadwal desanya" ON public.schedules
  FOR ALL USING (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'admin_desa'
  )
  WITH CHECK (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'admin_desa'
  );

-- Kebijakan: customers
CREATE POLICY "Warga melihat data pelanggan sendiri" ON public.customers
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Warga mendaftar pelanggan dengan status pending" ON public.customers
  FOR INSERT WITH CHECK (user_id = auth.uid() AND status = 'pending');

CREATE POLICY "Pengelola desa melihat pelanggan desanya" ON public.customers
  FOR SELECT USING (
    village_id = public.get_my_village_id()
    AND public.get_my_role() IN ('admin_desa', 'petugas')
  );

CREATE POLICY "Super Admin melihat semua pelanggan" ON public.customers
  FOR SELECT USING (public.get_my_role() = 'super_admin');

CREATE POLICY "Admin Desa mengelola pelanggan desanya" ON public.customers
  FOR ALL USING (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'admin_desa'
  )
  WITH CHECK (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'admin_desa'
  );

-- Kebijakan: bills
CREATE POLICY "Warga melihat tagihan sendiri" ON public.bills
  FOR SELECT USING (
    customer_id IN (SELECT id FROM public.customers WHERE user_id = auth.uid())
  );

CREATE POLICY "Pengelola desa melihat tagihan desanya" ON public.bills
  FOR SELECT USING (
    village_id = public.get_my_village_id()
    AND public.get_my_role() IN ('admin_desa', 'petugas')
  );

CREATE POLICY "Admin Desa mengelola tagihan desanya" ON public.bills
  FOR ALL USING (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'admin_desa'
  )
  WITH CHECK (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'admin_desa'
  );

CREATE POLICY "Petugas memperbarui status lunas saat bayar tunai" ON public.bills
  FOR UPDATE USING (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'petugas'
  )
  WITH CHECK (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'petugas'
  );

-- Kebijakan: payments
CREATE POLICY "Warga melihat pembayaran sendiri" ON public.payments
  FOR SELECT USING (
    bill_id IN (
      SELECT id FROM public.bills
      WHERE customer_id IN (SELECT id FROM public.customers WHERE user_id = auth.uid())
    )
  );

CREATE POLICY "Pengelola desa melihat pembayaran desanya" ON public.payments
  FOR SELECT USING (
    village_id = public.get_my_village_id()
    AND public.get_my_role() IN ('admin_desa', 'petugas')
  );

CREATE POLICY "Petugas dan Admin mencatat pembayaran tunai" ON public.payments
  FOR INSERT WITH CHECK (
    village_id = public.get_my_village_id()
    AND public.get_my_role() IN ('admin_desa', 'petugas')
    AND method = 'cash'
  );

-- Kebijakan: pickups
CREATE POLICY "Warga melihat riwayat angkut sendiri" ON public.pickups
  FOR SELECT USING (
    customer_id IN (SELECT id FROM public.customers WHERE user_id = auth.uid())
  );

CREATE POLICY "Pengelola desa mengelola pengangkutan desanya" ON public.pickups
  FOR ALL USING (
    village_id = public.get_my_village_id()
    AND public.get_my_role() IN ('admin_desa', 'petugas')
  )
  WITH CHECK (
    village_id = public.get_my_village_id()
    AND public.get_my_role() IN ('admin_desa', 'petugas')
  );

-- ----------------------------------------------------------------------------
-- 5. CONTOH DATA AWAL DESA MITRA (OPSIONAL - JALANKAN JIKA DIPERLUKAN)
-- ----------------------------------------------------------------------------
-- INSERT INTO public.villages (name, district, subscription_status) VALUES
--   ('Desa Kalisapu', 'Kec. Slawi, Kab. Tegal', 'active'),
--   ('Desa Dukuhwaru', 'Kec. Dukuhwaru, Kab. Tegal', 'active'),
--   ('Kel. Mintaragen', 'Kec. Tegal Timur, Kota Tegal', 'active');
