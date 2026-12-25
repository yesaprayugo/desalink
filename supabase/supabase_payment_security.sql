-- ============================================================================
-- MIGRASI KEAMANAN PEMBAYARAN & RLS - DESALINK
-- Jalankan di Supabase Dashboard -> SQL Editor SEBELUM men-deploy kode yang
-- memakai fungsi di bawah (idempoten / aman diulang).
--
-- 1. Pembayaran tunai hanya lewat fungsi record_cash_payment (atomik).
-- 2. Pembayaran online dicatat atomik lewat record_online_payment, termasuk
--    uang yang masuk setelah tagihan lunas (kelebihan bayar).
-- 3. Petugas tidak lagi dapat mengubah tabel bills secara langsung.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. CABUT AKSES TULIS LANGSUNG
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Petugas memperbarui status lunas saat bayar tunai" ON public.bills;
DROP POLICY IF EXISTS "Petugas dan Admin mencatat pembayaran tunai" ON public.payments;

REVOKE INSERT, UPDATE, DELETE ON public.payments FROM anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. SATU PEMBAYARAN TUNAI PER TAGIHAN
-- ----------------------------------------------------------------------------
-- Data ganda lama tidak dihapus otomatis dan tidak menggagalkan migrasi:
-- fungsi di bawah tetap mencegah duplikat baru.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.payments WHERE method = 'cash' GROUP BY bill_id HAVING count(*) > 1
  ) THEN
    RAISE WARNING 'Ada tagihan dengan lebih dari satu pembayaran tunai. Periksa data tersebut, lalu jalankan ulang file ini agar indeks unik dibuat.';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_cash_per_bill
      ON public.payments(bill_id) WHERE method = 'cash';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. PENCATATAN TUNAI (Petugas / Admin Desa)
-- ----------------------------------------------------------------------------
-- p_expected_amount adalah nominal yang dilihat pencatat di layar. Nominal yang
-- disimpan selalu berasal dari tabel bills.
CREATE OR REPLACE FUNCTION public.record_cash_payment(
  p_bill_id UUID,
  p_expected_amount INTEGER
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_bill public.bills;
  v_payment public.payments;
BEGIN
  -- Kunci baris tagihan agar pencatatan bersamaan diproses bergantian
  SELECT * INTO v_bill
  FROM public.bills
  WHERE id = p_bill_id
    AND village_id = public.get_my_village_id()
    AND public.get_my_role() IN ('admin_desa', 'petugas')
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tagihan tidak ditemukan atau Anda tidak memiliki akses.'
      USING ERRCODE = '42501';
  END IF;

  IF v_bill.status <> 'unpaid' THEN
    RAISE EXCEPTION 'Tagihan ini sudah lunas. Muat ulang data sebelum menerima uang.';
  END IF;

  IF p_expected_amount IS DISTINCT FROM v_bill.amount THEN
    RAISE EXCEPTION 'Nominal tagihan telah berubah. Muat ulang data lalu coba lagi.';
  END IF;

  INSERT INTO public.payments (
    village_id, bill_id, method, amount, admin_fee, transaction_code, recorded_by
  )
  VALUES (
    v_bill.village_id,
    v_bill.id,
    'cash',
    v_bill.amount,
    0,
    'DSL-CASH-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 12)),
    auth.uid()
  )
  RETURNING * INTO v_payment;

  UPDATE public.bills SET status = 'paid' WHERE id = v_bill.id;

  RETURN v_payment;
END;
$$;

REVOKE ALL ON FUNCTION public.record_cash_payment(UUID, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_cash_payment(UUID, INTEGER) TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. PENCATATAN ONLINE (khusus server / service_role)
-- ----------------------------------------------------------------------------
-- Hasil: { "outcome": "recorded" | "duplicate" | "excess" | "not_found", "bill_id": ... }
-- "excess" = uang diterima dan dicatat, tetapi tagihan sudah punya pembayaran lain.
CREATE OR REPLACE FUNCTION public.record_online_payment(
  p_bill_id UUID,
  p_order_id TEXT,
  p_gross_amount INTEGER DEFAULT NULL,
  p_admin_fee INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_bill public.bills;
  v_existing_bill_id UUID;
  v_fee INTEGER;
  v_amount INTEGER;
  v_excess BOOLEAN;
BEGIN
  SELECT * INTO v_bill FROM public.bills WHERE id = p_bill_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('outcome', 'not_found');
  END IF;

  -- Notifikasi berulang untuk order yang sama tidak dicatat dua kali
  SELECT bill_id INTO v_existing_bill_id
  FROM public.payments WHERE transaction_code = p_order_id;
  IF FOUND THEN
    UPDATE public.bills SET status = 'paid'
    WHERE id = v_existing_bill_id AND status <> 'paid';
    RETURN jsonb_build_object('outcome', 'duplicate', 'bill_id', v_existing_bill_id);
  END IF;

  v_excess := EXISTS (SELECT 1 FROM public.payments WHERE bill_id = v_bill.id);
  v_fee := COALESCE(p_admin_fee, GREATEST(500, ceil(v_bill.amount * 0.007)::INTEGER));
  -- Catat uang yang benar-benar diterima, bukan nominal tagihan saat ini
  v_amount := CASE
    WHEN p_gross_amount >= v_fee THEN p_gross_amount - v_fee
    ELSE v_bill.amount
  END;

  INSERT INTO public.payments (
    village_id, bill_id, method, amount, admin_fee, transaction_code, recorded_by
  )
  VALUES (v_bill.village_id, v_bill.id, 'online', v_amount, v_fee, p_order_id, NULL);

  UPDATE public.bills SET status = 'paid' WHERE id = v_bill.id AND status <> 'paid';

  RETURN jsonb_build_object(
    'outcome', CASE WHEN v_excess THEN 'excess' ELSE 'recorded' END,
    'bill_id', v_bill.id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_online_payment(UUID, TEXT, INTEGER, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_online_payment(UUID, TEXT, INTEGER, INTEGER)
  TO service_role;

COMMIT;
