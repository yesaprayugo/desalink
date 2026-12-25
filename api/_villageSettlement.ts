import type { SupabaseClient } from '@supabase/supabase-js';

export interface VillageSettlementInput {
  orderId: string;
  villageInvoiceId?: string;
}

export interface VillageSettlementResult {
  settled: boolean;
  duplicate?: boolean;
  invoiceId?: string;
  villageId?: string;
  orderId: string;
  error?: string;
  statusCode?: number;
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

function addMonths(base: Date, months: number): Date {
  const next = new Date(base.getTime());
  next.setMonth(next.getMonth() + months);
  return next;
}

/**
 * Mencatat pelunasan tagihan B2B desa mitra (`village_invoices`) secara idempoten
 * dan otomatis mengaktifkan atau memperpanjang masa langganan di `public.villages`.
 */
export async function recordVillageSettlement(
  supabaseAdmin: SupabaseClient,
  input: VillageSettlementInput
): Promise<VillageSettlementResult> {
  const { orderId, villageInvoiceId } = input;

  let query = supabaseAdmin
    .from('village_invoices')
    .select('id, village_id, invoice_number, type, amount, billing_period, status, midtrans_order_id');

  // ID tagihan dari custom_field1 Midtrans adalah acuan utama: satu tagihan bisa
  // punya beberapa order, sedangkan midtrans_order_id hanya menyimpan yang terakhir.
  query = villageInvoiceId
    ? query.eq('id', villageInvoiceId)
    : query.eq('midtrans_order_id', orderId);

  const { data: invoice, error: invError } = await query.maybeSingle();

  if (invError) {
    console.error('[Desalink Village Settlement] Gagal membaca village_invoices:', invError.message);
    return {
      settled: false,
      orderId,
      statusCode: 500,
      error: 'Gagal membaca data tagihan desa mitra.',
    };
  }

  if (!invoice) {
    return {
      settled: false,
      orderId,
      statusCode: 404,
      error: 'Tagihan desa mitra tidak ditemukan.',
    };
  }

  if (invoice.status === 'paid') {
    return {
      settled: true,
      duplicate: true,
      invoiceId: invoice.id,
      villageId: invoice.village_id,
      orderId,
    };
  }

  const now = new Date();

  // 1. Tandai invoice lunas. Filter status mencegah webhook & verifikasi yang
  //    berjalan bersamaan memperpanjang langganan dua kali.
  const { data: claimed, error: updateInvErr } = await supabaseAdmin
    .from('village_invoices')
    .update({
      status: 'paid',
      paid_at: now.toISOString(),
      midtrans_order_id: orderId,
    })
    .eq('id', invoice.id)
    .neq('status', 'paid')
    .select('id');

  if (updateInvErr) {
    console.error('[Desalink Village Settlement] Gagal update village_invoices:', updateInvErr.message);
    return {
      settled: false,
      orderId,
      statusCode: 500,
      error: 'Gagal memperbarui status tagihan desa.',
    };
  }

  if (!claimed || claimed.length === 0) {
    return {
      settled: true,
      duplicate: true,
      invoiceId: invoice.id,
      villageId: invoice.village_id,
      orderId,
    };
  }

  // 2. Perbarui status langganan & masa aktif di tabel villages
  const { data: village } = await supabaseAdmin
    .from('villages')
    .select('id, activation_paid, subscription_expires_at')
    .eq('id', invoice.village_id)
    .maybeSingle();

  let villagePatch: Record<string, unknown>;

  if (invoice.type === 'activation') {
    const expiresAt = addDays(now, 30);
    villagePatch = {
      activation_paid: true,
      subscription_status: 'active',
      subscription_expires_at: expiresAt.toISOString(),
    };
  } else {
    const existingExpiry = village?.subscription_expires_at
      ? new Date(village.subscription_expires_at)
      : null;
    const baseDate =
      existingExpiry && !Number.isNaN(existingExpiry.getTime()) && existingExpiry > now
        ? existingExpiry
        : now;
    const nextExpiry = addMonths(baseDate, 1);

    villagePatch = {
      subscription_status: 'active',
      subscription_expires_at: nextExpiry.toISOString(),
    };
  }

  const { error: updateVillageErr } = await supabaseAdmin
    .from('villages')
    .update(villagePatch)
    .eq('id', invoice.village_id);

  if (updateVillageErr) {
    console.error('[Desalink Village Settlement] Gagal update villages:', updateVillageErr.message);
    return {
      settled: false,
      orderId,
      statusCode: 500,
      error: 'Tagihan tercatat lunas, namun gagal memperbarui status desa.',
    };
  }

  return {
    settled: true,
    invoiceId: invoice.id,
    villageId: invoice.village_id,
    orderId,
  };
}
