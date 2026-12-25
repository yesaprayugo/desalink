import type { VercelRequest, VercelResponse } from './_types.js';
import { createSupabaseAdmin, createSupabaseUserClient, getServerEnv } from './_env.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Endpoint Vercel Serverless: POST /api/create-payment
 * Memverifikasi JWT Supabase warga, memeriksa kepemilikan tagihan unpaid,
 * menghitung biaya admin QRIS, dan membuat Snap Token ke Midtrans Sandbox.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
  }

  const env = getServerEnv();

  if (env.missingSupabaseVars.length > 0) {
    console.error(
      '[Desalink API] create-payment missing Supabase env vars:',
      env.missingSupabaseVars.join(', ')
    );
    return res.status(500).json({
      error: `Konfigurasi server pembayaran belum lengkap. Variabel hilang: ${env.missingSupabaseVars.join(', ')}.`,
    });
  }

  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token otorisasi tidak ditemukan.' });
    }

    const token = authHeader.slice(7).trim();
    const supabaseAdmin = createSupabaseAdmin(env);

    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !authData.user) {
      return res.status(401).json({ error: 'Sesi pengguna tidak valid atau kedaluwarsa.' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const rawBillId = body?.bill_id ?? body?.billId ?? '';
    const billId = typeof rawBillId === 'string' ? rawBillId.trim() : '';

    if (!UUID_REGEX.test(billId)) {
      return res.status(400).json({ error: 'Format bill_id tidak valid.' });
    }

    // 1. Ambil data tagihan dari public.bills (bypass RLS via service_role;
    //    fallback aman ke user JWT + RLS jika service_role belum diberi GRANT SELECT di PostgreSQL)
    let readClient = supabaseAdmin;
    let { data: bill, error: billError } = await readClient
      .from('bills')
      .select('id, village_id, customer_id, invoice_number, month, year, amount, due_date, status')
      .eq('id', billId)
      .maybeSingle();

    if (billError?.code === '42501') {
      console.warn(
        '[Desalink API] service_role tidak memiliki izin SELECT pada public.bills (42501). ' +
          'Jalankan: GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role; di Supabase SQL Editor. ' +
          'Menggunakan fallback JWT pengguna (RLS) untuk membaca tagihan.'
      );
      const userClient = createSupabaseUserClient(token, env);
      if (userClient) {
        readClient = userClient;
        const retry = await readClient
          .from('bills')
          .select('id, village_id, customer_id, invoice_number, month, year, amount, due_date, status')
          .eq('id', billId)
          .maybeSingle();
        bill = retry.data;
        billError = retry.error;
      }
    }

    if (billError) {
      console.error('[Desalink API] create-payment bill query error:', {
        billId,
        code: billError.code,
        message: billError.message,
      });
      if (billError.code === '42501') {
        return res.status(500).json({
          error:
            'Izin akses database untuk service_role belum diberikan. Jalankan GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role di Supabase SQL Editor.',
        });
      }
      return res.status(500).json({
        error: `Gagal membaca data tagihan dari database (${billError.message}).`,
      });
    }

    if (!bill) {
      console.warn('[Desalink API] create-payment bill not found:', {
        billId,
        userId: authData.user.id,
      });
      return res.status(404).json({ error: 'Tagihan tidak ditemukan.' });
    }

    // 2. Verifikasi kepemilikan tagihan melalui tabel customers
    const { data: customerRecord, error: custError } = await readClient
      .from('customers')
      .select('id, user_id, address')
      .eq('id', bill.customer_id)
      .maybeSingle();

    if (custError) {
      console.error('[Desalink API] create-payment customer lookup error:', custError.message);
      return res.status(500).json({ error: 'Gagal memverifikasi kepemilikan tagihan.' });
    }

    if (!customerRecord || customerRecord.user_id !== authData.user.id) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke tagihan ini.' });
    }

    if (bill.status !== 'unpaid') {
      return res.status(400).json({ error: 'Tagihan ini sudah dibayar lunas.' });
    }

    // 3. Ambil metadata nama warga & nama desa (non-fatal jika kosong)
    const [profileRes, villageRes] = await Promise.all([
      readClient.from('profiles').select('full_name, phone').eq('id', authData.user.id).maybeSingle(),
      readClient.from('villages').select('name').eq('id', bill.village_id).maybeSingle(),
    ]);

    const profileRecord = profileRes.data;
    const villageRecord = villageRes.data;

    const billAmount = Math.round(Number(bill.amount));
    const adminFee = Math.max(500, Math.ceil(billAmount * 0.007));
    const grossAmount = billAmount + adminFee;
    const orderId = `DSL-${bill.invoice_number}-${Date.now()}`.slice(0, 50);

    const midtransEndpoint = env.midtransIsProduction
      ? 'https://app.midtrans.com/snap/v1/transactions'
      : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

    const authBasic = Buffer.from(`${env.midtransServerKey}:`).toString('base64');

    const snapPayload = {
      transaction_details: {
        order_id: orderId,
        gross_amount: grossAmount,
      },
      item_details: [
        {
          id: bill.invoice_number,
          price: billAmount,
          quantity: 1,
          name: `Iuran Sampah ${villageRecord?.name || 'Desa'} (${bill.month}/${bill.year})`.slice(0, 50),
        },
        {
          id: 'ADMIN-FEE-QRIS',
          price: adminFee,
          quantity: 1,
          name: 'Biaya Admin Pembayaran Online',
        },
      ],
      customer_details: {
        first_name: profileRecord?.full_name || 'Warga DesaLink',
        email: authData.user.email || undefined,
        phone: profileRecord?.phone || undefined,
      },
      custom_field1: bill.id,
      custom_field2: String(adminFee),
      custom_field3: bill.village_id,
    };

    const midtransRes = await fetch(midtransEndpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Basic ${authBasic}`,
      },
      body: JSON.stringify(snapPayload),
    });

    const midtransJson = await midtransRes.json().catch(() => ({}));
    if (!midtransRes.ok || !midtransJson?.token) {
      console.error(
        '[Desalink API] Midtrans Snap error:',
        midtransRes.status,
        midtransJson?.error_messages || midtransJson
      );
      return res.status(502).json({
        error: midtransJson?.error_messages?.[0] || 'Gagal membuat transaksi Midtrans Snap.',
      });
    }

    return res.status(200).json({
      snap_token: midtransJson.token,
      redirect_url: midtransJson.redirect_url,
      order_id: orderId,
      admin_fee: adminFee,
      gross_amount: grossAmount,
    });
  } catch (err) {
    console.error('[Desalink API] create-payment error:', err instanceof Error ? err.message : err);
    return res.status(500).json({ error: 'Terjadi kesalahan saat memproses pembayaran.' });
  }
}
