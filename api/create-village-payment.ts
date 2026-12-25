import type { VercelRequest, VercelResponse } from './_types.js';
import { createSupabaseAdmin, getServerEnv } from './_env.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Endpoint Vercel Serverless: POST /api/create-village-payment
 * Membuat transaksi Midtrans Snap untuk tagihan B2B Desa Mitra (`village_invoices`).
 * Prefix Order ID: VLG-ACT-... (aktivasi) atau VLG-SUB-... (langganan bulanan).
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
  }

  const env = getServerEnv();
  if (env.missingSupabaseVars.length > 0) {
    console.error(
      '[Desalink API] create-village-payment missing Supabase env vars:',
      env.missingSupabaseVars.join(', ')
    );
    return res.status(500).json({
      error: `Konfigurasi server pembayaran belum lengkap (${env.missingSupabaseVars.join(', ')}).`,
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

    const { data: requester, error: reqErr } = await supabaseAdmin
      .from('profiles')
      .select('id, role, village_id, full_name, phone')
      .eq('id', authData.user.id)
      .maybeSingle();

    if (reqErr || !requester) {
      return res.status(403).json({ error: 'Profil pengguna tidak ditemukan.' });
    }

    if (requester.role !== 'admin_desa' && requester.role !== 'super_admin') {
      return res.status(403).json({
        error: 'Hanya Admin Desa atau Super Admin yang dapat memproses pembayaran tagihan desa.',
      });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const rawInvoiceId = body?.villageInvoiceId ?? body?.village_invoice_id ?? '';
    const villageInvoiceId = typeof rawInvoiceId === 'string' ? rawInvoiceId.trim() : '';

    if (!UUID_REGEX.test(villageInvoiceId)) {
      return res.status(400).json({ error: 'Format villageInvoiceId tidak valid.' });
    }

    // Ambil tagihan langsung dari database (jangan pernah percaya nominal dari frontend)
    const { data: invoice, error: invError } = await supabaseAdmin
      .from('village_invoices')
      .select('id, village_id, invoice_number, type, amount, billing_period, due_date, status')
      .eq('id', villageInvoiceId)
      .maybeSingle();

    if (invError) {
      console.error('[Desalink API] create-village-payment query error:', invError.message);
      return res.status(500).json({ error: 'Gagal membaca data tagihan desa mitra.' });
    }

    if (!invoice) {
      return res.status(404).json({ error: 'Tagihan desa mitra tidak ditemukan.' });
    }

    if (requester.role === 'admin_desa' && requester.village_id !== invoice.village_id) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke tagihan desa ini.' });
    }

    if (invoice.status !== 'unpaid') {
      return res.status(400).json({ error: 'Tagihan desa ini sudah dibayar atau kedaluwarsa.' });
    }

    const { data: village } = await supabaseAdmin
      .from('villages')
      .select('id, name, district, pic_phone')
      .eq('id', invoice.village_id)
      .maybeSingle();

    const amount = Math.round(Number(invoice.amount));
    const prefix = invoice.type === 'activation' ? 'VLG-ACT-' : 'VLG-SUB-';
    const shortStamp = `${Date.now().toString(36).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
    const cleanInvRef = String(invoice.invoice_number || '').replace(/[^A-Z0-9-]/gi, '').slice(-14);
    const orderId = `${prefix}${cleanInvRef}-${shortStamp}`.slice(0, 50);

    const itemName =
      invoice.type === 'activation'
        ? `Aktivasi Awal DesaLink — ${village?.name || 'Desa Mitra'}`.slice(0, 50)
        : `Langganan DesaLink ${invoice.billing_period || ''} — ${village?.name || 'Desa'}`.slice(0, 50);

    const midtransEndpoint = env.midtransIsProduction
      ? 'https://app.midtrans.com/snap/v1/transactions'
      : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
    const authBasic = Buffer.from(`${env.midtransServerKey}:`).toString('base64');

    const snapPayload = {
      transaction_details: {
        order_id: orderId,
        gross_amount: amount,
      },
      item_details: [
        {
          id: invoice.invoice_number,
          price: amount,
          quantity: 1,
          name: itemName,
        },
      ],
      customer_details: {
        first_name: requester.full_name || village?.name || 'Admin Desa',
        email: authData.user.email || undefined,
        phone: requester.phone || village?.pic_phone || undefined,
      },
      custom_field1: invoice.id,
      custom_field2: invoice.type,
      custom_field3: invoice.village_id,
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
        '[Desalink API] Midtrans Snap (village) error:',
        midtransRes.status,
        midtransJson?.error_messages || midtransJson
      );
      return res.status(502).json({
        error: midtransJson?.error_messages?.[0] || 'Gagal membuat transaksi Midtrans Snap.',
      });
    }

    // Simpan midtrans_order_id & midtrans_snap_token ke village_invoices
    const { error: saveErr } = await supabaseAdmin
      .from('village_invoices')
      .update({
        midtrans_order_id: orderId,
        midtrans_snap_token: midtransJson.token,
      })
      .eq('id', invoice.id);

    if (saveErr) {
      console.error('[Desalink API] Gagal menyimpan midtrans_order_id:', saveErr.message);
    }

    return res.status(200).json({
      token: midtransJson.token,
      snap_token: midtransJson.token,
      redirect_url: midtransJson.redirect_url,
      order_id: orderId,
      amount,
    });
  } catch (err) {
    console.error(
      '[Desalink API] create-village-payment error:',
      err instanceof Error ? err.message : err
    );
    return res.status(500).json({ error: 'Terjadi kesalahan saat memproses pembayaran desa.' });
  }
}
