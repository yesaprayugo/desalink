import type { SupabaseClient } from '@supabase/supabase-js';

export interface SettlementInput {
  orderId: string;
  customBillId?: string;
  customAdminFee?: number;
  /** Total yang benar-benar dibayar menurut Midtrans (termasuk biaya admin). */
  grossAmount?: number;
}

export interface SettlementResult {
  settled: boolean;
  duplicate?: boolean;
  /** Uang diterima dan dicatat, tetapi tagihan sudah punya pembayaran lain. */
  excess?: boolean;
  billId?: string;
  transactionCode: string;
  error?: string;
  statusCode?: number;
}

function toPositiveInt(value: number | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : null;
}

/**
 * Mencatat pembayaran online Midtrans secara atomik dan idempoten melalui fungsi
 * database `record_online_payment` (lihat supabase/supabase_payment_security.sql).
 */
export async function recordOnlineSettlement(
  supabaseAdmin: SupabaseClient,
  input: SettlementInput
): Promise<SettlementResult> {
  const { orderId, customBillId, customAdminFee, grossAmount } = input;
  const notFound: SettlementResult = {
    settled: false,
    transactionCode: orderId,
    statusCode: 404,
    error: 'Tagihan terkait order_id tidak ditemukan.',
  };

  let billId = customBillId;
  if (!billId) {
    const parts = orderId.split('-');
    const invoiceCandidate = parts.length > 2 ? parts.slice(1, -1).join('-') : orderId;
    const { data: bill, error: billError } = await supabaseAdmin
      .from('bills')
      .select('id')
      .eq('invoice_number', invoiceCandidate)
      .maybeSingle();
    if (billError) {
      console.error('[Desalink Settlement] Gagal membaca tagihan:', billError.code, billError.message);
      return {
        settled: false,
        transactionCode: orderId,
        statusCode: 500,
        error: 'Gagal membaca data tagihan dari database.',
      };
    }
    if (!bill) return notFound;
    billId = String(bill.id);
  }

  const { data, error } = await supabaseAdmin.rpc('record_online_payment', {
    p_bill_id: billId,
    p_order_id: orderId,
    p_gross_amount: toPositiveInt(grossAmount),
    p_admin_fee: toPositiveInt(customAdminFee),
  });

  if (error) {
    console.error('[Desalink Settlement] Gagal mencatat pembayaran:', error.code, error.message);
    return {
      settled: false,
      transactionCode: orderId,
      statusCode: 500,
      error: 'Gagal mencatat transaksi pembayaran.',
    };
  }

  const result = data as { outcome: string; bill_id?: string };
  if (result.outcome === 'not_found') return notFound;

  if (result.outcome === 'excess') {
    console.warn('[Desalink Settlement] Kelebihan bayar, perlu ditinjau:', orderId, result.bill_id);
  }

  return {
    settled: true,
    duplicate: result.outcome === 'duplicate',
    excess: result.outcome === 'excess',
    billId: result.bill_id,
    transactionCode: orderId,
  };
}
