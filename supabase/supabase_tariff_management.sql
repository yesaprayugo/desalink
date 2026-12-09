-- ============================================================================
-- MIGRASI PENGATURAN TARIF IURAN WARGA & PENYESUAIAN TAGIHAN - DESALINK
-- Jalankan seluruh isi file ini di tab baru Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Lengkapi kolom pada tabel public.tariffs
ALTER TABLE public.tariffs
  ADD COLUMN IF NOT EXISTS admin_fee INTEGER NOT NULL DEFAULT 500 CHECK (admin_fee >= 0),
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

-- 2. Tambahkan kolom catatan penyesuaian nominal pada public.bills
ALTER TABLE public.bills
  ADD COLUMN IF NOT EXISTS adjustment_note TEXT;

-- 3. Buat ulang view public.bills_with_status agar kolom adjustment_note ikut terbaca
DROP VIEW IF EXISTS public.bills_with_status;

CREATE VIEW public.bills_with_status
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

GRANT ALL ON public.bills_with_status TO service_role;
GRANT SELECT ON public.bills_with_status TO authenticated;

-- 4. Pastikan kebijakan RLS multi-desa untuk public.tariffs aktif & ketat per village_id
ALTER TABLE public.tariffs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Pengguna desa membaca tarif desanya" ON public.tariffs;
CREATE POLICY "Pengguna desa membaca tarif desanya" ON public.tariffs
  FOR SELECT USING (
    village_id = public.get_my_village_id()
    OR public.get_my_role() = 'super_admin'
  );

DROP POLICY IF EXISTS "Admin Desa mengelola tarif desanya" ON public.tariffs;
CREATE POLICY "Admin Desa mengelola tarif desanya" ON public.tariffs
  FOR ALL USING (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'admin_desa'
  )
  WITH CHECK (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'admin_desa'
  );

GRANT ALL ON public.tariffs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tariffs TO authenticated;
