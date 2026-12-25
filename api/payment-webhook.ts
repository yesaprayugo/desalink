import type { VercelRequest, VercelResponse } from './_types.js';
import crypto from 'node:crypto';
import { createSupabaseAdmin, getServerEnv } from './_env.js';
import { recordOnlineSettlement } from './_settlement.js';
import { recordVillageSettlement } from './_villageSettlement.js';

/**
 * Endpoint Vercel Serverless: POST /api/payment-webhook (dan /api/midtrans-webhook)
 * Memverifikasi signature_key SHA-512 dari Midtrans secara timing-safe, lalu merutekan:
 * - order_id berawalan 'VLG-' -> pelunasan tagihan B2B desa mitra (`village_invoices` & `villages`)
 * - order_id lainnya          -> pelunasan tagihan warga (`payments` & `bills`)
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
  }

  const env = getServerEnv();

  if (env.missingSupabaseVars.length > 0) {
    console.error(
      '[Desalink API] payment-webhook missing Supabase env vars:',
      env.missingSupabaseVars.join(', ')
    );
    return res.status(500).json({ error: 'Konfigurasi webhook belum lengkap.' });
  }

  try {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const orderId = String(payload?.order_id || '');
    const statusCode = String(payload?.status_code || '');
    const grossAmount = String(payload?.gross_amount || '');
    const signatureKey = String(payload?.signature_key || '');
    const transactionStatus = String(payload?.transaction_status || '');
    const fraudStatus = String(payload?.fraud_status || '');
    const customField1 = typeof payload?.custom_field1 === 'string' ? payload.custom_field1 : '';
    const customAdminFee = Number(payload?.custom_field2 || 0);

    if (!orderId || !statusCode || !grossAmount || !signatureKey) {
      return res.status(400).json({ error: 'Payload notifikasi Midtrans tidak lengkap.' });
    }

    // Verifikasi SHA-512 signature_key secara timing-safe
    const expectedSignature = crypto
      .createHash('sha512')
      .update(`${orderId}${statusCode}${grossAmount}${env.midtransServerKey}`)
      .digest('hex');

    const sigBuffer = Buffer.from(signatureKey, 'utf8');
    const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
    if (
      sigBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
    ) {
      return res.status(403).json({ error: 'Signature key tidak valid.' });
    }

    const isSettled =
      transactionStatus === 'settlement' ||
      (transactionStatus === 'capture' && (!fraudStatus || fraudStatus === 'accept'));

    if (!isSettled) {
      return res.status(200).json({
        received: true,
        status: transactionStatus,
        message: 'Status transaksi belum lunas, tidak ada pembaruan tagihan.',
      });
    }

    const supabaseAdmin = createSupabaseAdmin(env);

    // RUTE 1: Tagihan B2B Desa Mitra (prefix 'VLG-')
    if (orderId.startsWith('VLG-')) {
      const villageResult = await recordVillageSettlement(supabaseAdmin, {
        orderId,
        villageInvoiceId: customField1 || undefined,
      });

      if (!villageResult.settled) {
        return res.status(villageResult.statusCode || 500).json({
          error: villageResult.error || 'Gagal mencatat pelunasan tagihan desa.',
        });
      }

      return res.status(200).json({
        received: true,
        scope: 'village_partner',
        duplicate: villageResult.duplicate || false,
        village_invoice_id: villageResult.invoiceId,
        village_id: villageResult.villageId,
        order_id: orderId,
        status: 'paid',
      });
    }

    // RUTE 2: Tagihan Iuran Warga (existing flow untouched)
    const result = await recordOnlineSettlement(supabaseAdmin, {
      orderId,
      customBillId: customField1,
      customAdminFee,
      grossAmount: Number(grossAmount),
    });

    if (!result.settled) {
      return res.status(result.statusCode || 500).json({
        error: result.error || 'Gagal mencatat pembayaran.',
      });
    }

    return res.status(200).json({
      received: true,
      scope: 'citizen_bill',
      duplicate: result.duplicate || false,
      excess: result.excess || false,
      bill_id: result.billId,
      transaction_code: result.transactionCode,
      status: 'paid',
    });
  } catch (err) {
    console.error('[Desalink API] payment-webhook error:', err instanceof Error ? err.message : err);
    return res.status(500).json({ error: 'Kesalahan internal pemrosesan webhook.' });
  }
}
