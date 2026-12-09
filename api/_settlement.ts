import type { SupabaseClient } from '@supabase/supabase-js';

export interface SettlementInput {
  orderId: string;
  customBillId?: string;
  customAdminFee?: number;
}

export interface SettlementResult {
  settled: boolean;
  duplicate?: boolean;
  alreadyPaid?: boolean;
  billId?: string;
  transactionCode: string;
  error?: string;
  statusCode?: number;
}

/**
 * Mencatat pembayaran online Midtrans secara idempoten ke `public.payments`
 * dan memperbarui status `public.bills` menjadi `'paid'`.
 */
export async function recordOnlineSettlement(
  supabaseAdmin: SupabaseClient,
  input: SettlementInput
): Promise<SettlementResult> {
  const { orderId, customBillId, customAdminFee } = input;

  // Cek idempotensi agar webhook / verifikasi ulang tidak membuat pembayaran ganda
  const { data: existingPayment } = await supabaseAdmin
    .from('payments')
    .select('id, bill_id')
    .eq('transaction_code', orderId)
    .maybeSingle();

  if (existingPayment) {
    // Pastikan tagihan juga berstatus paid jika sebelumnya sempat terhenti di tengah jalan
    await supabaseAdmin
      .from('bills')
      .update({ status: 'paid' })
      .eq('id', existingPayment.bill_id);

    return {
      settled: true,
      duplicate: true,
      billId: existingPayment.bill_id,
      transactionCode: orderId,
    };
  }

  let billQuery = supabaseAdmin
    .from('bills')
    .select('id, village_id, amount, status, invoice_number');

  if (customBillId) {
    billQuery = billQuery.eq('id', customBillId);
  } else {
    const parts = orderId.split('-');
    const invoiceCandidate = parts.length > 2 ? parts.slice(1, -1).join('-') : orderId;
    billQuery = billQuery.eq('invoice_number', invoiceCandidate);
  }

  const { data: bill, error: billError } = await billQuery.maybeSingle();
  if (billError) {
    console.error('[Desalink Settlement] Gagal membaca tagihan:', billError.code, billError.message);
    return {
      settled: false,
      transactionCode: orderId,
      statusCode: 500,
      error:
        billError.code === '42501'
          ? 'Izin akses database service_role belum diberikan. Jalankan GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role di Supabase.'
          : 'Gagal membaca data tagihan dari database.',
    };
  }
  if (!bill) {
    return {
      settled: false,
      transactionCode: orderId,
      statusCode: 404,
      error: 'Tagihan terkait order_id tidak ditemukan.',
    };
  }

  if (bill.status === 'paid') {
    return {
      settled: true,
      alreadyPaid: true,
      billId: bill.id,
      transactionCode: orderId,
    };
  }

  const billAmount = Math.round(Number(bill.amount));
  const computedFee =
    typeof customAdminFee === 'number' && Number.isFinite(customAdminFee) && customAdminFee > 0
      ? Math.round(customAdminFee)
      : Math.max(500, Math.ceil(billAmount * 0.007));

  const { error: paymentError } = await supabaseAdmin.from('payments').insert({
    village_id: bill.village_id,
    bill_id: bill.id,
    method: 'online',
    amount: billAmount,
    admin_fee: computedFee,
    transaction_code: orderId,
    recorded_by: null,
    paid_at: new Date().toISOString(),
  });

  if (paymentError) {
    // Jika terjadi race condition antara webhook & verify-payment (unique constraint 23505)
    if (paymentError.code === '23505') {
      await supabaseAdmin.from('bills').update({ status: 'paid' }).eq('id', bill.id);
      return {
        settled: true,
        duplicate: true,
        billId: bill.id,
        transactionCode: orderId,
      };
    }

    console.error('[Desalink Settlement] Gagal mencatat pembayaran:', paymentError.message);
    return {
      settled: false,
      transactionCode: orderId,
      statusCode: 500,
      error: 'Gagal mencatat transaksi pembayaran.',
    };
  }

  const { error: updateError } = await supabaseAdmin
    .from('bills')
    .update({ status: 'paid' })
    .eq('id', bill.id);

  if (updateError) {
    console.error('[Desalink Settlement] Gagal memperbarui status tagihan:', updateError.message);
    return {
      settled: false,
      transactionCode: orderId,
      statusCode: 500,
      error: 'Gagal memperbarui status tagihan.',
    };
  }

  return {
    settled: true,
    billId: bill.id,
    transactionCode: orderId,
  };
}
