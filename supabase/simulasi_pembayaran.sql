-- ============================================================================
-- DATA SIMULASI PEMBAYARAN MIDTRANS SANDBOX - DESALINK
-- Jalankan di Supabase Dashboard -> SQL Editor. HANYA untuk pengujian/demo.
--
-- Menyiapkan satu tagihan belum lunas untuk masing-masing akun demo:
--   1. Warga      : warga.kalisapu@desalink.id  (iuran sampah)
--   2. Admin Desa : admin.kalisapu@desalink.id  (langganan bulanan Rp 250.000)
--
-- Jika masih ada tagihan belum lunas, tagihan itu yang dipakai. Setelah dibayar,
-- jalankan ulang file ini untuk mendapat tagihan uji berikutnya.
-- Tagihan buatan file ini memakai nomor invoice berawalan UJI-.
-- ============================================================================

DO $$
DECLARE
  v_customer RECORD;
  v_admin_village UUID;
  v_period DATE;
  v_code TEXT := upper(left(replace(gen_random_uuid()::text, '-', ''), 8));
BEGIN
  IF to_regprocedure('public.record_online_payment(uuid,text,integer,integer)') IS NULL THEN
    RAISE EXCEPTION 'Jalankan supabase/supabase_payment_security.sql terlebih dahulu.';
  END IF;

  -- 1. Iuran warga
  SELECT c.id, c.village_id, c.status, COALESCE(t.amount, 25000) AS amount
  INTO v_customer
  FROM auth.users u
  JOIN public.customers c ON c.user_id = u.id
  LEFT JOIN public.tariffs t ON t.id = c.tariff_id
  WHERE u.email = 'warga.kalisapu@desalink.id';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Akun demo warga.kalisapu@desalink.id belum ada atau belum punya data pelanggan.';
  END IF;
  IF v_customer.status <> 'active' THEN
    RAISE EXCEPTION 'Akun demo warga belum aktif. Verifikasi dulu lewat portal Admin Desa.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.bills WHERE customer_id = v_customer.id AND status = 'unpaid'
  ) THEN
    -- Periode setelah tagihan terakhir, karena satu warga hanya boleh punya satu tagihan per bulan
    SELECT COALESCE(
      (max(make_date(year, month, 1)) + INTERVAL '1 month')::date,
      date_trunc('month', CURRENT_DATE)::date
    )
    INTO v_period
    FROM public.bills
    WHERE customer_id = v_customer.id;

    INSERT INTO public.bills (
      village_id, customer_id, invoice_number, month, year, amount, due_date, status
    )
    VALUES (
      v_customer.village_id,
      v_customer.id,
      'UJI-INV-' || v_code,
      EXTRACT(MONTH FROM v_period)::INTEGER,
      EXTRACT(YEAR FROM v_period)::INTEGER,
      v_customer.amount,
      CURRENT_DATE + 3,
      'unpaid'
    );
  END IF;

  -- 2. Langganan desa
  SELECT p.village_id INTO v_admin_village
  FROM auth.users u
  JOIN public.profiles p ON p.id = u.id
  WHERE u.email = 'admin.kalisapu@desalink.id' AND p.role = 'admin_desa';

  IF v_admin_village IS NULL THEN
    RAISE EXCEPTION 'Akun demo admin.kalisapu@desalink.id belum ada atau belum terhubung ke desa.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.village_invoices
    WHERE village_id = v_admin_village AND status = 'unpaid'
  ) THEN
    SELECT COALESCE(
      (max(to_date(billing_period || '-01', 'YYYY-MM-DD')) + INTERVAL '1 month')::date,
      date_trunc('month', CURRENT_DATE)::date
    )
    INTO v_period
    FROM public.village_invoices
    WHERE village_id = v_admin_village
      AND type = 'monthly_subscription'
      AND billing_period ~ '^\d{4}-\d{2}$';

    INSERT INTO public.village_invoices (
      village_id, invoice_number, type, amount, billing_period, due_date, status
    )
    VALUES (
      v_admin_village,
      'UJI-SUB-' || v_code,
      'monthly_subscription',
      250000,
      to_char(v_period, 'YYYY-MM'),
      CURRENT_DATE + 7,
      'unpaid'
    );
  END IF;
END $$;

-- Hasil: status "unpaid" = siap dibayar, "paid" = simulasi berhasil.
SELECT * FROM (
  SELECT
    'Iuran warga' AS simulasi,
    b.invoice_number,
    b.amount AS nominal,
    b.status,
    p.transaction_code AS order_midtrans,
    b.created_at
  FROM public.bills b
  JOIN public.customers c ON c.id = b.customer_id
  JOIN auth.users u ON u.id = c.user_id
  LEFT JOIN public.payments p ON p.bill_id = b.id
  WHERE u.email = 'warga.kalisapu@desalink.id'
  UNION ALL
  SELECT
    'Langganan desa',
    i.invoice_number,
    i.amount,
    i.status,
    i.midtrans_order_id,
    i.created_at
  FROM public.village_invoices i
  JOIN public.profiles pr ON pr.village_id = i.village_id
  JOIN auth.users u ON u.id = pr.id
  WHERE u.email = 'admin.kalisapu@desalink.id'
) hasil
ORDER BY simulasi, created_at DESC;
