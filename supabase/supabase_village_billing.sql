-- ============================================================================
-- MIGRASI B2B BILLING & LANGGANAN DESA MITRA — DESALINK
-- Jalankan script ini di Supabase Dashboard -> SQL Editor (Idempoten / Aman diulang)
--
-- Biaya Aktivasi Awal (Sekali Bayar) : Rp 500.000 (type = 'activation')
-- Biaya Langganan Bulanan            : Rp 250.000 / desa / bulan (type = 'monthly_subscription')
-- Prefix Midtrans Order ID           : VLG-ACT-... / VLG-SUB-...
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. PERBARUI TABEL public.villages
-- ----------------------------------------------------------------------------
ALTER TABLE public.villages
  ADD COLUMN IF NOT EXISTS activation_paid BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS pic_phone TEXT;

-- Perbarui default & constraint subscription_status agar mendukung seluruh status B2B
-- (tetap mempertahankan 'trial' & 'inactive' agar kompatibel dengan data eksisting)
ALTER TABLE public.villages
  ALTER COLUMN subscription_status SET DEFAULT 'pending_activation';

DO $$
DECLARE
  v_constraint_name TEXT;
BEGIN
  SELECT c.conname INTO v_constraint_name
  FROM pg_constraint c
  JOIN pg_class t ON c.conrelid = t.oid
  JOIN pg_namespace n ON t.relnamespace = n.oid
  WHERE n.nspname = 'public'
    AND t.relname = 'villages'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) LIKE '%subscription_status%';

  IF v_constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.villages DROP CONSTRAINT %I', v_constraint_name);
  END IF;
END $$;

ALTER TABLE public.villages
  ADD CONSTRAINT villages_subscription_status_check
  CHECK (
    subscription_status IN (
      'pending_activation',
      'active',
      'due_soon',
      'overdue',
      'suspended',
      'trial',
      'inactive'
    )
  );

-- Setel desa yang sudah berstatus 'active' sebelumnya agar memiliki activation_paid = true
-- dan masa aktif awal 30 hari jika belum memiliki subscription_expires_at
UPDATE public.villages
SET
  activation_paid = TRUE,
  subscription_expires_at = COALESCE(subscription_expires_at, NOW() + INTERVAL '30 days')
WHERE subscription_status = 'active'
  AND activation_paid = FALSE;

-- ----------------------------------------------------------------------------
-- 2. BUAT TABEL public.village_invoices (TERPISAH DARI TAGIHAN WARGA)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.village_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id UUID NOT NULL REFERENCES public.villages(id) ON DELETE CASCADE,
  invoice_number TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('activation', 'monthly_subscription')),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  billing_period TEXT,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'paid', 'expired')),
  midtrans_order_id TEXT,
  midtrans_snap_token TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_village_invoices_village_status
  ON public.village_invoices(village_id, status);
CREATE INDEX IF NOT EXISTS idx_village_invoices_order_id
  ON public.village_invoices(midtrans_order_id);
CREATE INDEX IF NOT EXISTS idx_village_invoices_period
  ON public.village_invoices(village_id, type, billing_period);

-- ----------------------------------------------------------------------------
-- 3. HAK AKSES ROLE & ROW LEVEL SECURITY (RLS) UNTUK public.village_invoices
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON public.village_invoices TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.village_invoices TO authenticated;

ALTER TABLE public.village_invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Super Admin mengelola seluruh village_invoices" ON public.village_invoices;
CREATE POLICY "Super Admin mengelola seluruh village_invoices"
  ON public.village_invoices
  FOR ALL
  USING (public.get_my_role() = 'super_admin')
  WITH CHECK (public.get_my_role() = 'super_admin');

DROP POLICY IF EXISTS "Admin Desa melihat tagihan desanya sendiri" ON public.village_invoices;
CREATE POLICY "Admin Desa melihat tagihan desanya sendiri"
  ON public.village_invoices
  FOR SELECT
  USING (
    village_id = public.get_my_village_id()
    AND public.get_my_role() = 'admin_desa'
  );

COMMIT;
