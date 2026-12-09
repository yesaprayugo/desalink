-- ============================================================================
-- Seed Data Produksi & Akun Pengujian — DesaLink
-- Jalankan script ini di Supabase SQL Editor SETELAH menjalankan supabase/schema.sql
--
-- Kata sandi seluruh akun pengujian default: Password123!
--   1. Super Admin : superadmin@desalink.id        (login via /super-admin/login)
--   2. Admin Desa  : admin.kalisapu@desalink.id    (login via /admin/login)
--   3. Petugas     : petugas.kalisapu@desalink.id  (login via /petugas/login)
--   4. Warga       : warga.kalisapu@desalink.id    (login via /login)
-- ============================================================================

BEGIN;

SET LOCAL search_path TO public, extensions, auth;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. DESA MITRA (KABUPATEN & KOTA TEGAL, JAWA TENGAH)
-- ----------------------------------------------------------------------------
INSERT INTO public.villages (id, name, district, subscription_status)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'Desa Kalisapu', 'Kec. Slawi, Kab. Tegal', 'active'),
  ('11111111-1111-4111-8111-111111111102', 'Desa Dukuhwaru', 'Kec. Dukuhwaru, Kab. Tegal', 'active'),
  ('11111111-1111-4111-8111-111111111103', 'Kel. Mintaragen', 'Kec. Tegal Timur, Kota Tegal', 'active')
ON CONFLICT (id) DO UPDATE
SET
  name = EXCLUDED.name,
  district = EXCLUDED.district,
  subscription_status = EXCLUDED.subscription_status;

-- ----------------------------------------------------------------------------
-- 2. KATEGORI TARIF IURAN DESA KALISAPU
-- ----------------------------------------------------------------------------
INSERT INTO public.tariffs (id, village_id, name, amount)
VALUES
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111101', 'Rumah Tangga Reguler', 25000),
  ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111101', 'Warung / UMKM Desa', 40000)
ON CONFLICT (id) DO UPDATE
SET
  name = EXCLUDED.name,
  amount = EXCLUDED.amount;

-- ----------------------------------------------------------------------------
-- 3. AKUN SUPABASE AUTH (auth.users & auth.identities)
-- Password seluruh akun: Password123!
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_password_hash TEXT := crypt('Password123!', gen_salt('bf'));
  v_kalisapu UUID := '11111111-1111-4111-8111-111111111101';
  u RECORD;
