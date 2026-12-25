import type { VercelRequest, VercelResponse } from './_types.js';
import { createSupabaseAdmin, createSupabaseUserClient, getServerEnv } from './_env.js';
import { recordOnlineSettlement } from './_settlement.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Endpoint Vercel Serverless: POST /api/verify-payment
 * Memverifikasi status transaksi secara langsung ke Midtrans Transaction Status API
 * (server-to-server menggunakan MIDTRANS_SERVER_KEY) setelah warga menyelesaikan
 * pembayaran Snap. Berguna agar sinkronisasi berjalan instan baik di produksi maupun
 * saat pengujian lokal (localhost) yang belum menerima push webhook eksternal.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
  }

  const env = getServerEnv();
  if (env.missingSupabaseVars.length > 0) {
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

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const orderId = typeof body?.order_id === 'string' ? body.order_id.trim() : '';
    const billId = typeof body?.bill_id === 'string' ? body.bill_id.trim() : '';

    if (!orderId || !UUID_REGEX.test(billId)) {
      return res.status(400).json({ error: 'Parameter order_id dan bill_id wajib valid.' });
    }

    // Pastikan tagihan dimiliki oleh user yang login
    let readClient = supabaseAdmin;
    let { data: bill, error: billError } = await readClient
      .from('bills')
      .select('id, customer_id, invoice_number, status')
      .eq('id', billId)
      .maybeSingle();

    if (billError?.code === '42501') {
      const userClient = createSupabaseUserClient(token, env);
      if (userClient) {
        readClient = userClient;
        const retry = await readClient
          .from('bills')
          .select('id, customer_id, invoice_number, status')
          .eq('id', billId)
          .maybeSingle();
        bill = retry.data;
        billError = retry.error;
      }
    }

    if (billError) {
      console.error('[Desalink API] verify-payment bill query error:', billError.code, billError.message);
      return res.status(500).json({ error: 'Gagal membaca data tagihan.' });
    }

    if (!bill) {
      return res.status(404).json({ error: 'Tagihan tidak ditemukan.' });
    }

    const { data: cust } = await readClient
      .from('customers')
      .select('user_id')
      .eq('id', bill.customer_id)
      .maybeSingle();

    if (!cust || cust.user_id !== authData.user.id) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke tagihan ini.' });
    }

    // Tagihan yang sudah lunas tetap diperiksa ke Midtrans: order ini bisa jadi
    // pembayaran kedua yang uangnya sudah masuk dan harus tercatat.
    const alreadyPaidResponse = {
      settled: true,
      already_paid: true,
      bill_id: bill.id,
      order_id: orderId,
      transaction_status: 'settlement',
    };

    // Verifikasi langsung ke Midtrans Transaction Status API (server-to-server)
    const statusBaseUrl = env.midtransIsProduction
      ? 'https://api.midtrans.com'
      : 'https://api.sandbox.midtrans.com';
    const authBasic = Buffer.from(`${env.midtransServerKey}:`).toString('base64');

    const statusRes = await fetch(`${statusBaseUrl}/v2/${encodeURIComponent(orderId)}/status`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${authBasic}`,
      },
    });

    const statusJson = await statusRes.json().catch(() => ({}));
    if (!statusRes.ok) {
      if (bill.status === 'paid') return res.status(200).json(alreadyPaidResponse);
      return res.status(200).json({
        settled: false,
        bill_id: bill.id,
        order_id: orderId,
        transaction_status: String(statusJson?.transaction_status || 'pending'),
      });
    }

    // Pastikan transaksi Midtrans memang merujuk pada bill ini
    const midtransBillId =
      typeof statusJson?.custom_field1 === 'string' ? statusJson.custom_field1 : '';
    const orderPrefix = `DSL-${bill.invoice_number}-`;
    const matchesBill = midtransBillId
      ? midtransBillId === bill.id
      : orderId.startsWith(orderPrefix) && /^\d+$/.test(orderId.slice(orderPrefix.length));

    if (!matchesBill) {
      return res.status(403).json({ error: 'Order Midtrans tidak cocok dengan tagihan ini.' });
    }

    const transactionStatus = String(statusJson?.transaction_status || '');
    const fraudStatus = String(statusJson?.fraud_status || '');
    const isSettled =
      transactionStatus === 'settlement' ||
      (transactionStatus === 'capture' && (!fraudStatus || fraudStatus === 'accept'));

    if (!isSettled) {
      if (bill.status === 'paid') return res.status(200).json(alreadyPaidResponse);
      return res.status(200).json({
        settled: false,
        bill_id: bill.id,
        order_id: orderId,
        transaction_status: transactionStatus || 'pending',
      });
    }

    const customAdminFee = Number(statusJson?.custom_field2 || 0);
    const result = await recordOnlineSettlement(supabaseAdmin, {
      orderId,
      customBillId: bill.id,
      customAdminFee,
      grossAmount: Number(statusJson?.gross_amount || 0),
    });

    if (!result.settled) {
      return res.status(result.statusCode || 500).json({
        error: result.error || 'Gagal mencatat pelunasan tagihan.',
      });
    }

    return res.status(200).json({
      settled: true,
      bill_id: result.billId,
      order_id: orderId,
      transaction_status: transactionStatus,
    });
  } catch (err) {
    console.error('[Desalink API] verify-payment error:', err instanceof Error ? err.message : err);
    return res.status(500).json({ error: 'Gagal memverifikasi status transaksi Midtrans.' });
  }
}
