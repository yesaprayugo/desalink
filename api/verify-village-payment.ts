import type { VercelRequest, VercelResponse } from './_types.js';
import { createSupabaseAdmin, getServerEnv } from './_env.js';
import { recordVillageSettlement } from './_villageSettlement.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Endpoint Vercel Serverless: POST /api/verify-village-payment
 * Verifikasi status transaksi B2B (`VLG-`) secara server-to-server ke Midtrans Status API
 * setelah Admin Desa menyelesaikan Snap popup (berguna di lokal & produksi).
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
  }

  const env = getServerEnv();
  if (env.missingSupabaseVars.length > 0) {
    return res.status(500).json({ error: 'Konfigurasi server pembayaran belum lengkap.' });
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

    const { data: requester } = await supabaseAdmin
      .from('profiles')
      .select('id, role, village_id')
      .eq('id', authData.user.id)
      .maybeSingle();

    if (!requester || (requester.role !== 'admin_desa' && requester.role !== 'super_admin')) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const orderId = typeof body?.order_id === 'string' ? body.order_id.trim() : '';
    const villageInvoiceId =
      typeof (body?.villageInvoiceId ?? body?.village_invoice_id) === 'string'
        ? String(body?.villageInvoiceId ?? body?.village_invoice_id).trim()
        : '';

    if (!orderId || !orderId.startsWith('VLG-') || !UUID_REGEX.test(villageInvoiceId)) {
      return res.status(400).json({ error: 'Parameter order_id dan villageInvoiceId tidak valid.' });
    }

    const { data: invoice } = await supabaseAdmin
      .from('village_invoices')
      .select('id, village_id, status, midtrans_order_id')
      .eq('id', villageInvoiceId)
      .maybeSingle();

    if (!invoice) {
      return res.status(404).json({ error: 'Tagihan desa tidak ditemukan.' });
    }

    if (requester.role === 'admin_desa' && requester.village_id !== invoice.village_id) {
      return res.status(403).json({ error: 'Akses ditolak untuk tagihan desa ini.' });
    }

    if (invoice.status === 'paid') {
      return res.status(200).json({
        settled: true,
        already_paid: true,
        invoice_id: invoice.id,
        order_id: orderId,
        transaction_status: 'settlement',
      });
    }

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
      return res.status(200).json({
        settled: false,
        invoice_id: invoice.id,
        order_id: orderId,
        transaction_status: String(statusJson?.transaction_status || 'pending'),
      });
    }

    // Order harus dibuat untuk tagihan ini; order milik tagihan lain tidak boleh melunasinya
    const midtransInvoiceId =
      typeof statusJson?.custom_field1 === 'string' ? statusJson.custom_field1 : '';
    const matchesInvoice = midtransInvoiceId
      ? midtransInvoiceId === invoice.id
      : invoice.midtrans_order_id === orderId;

    if (!matchesInvoice) {
      return res.status(403).json({ error: 'Order Midtrans tidak cocok dengan tagihan desa ini.' });
    }

    const transactionStatus = String(statusJson?.transaction_status || '');
    const fraudStatus = String(statusJson?.fraud_status || '');
    const isSettled =
      transactionStatus === 'settlement' ||
      (transactionStatus === 'capture' && (!fraudStatus || fraudStatus === 'accept'));

    if (!isSettled) {
      return res.status(200).json({
        settled: false,
        invoice_id: invoice.id,
        order_id: orderId,
        transaction_status: transactionStatus || 'pending',
      });
    }

    const result = await recordVillageSettlement(supabaseAdmin, {
      orderId,
      villageInvoiceId: invoice.id,
    });

    if (!result.settled) {
      return res.status(result.statusCode || 500).json({ error: result.error });
    }

    return res.status(200).json({
      settled: true,
      invoice_id: result.invoiceId,
      village_id: result.villageId,
      order_id: orderId,
      transaction_status: transactionStatus,
    });
  } catch (err) {
    console.error(
      '[Desalink API] verify-village-payment error:',
      err instanceof Error ? err.message : err
    );
    return res.status(500).json({ error: 'Gagal memverifikasi status transaksi Midtrans.' });
  }
}