BEGIN
  FOR u IN
    SELECT * FROM (
      VALUES
        ('22222222-2222-4222-8222-222222222201'::uuid, 'superadmin@desalink.id', 'Super Admin DesaLink', 'super_admin', NULL::uuid, '081234567890'),
        ('22222222-2222-4222-8222-222222222202'::uuid, 'admin.kalisapu@desalink.id', 'Ahmad Fauzi (Admin Kalisapu)', 'admin_desa', v_kalisapu, '081398765432'),
        ('22222222-2222-4222-8222-222222222203'::uuid, 'petugas.kalisapu@desalink.id', 'Slamet Riyadi', 'petugas', v_kalisapu, '085211223344'),
        ('22222222-2222-4222-8222-222222222205'::uuid, 'warga.kalisapu@desalink.id', 'Sari Wulandari', 'warga', v_kalisapu, '085640112233'),
        ('22222222-2222-4222-8222-222222222206'::uuid, 'tini.kalisapu@desalink.id', 'Tini Hartini', 'warga', v_kalisapu, '085640223344'),
        ('22222222-2222-4222-8222-222222222207'::uuid, 'wiryo.kalisapu@desalink.id', 'Wiryo Atmodjo', 'warga', v_kalisapu, '085640334455')
    ) AS t(user_id, email, full_name, role, village_id, phone)
  LOOP
    INSERT INTO auth.users (
      id,
      instance_id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      confirmation_token,
      recovery_token,
      email_change_token_new,
      email_change,
      email_change_token_current,
      email_change_confirm_status,
      phone_change,
      phone_change_token,
      reauthentication_token,
      is_sso_user,
      is_anonymous,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at
    )
    VALUES (
      u.user_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      u.email,
      v_password_hash,
      now(),
      '',
      '',
      '',
      '',
      '',
      0,
      '',
      '',
      '',
      false,
      false,
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object(
        'full_name', u.full_name,
        'role', u.role,
        'village_id', u.village_id
      ),
      now(),
      now()
    )
    ON CONFLICT (id) DO UPDATE
    SET
      email = EXCLUDED.email,
      encrypted_password = EXCLUDED.encrypted_password,
      email_confirmed_at = COALESCE(auth.users.email_confirmed_at, now()),
      confirmation_token = COALESCE(auth.users.confirmation_token, ''),
      recovery_token = COALESCE(auth.users.recovery_token, ''),
      email_change_token_new = COALESCE(auth.users.email_change_token_new, ''),
      email_change = COALESCE(auth.users.email_change, ''),
      email_change_token_current = COALESCE(auth.users.email_change_token_current, ''),
      email_change_confirm_status = COALESCE(auth.users.email_change_confirm_status, 0),
      phone_change = COALESCE(auth.users.phone_change, ''),
      phone_change_token = COALESCE(auth.users.phone_change_token, ''),
      reauthentication_token = COALESCE(auth.users.reauthentication_token, ''),
      is_sso_user = false,
      is_anonymous = false,
      raw_app_meta_data = EXCLUDED.raw_app_meta_data,
      raw_user_meta_data = EXCLUDED.raw_user_meta_data,
      updated_at = now();

    INSERT INTO auth.identities (
      id,
      user_id,
      provider_id,
      identity_data,
      provider,
      last_sign_in_at,
      created_at,
      updated_at
    )
    VALUES (
      u.user_id,
      u.user_id,
      u.user_id::text,
      jsonb_build_object(
        'sub', u.user_id::text,
        'email', u.email,
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      now(),
      now(),
      now()
    )
    ON CONFLICT DO NOTHING;

    INSERT INTO public.profiles (id, village_id, role, full_name, phone)
    VALUES (u.user_id, u.village_id, u.role, u.full_name, u.phone)
    ON CONFLICT (id) DO UPDATE
    SET
      village_id = EXCLUDED.village_id,
      role = EXCLUDED.role,
      full_name = EXCLUDED.full_name,
      phone = EXCLUDED.phone;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 4. DATA PELANGGAN WARGA DESA KALISAPU (DENGAN KOORDINAT GPS SLAWI, TEGAL)
-- ----------------------------------------------------------------------------
INSERT INTO public.customers (id, user_id, village_id, tariff_id, address, rt_rw, latitude, longitude, status)
VALUES
  (
    '44444444-4444-4444-8444-444444444401',
    '22222222-2222-4222-8222-222222222205',
    '11111111-1111-4111-8111-111111111101',
    '33333333-3333-4333-8333-333333333301',
    'Jl. Melati No. 14',
    'RT 03/RW 02',
    -6.981400,
    109.139200,
    'active'
  ),
  (
    '44444444-4444-4444-8444-444444444402',
    '22222222-2222-4222-8222-222222222206',
    '11111111-1111-4111-8111-111111111101',
    '33333333-3333-4333-8333-333333333301',
    'Jl. Kenanga No. 08',
    'RT 03/RW 02',
    -6.982700,
    109.141100,
    'active'
  ),
  (
    '44444444-4444-4444-8444-444444444403',
    '22222222-2222-4222-8222-222222222207',
    '11111111-1111-4111-8111-111111111101',
    '33333333-3333-4333-8333-333333333302',
    'Jl. Raya Kalisapu No. 41',
    'RT 02/RW 02',
    -6.979800,
    109.137800,
    'active'
  )
ON CONFLICT (id) DO UPDATE
SET
  tariff_id = EXCLUDED.tariff_id,
  address = EXCLUDED.address,
  rt_rw = EXCLUDED.rt_rw,
  latitude = EXCLUDED.latitude,
  longitude = EXCLUDED.longitude,
  status = EXCLUDED.status;

-- ----------------------------------------------------------------------------
-- 5. JADWAL PENGANGKUTAN RUTIN DESA KALISAPU
-- ----------------------------------------------------------------------------
INSERT INTO public.schedules (id, village_id, petugas_id, area_name, day_of_week)
VALUES
  (
    '66666666-6666-4666-8666-666666666601',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222203',
    'RT 01–03 / RW 02 (Blok Melati & Kenanga)',
    'Senin, Rabu, Jumat'
  ),
  (
    '66666666-6666-4666-8666-666666666602',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222203',
    'RT 01–04 / RW 03 (Blok Flamboyan & Timur)',
    'Selasa, Kamis, Sabtu'
  )
ON CONFLICT (id) DO UPDATE
SET
  petugas_id = EXCLUDED.petugas_id,
  area_name = EXCLUDED.area_name,
  day_of_week = EXCLUDED.day_of_week;

-- ----------------------------------------------------------------------------
-- 6. TAGIHAN BULANAN & RIWAYAT PEMBAYARAN CONTOH
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_kalisapu UUID := '11111111-1111-4111-8111-111111111101';
  v_cur_month INTEGER := EXTRACT(MONTH FROM CURRENT_DATE)::INTEGER;
  v_cur_year INTEGER := EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER;
  v_prev_month INTEGER := EXTRACT(MONTH FROM (CURRENT_DATE - INTERVAL '1 month'))::INTEGER;
  v_prev_year INTEGER := EXTRACT(YEAR FROM (CURRENT_DATE - INTERVAL '1 month'))::INTEGER;
BEGIN
  -- Tagihan bulan berjalan Sari Wulandari (Segera Jatuh Tempo / due_soon: H+2)
  INSERT INTO public.bills (id, village_id, customer_id, invoice_number, month, year, amount, due_date, status)
  VALUES (
    '77777777-7777-4777-8777-777777777701',
    v_kalisapu,
    '44444444-4444-4444-8444-444444444401',
    format('INV-DSL-%s-%s-0847', v_cur_year, lpad(v_cur_month::text, 2, '0')),
    v_cur_month,
    v_cur_year,
    25000,
    (CURRENT_DATE + INTERVAL '2 days')::date,
    'unpaid'
  )
  ON CONFLICT (id) DO NOTHING;

  -- Tagihan bulan lalu Sari Wulandari (Lunas via Online Midtrans)
  INSERT INTO public.bills (id, village_id, customer_id, invoice_number, month, year, amount, due_date, status)
  VALUES (
    '77777777-7777-4777-8777-777777777702',
    v_kalisapu,
    '44444444-4444-4444-8444-444444444401',
    format('INV-DSL-%s-%s-0711', v_prev_year, lpad(v_prev_month::text, 2, '0')),
    v_prev_month,
    v_prev_year,
    25000,
    (CURRENT_DATE - INTERVAL '25 days')::date,
    'paid'
  )
  ON CONFLICT (id) DO NOTHING;

  -- Tagihan menunggak Tini Hartini (Overdue: H-10) untuk demonstrasi pin merah di peta petugas
  INSERT INTO public.bills (id, village_id, customer_id, invoice_number, month, year, amount, due_date, status)
  VALUES (
    '77777777-7777-4777-8777-777777777703',
    v_kalisapu,
    '44444444-4444-4444-8444-444444444402',
    format('INV-DSL-%s-%s-0718', v_prev_year, lpad(v_prev_month::text, 2, '0')),
    v_prev_month,
    v_prev_year,
    25000,
    (CURRENT_DATE - INTERVAL '10 days')::date,
    'unpaid'
  )
  ON CONFLICT (id) DO NOTHING;

  -- Tagihan lunas Wiryo Atmodjo (Lunas bulan berjalan) untuk demonstrasi pin hijau di peta petugas
  INSERT INTO public.bills (id, village_id, customer_id, invoice_number, month, year, amount, due_date, status)
  VALUES (
    '77777777-7777-4777-8777-777777777704',
    v_kalisapu,
    '44444444-4444-4444-8444-444444444403',
    format('INV-DSL-%s-%s-0809', v_cur_year, lpad(v_cur_month::text, 2, '0')),
    v_cur_month,
    v_cur_year,
    40000,
    (CURRENT_DATE + INTERVAL '8 days')::date,
    'paid'
  )
  ON CONFLICT (id) DO NOTHING;
END $$;

-- Pembayaran contoh (Sari bulan lalu & Wiryo bulan ini)
INSERT INTO public.payments (id, village_id, bill_id, method, amount, admin_fee, transaction_code, recorded_by, paid_at)
VALUES
  (
    '88888888-8888-4888-8888-888888888801',
    '11111111-1111-4111-8111-111111111101',
    '77777777-7777-4777-8777-777777777702',
    'online',
    25000,
    500,
    'DSL-TRX-88241',
    NULL,
    now() - INTERVAL '27 days'
  ),
  (
    '88888888-8888-4888-8888-888888888802',
    '11111111-1111-4111-8111-111111111101',
    '77777777-7777-4777-8777-777777777704',
    'online',
    40000,
    500,
    'DSL-TRX-90112',
    NULL,
    now() - INTERVAL '2 days'
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. LOG PENGANGKUTAN CONTOH (TIMELINE WARGA & PETUGAS)
-- ----------------------------------------------------------------------------
INSERT INTO public.pickups (id, village_id, customer_id, petugas_id, pickup_date, status, notes)
VALUES
  (
    '99999999-9999-4999-8999-999999999901',
    '11111111-1111-4111-8111-111111111101',
    '44444444-4444-4444-8444-444444444403',
    '22222222-2222-4222-8222-222222222203',
    CURRENT_DATE,
    'picked_up',
    'Sampah warung 2 kantong terangkut rapi pagi hari.'
  ),
  (
    '99999999-9999-4999-8999-999999999902',
    '11111111-1111-4111-8111-111111111101',
    '44444444-4444-4444-8444-444444444401',
    '22222222-2222-4222-8222-222222222203',
    (CURRENT_DATE - INTERVAL '2 days')::date,
    'picked_up',
    'Diangkut pagi hari pukul 07:45 WIB.'
  ),
  (
    '99999999-9999-4999-8999-999999999903',
    '11111111-1111-4111-8111-111111111101',
    '44444444-4444-4444-8444-444444444401',
    '22222222-2222-4222-8222-222222222203',
    (CURRENT_DATE - INTERVAL '5 days')::date,
    'picked_up',
    'Diangkut sesuai jadwal rutin.'
  ),
  (
    '99999999-9999-4999-8999-999999999904',
    '11111111-1111-4111-8111-111111111101',
    '44444444-4444-4444-8444-444444444401',
    '22222222-2222-4222-8222-222222222203',
    (CURRENT_DATE - INTERVAL '8 days')::date,
    'skipped',
    'Pagar rumah terkunci, kantong sampah belum diletakkan di depan rumah.'
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 8. PENGAJUAN KEMITRAAN CONTOH UNTUK PORTAL SUPER ADMIN
-- ----------------------------------------------------------------------------
INSERT INTO public.partner_inquiries (id, village_name, district, contact_name, phone, notes, status)
VALUES
  (
    '55555555-5555-4555-8555-555555555501',
    'Desa Trayeman',
    'Kec. Slawi, Kab. Tegal',
    'H. Mahmud (Kepala Desa)',
    '081322114455',
    'Ingin mengaktifkan pengelolaan sampah digital untuk 4 RW mulai bulan depan.',
    'new'
  )
ON CONFLICT (id) DO NOTHING;

COMMIT;
