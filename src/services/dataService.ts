import { requireSupabase } from '../lib/supabase';
import type {
  BillWithStatus,
  CreatePaymentResponse,
  CreateVillagePaymentResponse,
  Customer,
  CustomerStatus,
  InquiryStatus,
  PartnerInquiry,
  Payment,
  Pickup,
  PickupStatus,
  Profile,
  Schedule,
  SubscriptionStatus,
  Tariff,
  UserRole,
  Village,
  VillageInvoice,
} from '../types/database';

const todayIso = () => new Date().toISOString().slice(0, 10);

// ============================================================================
// PUBLIK: Desa Aktif & Pengajuan Mitra
// ============================================================================

export async function fetchActiveVillages(): Promise<Village[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('villages')
    .select('id, name, district, subscription_status, created_at')
    .eq('subscription_status', 'active')
    .order('name', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []) as Village[];
}

export async function submitPartnerInquiry(input: {
  village_name: string;
  district: string;
  contact_name: string;
  phone: string;
  notes?: string;
}): Promise<PartnerInquiry> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('partner_inquiries')
    .insert({
      village_name: input.village_name.trim(),
      district: input.district.trim(),
      contact_name: input.contact_name.trim(),
      phone: input.phone.trim(),
      notes: input.notes?.trim() || null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as PartnerInquiry;
}

// ============================================================================
// PENDAFTARAN MANDIRI WARGA
// ============================================================================

export async function registerWargaAccount(input: {
  village_id: string;
  full_name: string;
  phone: string;
  email: string;
  password: string;
  address: string;
  rt_rw: string;
  latitude: number;
  longitude: number;
}): Promise<{ profile: Profile; needsEmailVerification: boolean }> {
  const client = requireSupabase();
  const normalizedEmail = input.email.trim().toLowerCase();

  const { data: signUpData, error: signUpErr } = await client.auth.signUp({
    email: normalizedEmail,
    password: input.password,
    options: {
      data: {
        full_name: input.full_name.trim(),
        role: 'warga',
        village_id: input.village_id,
      },
    },
  });
  if (signUpErr || !signUpData.user) {
    throw new Error(signUpErr?.message || 'Gagal mendaftarkan akun warga.');
  }

  const userId = signUpData.user.id;

  const { error: profErr } = await client.from('profiles').insert({
    id: userId,
    village_id: input.village_id,
    role: 'warga',
    full_name: input.full_name.trim(),
    phone: input.phone.trim(),
  });
  if (profErr) throw new Error(profErr.message);

  const { error: custErr } = await client.from('customers').insert({
    user_id: userId,
    village_id: input.village_id,
    address: input.address.trim(),
    rt_rw: input.rt_rw.trim(),
    latitude: input.latitude,
    longitude: input.longitude,
    status: 'pending',
  });
  if (custErr) throw new Error(custErr.message);

  return {
    profile: {
      id: userId,
      village_id: input.village_id,
      role: 'warga',
      full_name: input.full_name.trim(),
      phone: input.phone.trim(),
      email: normalizedEmail,
      created_at: new Date().toISOString(),
    },
    needsEmailVerification: !signUpData.session,
  };
}

// ============================================================================
// SUPER ADMIN
// ============================================================================

export async function fetchAllVillages(): Promise<Village[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('villages')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  const { data: custCounts } = await client.from('customers').select('village_id');
  const countMap = new Map<string, number>();
  (custCounts || []).forEach((c: { village_id: string }) => {
    countMap.set(c.village_id, (countMap.get(c.village_id) || 0) + 1);
  });

  return (data || []).map((v) => ({
    ...(v as Village),
    customer_count: countMap.get((v as Village).id) || 0,
  }));
}

export async function fetchVillageById(villageId: string): Promise<Village | null> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('villages')
    .select('*')
    .eq('id', villageId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Village | null) ?? null;
}

export async function upsertVillage(input: {
  id?: string;
  name: string;
  district: string;
  subscription_status: SubscriptionStatus;
  pic_phone?: string | null;
}): Promise<Village> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = {
    name: input.name.trim(),
    district: input.district.trim(),
    subscription_status: input.subscription_status,
  };
  if (input.pic_phone !== undefined) {
    payload.pic_phone = input.pic_phone?.trim() || null;
  }

  if (input.id) {
    const { data, error } = await client
      .from('villages')
      .update(payload)
      .eq('id', input.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Village;
  }

  const { data, error } = await client
    .from('villages')
    .insert(payload)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Village;
}

export async function deleteVillage(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('villages').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function fetchPartnerInquiries(): Promise<PartnerInquiry[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('partner_inquiries')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as PartnerInquiry[];
}

export async function updateInquiryStatus(id: string, status: InquiryStatus): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('partner_inquiries')
    .update({ status })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function fetchProfilesByRole(
  role: UserRole,
  villageId?: string | null
): Promise<Profile[]> {
  const client = requireSupabase();
  let query = client
    .from('profiles')
    .select('id, village_id, role, full_name, phone, created_at, villages(name)')
    .eq('role', role)
    .order('created_at', { ascending: false });

  if (villageId) {
    query = query.eq('village_id', villageId);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return (data || []).map((row: Record<string, unknown>) => {
    const villageObj = row.villages as { name?: string } | { name?: string }[] | null;
    const villageName = Array.isArray(villageObj) ? villageObj[0]?.name : villageObj?.name;
    return {
      id: String(row.id),
      village_id: (row.village_id as string | null) ?? null,
      role: row.role as UserRole,
      full_name: String(row.full_name),
      phone: (row.phone as string | null) ?? null,
      created_at: String(row.created_at),
      village_name: villageName,
    };
  });
}

export async function createManagedUser(input: {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
  role: 'admin_desa' | 'petugas' | 'warga';
  village_id?: string | null;
  address?: string;
  rt_rw?: string;
  tariff_id?: string;
  latitude?: number;
  longitude?: number;
}): Promise<Profile> {
  const client = requireSupabase();
  const { data: sessionData } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) throw new Error('Sesi tidak ditemukan. Silakan login kembali.');

  const res = await fetch('/api/manage-user', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(input),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || 'Gagal membuat akun.');

  return {
    id: json.id,
    village_id: json.village_id,
    role: json.role,
    full_name: json.full_name,
    phone: input.phone || null,
    email: json.email,
    created_at: new Date().toISOString(),
  };
}

// ============================================================================
// ADMIN DESA & PETUGAS: Warga, Tarif, Jadwal, Tagihan, Pembayaran, Pengangkutan
// ============================================================================

export async function fetchVillageCustomers(villageId: string): Promise<Customer[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('customers')
    .select(
      'id, user_id, village_id, tariff_id, address, rt_rw, latitude, longitude, status, created_at, profiles(full_name, phone), tariffs(name, amount), villages(name)'
    )
    .eq('village_id', villageId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  return (data || []).map((row: Record<string, unknown>) => {
    const p = Array.isArray(row.profiles)
      ? row.profiles[0]
      : (row.profiles as Record<string, unknown> | null);
    const t = Array.isArray(row.tariffs)
      ? row.tariffs[0]
      : (row.tariffs as Record<string, unknown> | null);
    const v = Array.isArray(row.villages)
      ? row.villages[0]
      : (row.villages as Record<string, unknown> | null);
    return {
      id: String(row.id),
      user_id: String(row.user_id),
      village_id: String(row.village_id),
      tariff_id: (row.tariff_id as string | null) ?? null,
      address: String(row.address),
      rt_rw: (row.rt_rw as string | null) ?? null,
      latitude: (row.latitude as number | null) ?? null,
      longitude: (row.longitude as number | null) ?? null,
      status: row.status as CustomerStatus,
      created_at: String(row.created_at),
      full_name: (p?.full_name as string | undefined) || 'Warga',
      phone: (p?.phone as string | null | undefined) ?? null,
      tariff_name: t?.name as string | undefined,
      tariff_amount: t?.amount as number | undefined,
      village_name: v?.name as string | undefined,
    };
  });
}

export async function updateCustomerStatus(
  customerId: string,
  status: CustomerStatus,
  tariffId?: string | null
): Promise<void> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = { status };
  if (tariffId !== undefined) payload.tariff_id = tariffId;
  const { error } = await client.from('customers').update(payload).eq('id', customerId);
  if (error) throw new Error(error.message);
}

export async function updateCustomerCoordinates(
  customerId: string,
  latitude: number,
  longitude: number
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('customers')
    .update({ latitude, longitude })
    .eq('id', customerId);
  if (error) throw new Error(error.message);
}

export async function fetchVillageTariffs(villageId: string): Promise<Tariff[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('tariffs')
    .select('*')
    .eq('village_id', villageId)
    .order('amount', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []) as Tariff[];
}

export async function upsertTariff(input: {
  id?: string;
  village_id: string;
  name: string;
  amount: number;
  admin_fee?: number;
  description?: string | null;
  is_active?: boolean;
}): Promise<Tariff> {
  const client = requireSupabase();
  const basePayload = {
    name: input.name.trim(),
    amount: Math.max(0, Math.round(input.amount)),
  };
  const extendedPayload = {
    ...basePayload,
    admin_fee: Math.max(0, Math.round(input.admin_fee ?? 500)),
    description: input.description?.trim() || null,
    is_active: input.is_active ?? true,
  };

  if (input.id) {
    let { data, error } = await client
      .from('tariffs')
      .update(extendedPayload)
      .eq('id', input.id)
      .select()
      .single();

    // Fallback aman apabila migrasi kolom opsional belum dijalankan
    if (error && error.message.toLowerCase().includes('column')) {
      const retry = await client
        .from('tariffs')
        .update(basePayload)
        .eq('id', input.id)
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw new Error(error.message);
    return data as Tariff;
  }

  let { data, error } = await client
    .from('tariffs')
    .insert({ village_id: input.village_id, ...extendedPayload })
    .select()
    .single();

  if (error && error.message.toLowerCase().includes('column')) {
    const retry = await client
      .from('tariffs')
      .insert({ village_id: input.village_id, ...basePayload })
      .select()
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw new Error(error.message);
  return data as Tariff;
}

export async function toggleTariffActive(id: string, isActive: boolean): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('tariffs').update({ is_active: isActive }).eq('id', id);
  if (error) {
    if (error.message.toLowerCase().includes('column')) {
      throw new Error(
        'Kolom is_active belum tersedia. Jalankan file supabase/supabase_tariff_management.sql di Supabase SQL Editor.'
      );
    }
    throw new Error(error.message);
  }
}

export async function deleteTariff(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('tariffs').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function fetchVillageSchedules(villageId: string): Promise<Schedule[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('schedules')
    .select('id, village_id, petugas_id, area_name, day_of_week, created_at, profiles(full_name, phone)')
    .eq('village_id', villageId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  return (data || []).map((row: Record<string, unknown>) => {
    const p = Array.isArray(row.profiles)
      ? row.profiles[0]
      : (row.profiles as Record<string, unknown> | null);
    return {
      id: String(row.id),
      village_id: String(row.village_id),
      petugas_id: (row.petugas_id as string | null) ?? null,
      area_name: String(row.area_name),
      day_of_week: String(row.day_of_week),
      created_at: String(row.created_at),
      petugas_name: (p?.full_name as string | undefined) || 'Belum ditugaskan',
      petugas_phone: (p?.phone as string | null | undefined) ?? null,
    };
  });
}

export async function upsertSchedule(input: {
  id?: string;
  village_id: string;
  petugas_id: string | null;
  area_name: string;
  day_of_week: string;
}): Promise<Schedule> {
  const client = requireSupabase();
  if (input.id) {
    const { data, error } = await client
      .from('schedules')
      .update({
        petugas_id: input.petugas_id || null,
        area_name: input.area_name.trim(),
        day_of_week: input.day_of_week.trim(),
      })
      .eq('id', input.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Schedule;
  }

  const { data, error } = await client
    .from('schedules')
    .insert({
      village_id: input.village_id,
      petugas_id: input.petugas_id || null,
      area_name: input.area_name.trim(),
      day_of_week: input.day_of_week.trim(),
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Schedule;
}

export async function deleteSchedule(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('schedules').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ============================================================================
// TAGIHAN, PEMBAYARAN & PENGANGKUTAN
// ============================================================================

export async function fetchVillageBills(villageId: string): Promise<BillWithStatus[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('bills_with_status')
    .select('*')
    .eq('village_id', villageId)
    .order('year', { ascending: false })
    .order('month', { ascending: false });
  if (error) throw new Error(error.message);

  const [customers, payments, villageRes] = await Promise.all([
    fetchVillageCustomers(villageId),
    fetchVillagePayments(villageId),
    client.from('villages').select('name').eq('id', villageId).single(),
  ]);

  const custMap = new Map(customers.map((c) => [c.id, c]));
  const payMap = new Map(payments.map((p) => [p.bill_id, p]));
  const vName = villageRes.data?.name || 'Desa Mitra';

  return (data || []).map((b: Record<string, unknown>) => {
    const cust = custMap.get(String(b.customer_id));
    const pay = payMap.get(String(b.id));
    return {
      ...(b as unknown as BillWithStatus),
      customer_name: cust?.full_name || 'Warga',
      customer_phone: cust?.phone ?? null,
      customer_address: cust?.address || '-',
      customer_rt_rw: cust?.rt_rw ?? null,
      village_name: vName,
      payment_code: pay?.transaction_code ?? null,
      payment_method: pay?.method ?? null,
      payment_admin_fee: pay?.admin_fee ?? 0,
      paid_at: pay?.paid_at ?? null,
    };
  });
}

export async function generateMonthlyBills(input: {
  village_id: string;
  month: number;
  year: number;
  due_date: string;
  default_amount: number;
}): Promise<{ createdCount: number; skippedCount: number }> {
  const client = requireSupabase();
  // Ambil pelanggan & tarif terbaru dari database agar nominal selalu tersinkronisasi
  const [customers, tariffs] = await Promise.all([
    fetchVillageCustomers(input.village_id),
    fetchVillageTariffs(input.village_id),
  ]);
  const activeCustomers = customers.filter((c) => c.status === 'active');
  const tariffMap = new Map(tariffs.map((t) => [t.id, t]));
  const firstActiveTariff = tariffs.find((t) => t.is_active !== false) || tariffs[0];
  const fallbackAmount = firstActiveTariff?.amount ?? input.default_amount;

  const { data: existing, error: existingErr } = await client
    .from('bills')
    .select('customer_id')
    .eq('village_id', input.village_id)
    .eq('month', input.month)
    .eq('year', input.year);
  if (existingErr) throw new Error(existingErr.message);

  const existingIds = new Set(
    (existing || []).map((e: { customer_id: string }) => e.customer_id)
  );
  const stamp = String(Date.now()).slice(-4);

  const toInsert = activeCustomers
    .filter((c) => !existingIds.has(c.id))
    .map((c, idx) => {
      const seq = `${stamp}${String(idx + 1).padStart(2, '0')}`;
      const matchedTariff = c.tariff_id ? tariffMap.get(c.tariff_id) : undefined;
      const resolvedAmount =
        matchedTariff?.amount ?? c.tariff_amount ?? fallbackAmount;
      return {
        village_id: input.village_id,
        customer_id: c.id,
        invoice_number: `INV-DSL-${input.year}-${String(input.month).padStart(2, '0')}-${seq}`,
        month: input.month,
        year: input.year,
        amount: Math.max(0, Math.round(resolvedAmount)),
        due_date: input.due_date,
        status: 'unpaid',
      };
    });

  if (toInsert.length > 0) {
    const { error } = await client.from('bills').insert(toInsert);
    if (error) throw new Error(error.message);
  }

  return {
    createdCount: toInsert.length,
    skippedCount: activeCustomers.length - toInsert.length,
  };
}

export async function updateUnpaidBillAmount(input: {
  bill_id: string;
  amount: number;
  adjustment_note?: string;
}): Promise<void> {
  const client = requireSupabase();
  const cleanAmount = Math.max(0, Math.round(input.amount));
  const cleanNote = input.adjustment_note?.trim() || null;

  let { error } = await client
    .from('bills')
    .update({
      amount: cleanAmount,
      adjustment_note: cleanNote,
    })
    .eq('id', input.bill_id)
    .eq('status', 'unpaid');

  // Fallback aman apabila kolom adjustment_note belum ditambahkan
  if (error && error.message.toLowerCase().includes('column')) {
    const retry = await client
      .from('bills')
      .update({ amount: cleanAmount })
      .eq('id', input.bill_id)
      .eq('status', 'unpaid');
    error = retry.error;
  }

  if (error) throw new Error(error.message);
}

export async function fetchVillagePayments(villageId: string): Promise<Payment[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('payments')
    .select(
      'id, village_id, bill_id, method, amount, admin_fee, transaction_code, recorded_by, paid_at, bills(invoice_number, month, year, customers(profiles(full_name))), profiles(full_name)'
    )
    .eq('village_id', villageId)
    .order('paid_at', { ascending: false });
  if (error) throw new Error(error.message);

  return (data || []).map((row: Record<string, unknown>) => {
    const billObj = Array.isArray(row.bills)
      ? row.bills[0]
      : (row.bills as Record<string, unknown> | null);
    const custObj = billObj?.customers
      ? Array.isArray(billObj.customers)
        ? billObj.customers[0]
        : (billObj.customers as Record<string, unknown>)
      : null;
    const custProf = custObj?.profiles
      ? Array.isArray(custObj.profiles)
        ? custObj.profiles[0]
        : (custObj.profiles as Record<string, unknown>)
      : null;
    const recProf = Array.isArray(row.profiles)
      ? row.profiles[0]
      : (row.profiles as Record<string, unknown> | null);

    return {
      id: String(row.id),
      village_id: String(row.village_id),
      bill_id: String(row.bill_id),
      method: row.method as 'cash' | 'online',
      amount: Number(row.amount),
      admin_fee: Number(row.admin_fee || 0),
      transaction_code: String(row.transaction_code),
      recorded_by: (row.recorded_by as string | null) ?? null,
      paid_at: String(row.paid_at),
      invoice_number: billObj?.invoice_number as string | undefined,
      month: billObj?.month as number | undefined,
      year: billObj?.year as number | undefined,
      customer_name: (custProf?.full_name as string | undefined) || 'Warga',
      recorded_by_name:
        (recProf?.full_name as string | undefined) ||
        (row.method === 'online' ? 'Midtrans Online' : 'Petugas Desa'),
    };
  });
}

export async function recordCashPayment(input: {
  village_id: string;
  bill_id: string;
  amount: number;
  recorded_by: string;
  recorded_by_name?: string;
}): Promise<Payment> {
  const client = requireSupabase();
  const txCode = `DSL-CASH-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;

  const { data, error } = await client
    .from('payments')
    .insert({
      village_id: input.village_id,
      bill_id: input.bill_id,
      method: 'cash',
      amount: input.amount,
      admin_fee: 0,
      transaction_code: txCode,
      recorded_by: input.recorded_by,
      paid_at: new Date().toISOString(),
    })
    .select()
    .single();
  if (error) throw new Error(error.message);

  const { error: updErr } = await client
    .from('bills')
    .update({ status: 'paid' })
    .eq('id', input.bill_id);
  if (updErr) throw new Error(updErr.message);

  return data as Payment;
}

export async function fetchVillagePickups(villageId: string): Promise<Pickup[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('pickups')
    .select(
      'id, village_id, customer_id, petugas_id, pickup_date, status, notes, created_at, customers(address, rt_rw, profiles(full_name)), profiles(full_name)'
    )
    .eq('village_id', villageId)
    .order('pickup_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  return (data || []).map((row: Record<string, unknown>) => {
    const c = Array.isArray(row.customers)
      ? row.customers[0]
      : (row.customers as Record<string, unknown> | null);
    const cp = c?.profiles
      ? Array.isArray(c.profiles)
        ? c.profiles[0]
        : (c.profiles as Record<string, unknown>)
      : null;
    const pp = Array.isArray(row.profiles)
      ? row.profiles[0]
      : (row.profiles as Record<string, unknown> | null);
    return {
      id: String(row.id),
      village_id: String(row.village_id),
      customer_id: String(row.customer_id),
      petugas_id: (row.petugas_id as string | null) ?? null,
      pickup_date: String(row.pickup_date),
      status: row.status as PickupStatus,
      notes: (row.notes as string | null) ?? null,
      created_at: String(row.created_at),
      customer_name: (cp?.full_name as string | undefined) || 'Warga',
      customer_address: (c?.address as string | undefined) || '-',
      customer_rt_rw: (c?.rt_rw as string | null | undefined) ?? null,
      petugas_name: (pp?.full_name as string | undefined) || 'Petugas Desa',
    };
  });
}

export async function recordPickup(input: {
  village_id: string;
  customer_id: string;
  petugas_id: string;
  petugas_name?: string;
  status: PickupStatus;
  notes?: string;
}): Promise<Pickup> {
  const client = requireSupabase();
  const pickupDate = todayIso();
  const cleanNotes = input.notes?.trim() || null;

  // Jika sudah ada log pengangkutan untuk rumah ini hari ini, perbarui agar tidak ganda
  const { data: existingToday } = await client
    .from('pickups')
    .select('id')
    .eq('customer_id', input.customer_id)
    .eq('pickup_date', pickupDate)
    .maybeSingle();

  if (existingToday?.id) {
    const { data, error } = await client
      .from('pickups')
      .update({
        petugas_id: input.petugas_id,
        status: input.status,
        notes: cleanNotes,
      })
      .eq('id', existingToday.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Pickup;
  }

  const { data, error } = await client
    .from('pickups')
    .insert({
      village_id: input.village_id,
      customer_id: input.customer_id,
      petugas_id: input.petugas_id,
      pickup_date: pickupDate,
      status: input.status,
      notes: cleanNotes,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Pickup;
}

// ============================================================================
// WARGA: Data Pelanggan, Tagihan, Pembayaran Online (Midtrans), Riwayat
// ============================================================================

export async function fetchWargaBundle(userId: string): Promise<{
  customer: Customer | null;
  bills: BillWithStatus[];
  payments: Payment[];
  pickups: Pickup[];
  schedules: Schedule[];
}> {
  const client = requireSupabase();
  const { data: custRow, error: custErr } = await client
    .from('customers')
    .select(
      'id, user_id, village_id, tariff_id, address, rt_rw, latitude, longitude, status, created_at, profiles(full_name, phone), tariffs(name, amount), villages(name)'
    )
    .eq('user_id', userId)
    .maybeSingle();
  if (custErr) throw new Error(custErr.message);

  if (!custRow) {
    return { customer: null, bills: [], payments: [], pickups: [], schedules: [] };
  }

  const row = custRow as Record<string, unknown>;
  const p = Array.isArray(row.profiles)
    ? row.profiles[0]
    : (row.profiles as Record<string, unknown> | null);
  const t = Array.isArray(row.tariffs)
    ? row.tariffs[0]
    : (row.tariffs as Record<string, unknown> | null);
  const v = Array.isArray(row.villages)
    ? row.villages[0]
    : (row.villages as Record<string, unknown> | null);

  const customer: Customer = {
    id: String(row.id),
    user_id: String(row.user_id),
    village_id: String(row.village_id),
    tariff_id: (row.tariff_id as string | null) ?? null,
    address: String(row.address),
    rt_rw: (row.rt_rw as string | null) ?? null,
    latitude: (row.latitude as number | null) ?? null,
    longitude: (row.longitude as number | null) ?? null,
    status: row.status as CustomerStatus,
    created_at: String(row.created_at),
    full_name: (p?.full_name as string | undefined) || 'Warga',
    phone: (p?.phone as string | null | undefined) ?? null,
    tariff_name: t?.name as string | undefined,
    tariff_amount: t?.amount as number | undefined,
    village_name: v?.name as string | undefined,
  };

  const [billsRes, payRes, pickRes, schedRes] = await Promise.all([
    client
      .from('bills_with_status')
      .select('*')
      .eq('customer_id', customer.id)
      .order('year', { ascending: false })
      .order('month', { ascending: false }),
    client
      .from('payments')
      .select(
        'id, village_id, bill_id, method, amount, admin_fee, transaction_code, recorded_by, paid_at, bills(invoice_number, month, year)'
      )
      .order('paid_at', { ascending: false }),
    client
      .from('pickups')
      .select(
        'id, village_id, customer_id, petugas_id, pickup_date, status, notes, created_at, profiles(full_name)'
      )
      .eq('customer_id', customer.id)
      .order('pickup_date', { ascending: false }),
    client
      .from('schedules')
      .select('id, village_id, petugas_id, area_name, day_of_week, created_at, profiles(full_name, phone)')
      .eq('village_id', customer.village_id)
      .order('created_at', { ascending: true }),
  ]);

  if (billsRes.error) throw new Error(billsRes.error.message);
  if (payRes.error) throw new Error(payRes.error.message);
  if (pickRes.error) throw new Error(pickRes.error.message);
  if (schedRes.error) throw new Error(schedRes.error.message);

  const payments: Payment[] = (payRes.data || []).map((pr: Record<string, unknown>) => {
    const bObj = Array.isArray(pr.bills)
      ? pr.bills[0]
      : (pr.bills as Record<string, unknown> | null);
    return {
      id: String(pr.id),
      village_id: String(pr.village_id),
      bill_id: String(pr.bill_id),
      method: pr.method as 'cash' | 'online',
      amount: Number(pr.amount),
      admin_fee: Number(pr.admin_fee || 0),
      transaction_code: String(pr.transaction_code),
      recorded_by: (pr.recorded_by as string | null) ?? null,
      paid_at: String(pr.paid_at),
      invoice_number: bObj?.invoice_number as string | undefined,
      month: bObj?.month as number | undefined,
      year: bObj?.year as number | undefined,
      customer_name: customer.full_name,
    };
  });

  const payByBill = new Map(payments.map((pay) => [pay.bill_id, pay]));

  const bills: BillWithStatus[] = (billsRes.data || []).map((b: Record<string, unknown>) => {
    const pay = payByBill.get(String(b.id));
    return {
      ...(b as unknown as BillWithStatus),
      customer_name: customer.full_name,
      customer_phone: customer.phone,
      customer_address: customer.address,
      customer_rt_rw: customer.rt_rw,
      village_name: customer.village_name,
      payment_code: pay?.transaction_code ?? null,
      payment_method: pay?.method ?? null,
      payment_admin_fee: pay?.admin_fee ?? 0,
      paid_at: pay?.paid_at ?? null,
    };
  });

  const pickups: Pickup[] = (pickRes.data || []).map((pk: Record<string, unknown>) => {
    const pp = Array.isArray(pk.profiles)
      ? pk.profiles[0]
      : (pk.profiles as Record<string, unknown> | null);
    return {
      id: String(pk.id),
      village_id: String(pk.village_id),
      customer_id: String(pk.customer_id),
      petugas_id: (pk.petugas_id as string | null) ?? null,
      pickup_date: String(pk.pickup_date),
      status: pk.status as PickupStatus,
      notes: (pk.notes as string | null) ?? null,
      created_at: String(pk.created_at),
      petugas_name: (pp?.full_name as string | undefined) || 'Petugas Desa',
    };
  });

  const schedules: Schedule[] = (schedRes.data || []).map((sc: Record<string, unknown>) => {
    const sp = Array.isArray(sc.profiles)
      ? sc.profiles[0]
      : (sc.profiles as Record<string, unknown> | null);
    return {
      id: String(sc.id),
      village_id: String(sc.village_id),
      petugas_id: (sc.petugas_id as string | null) ?? null,
      area_name: String(sc.area_name),
      day_of_week: String(sc.day_of_week),
      created_at: String(sc.created_at),
      petugas_name: (sp?.full_name as string | undefined) || 'Petugas Lapangan Desa',
      petugas_phone: (sp?.phone as string | null | undefined) ?? null,
    };
  });

  return { customer, bills, payments, pickups, schedules };
}

export async function initiateOnlinePayment(bill: BillWithStatus): Promise<CreatePaymentResponse> {
  const client = requireSupabase();
  const { data: sessionData, error: sessionErr } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (sessionErr || !accessToken) {
    throw new Error('Sesi login tidak ditemukan. Silakan masuk kembali.');
  }

  const res = await fetch('/api/create-payment', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ bill_id: bill.id }),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.snap_token) {
    throw new Error(json?.error || 'Gagal memulai transaksi Midtrans Snap.');
  }
  return json as CreatePaymentResponse;
}

export async function verifyOnlinePayment(
  orderId: string,
  billId: string
): Promise<{ settled: boolean; transaction_status?: string }> {
  const client = requireSupabase();
  const { data: sessionData, error: sessionErr } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (sessionErr || !accessToken) {
    return { settled: false };
  }

  const res = await fetch('/api/verify-payment', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ order_id: orderId, bill_id: billId }),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { settled: false };
  }
  return {
    settled: Boolean(json?.settled),
    transaction_status: json?.transaction_status as string | undefined,
  };
}

// ============================================================================
// MANAJEMEN RESET KATA SANDI HIERARKIS (Super Admin -> Admin Desa -> Warga/Petugas)
// ============================================================================

export async function resetManagedUserPassword(
  targetUserId: string,
  newPassword: string
): Promise<{ success: boolean; message: string }> {
  const client = requireSupabase();
  const { data: sessionData, error: sessionErr } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (sessionErr || !accessToken) {
    throw new Error('Sesi login tidak ditemukan. Silakan masuk kembali.');
  }

  const res = await fetch('/api/reset-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ targetUserId, newPassword }),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || 'Gagal mereset kata sandi pengguna.');
  }

  return {
    success: Boolean(json?.success),
    message: String(json?.message || 'Password berhasil direset'),
  };
}

// ============================================================================
// B2B TAGIHAN & LANGGANAN DESA MITRA (village_invoices)
// ============================================================================

export async function fetchAllVillageInvoices(): Promise<VillageInvoice[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('village_invoices')
    .select('*, villages(name, district)')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  return (data || []).map((row: Record<string, unknown>) => {
    const v = Array.isArray(row.villages)
      ? row.villages[0]
      : (row.villages as Record<string, unknown> | null);
    return {
      ...(row as unknown as VillageInvoice),
      amount: Number(row.amount),
      village_name: (v?.name as string | undefined) || 'Desa Mitra',
      village_district: (v?.district as string | null | undefined) ?? null,
    };
  });
}

export async function fetchVillageInvoices(villageId: string): Promise<VillageInvoice[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('village_invoices')
    .select('*, villages(name, district)')
    .eq('village_id', villageId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  return (data || []).map((row: Record<string, unknown>) => {
    const v = Array.isArray(row.villages)
      ? row.villages[0]
      : (row.villages as Record<string, unknown> | null);
    return {
      ...(row as unknown as VillageInvoice),
      amount: Number(row.amount),
      village_name: (v?.name as string | undefined) || 'Desa Mitra',
      village_district: (v?.district as string | null | undefined) ?? null,
    };
  });
}

export async function createActivationInvoice(
  villageId: string,
  dueDate: string
): Promise<VillageInvoice> {
  const client = requireSupabase();

  // Cegah duplikat tagihan aktivasi unpaid/paid untuk desa yang sama
  const { data: existing } = await client
    .from('village_invoices')
    .select('id, status')
    .eq('village_id', villageId)
    .eq('type', 'activation')
    .in('status', ['unpaid', 'paid'])
    .maybeSingle();

  if (existing) {
    throw new Error(
      existing.status === 'paid'
        ? 'Desa ini sudah melunasi biaya aktivasi awal.'
        : 'Tagihan aktivasi awal untuk desa ini sudah ada dan masih menunggu pembayaran.'
    );
  }

  const year = new Date().getFullYear();
  const seq = `${String(Date.now()).slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
  const invoiceNumber = `ACT-DSL-${year}-${seq}`;

  const { data, error } = await client
    .from('village_invoices')
    .insert({
      village_id: villageId,
      invoice_number: invoiceNumber,
      type: 'activation',
      amount: 500000,
      billing_period: null,
      due_date: dueDate,
      status: 'unpaid',
    })
    .select()
    .single();
  if (error) throw new Error(error.message);

  return data as VillageInvoice;
}

export async function generateMonthlyVillageInvoices(
  billingPeriod: string,
  dueDate: string
): Promise<{ createdCount: number; skippedCount: number }> {
  const client = requireSupabase();
  const villages = await fetchAllVillages();
  const eligibleVillages = villages.filter((v) =>
    ['active', 'due_soon', 'overdue'].includes(v.subscription_status)
  );

  const { data: existing, error: existingErr } = await client
    .from('village_invoices')
    .select('village_id')
    .eq('type', 'monthly_subscription')
    .eq('billing_period', billingPeriod);
  if (existingErr) throw new Error(existingErr.message);

  const existingIds = new Set(
    (existing || []).map((row: { village_id: string }) => row.village_id)
  );

  const compactPeriod = billingPeriod.replace('-', '');
  const stamp = String(Date.now()).slice(-3);

  const toInsert = eligibleVillages
    .filter((v) => !existingIds.has(v.id))
    .map((v, idx) => ({
      village_id: v.id,
      invoice_number: `SUB-DSL-${compactPeriod}-${stamp}${String(idx + 1).padStart(2, '0')}`,
      type: 'monthly_subscription' as const,
      amount: 250000,
      billing_period: billingPeriod,
      due_date: dueDate,
      status: 'unpaid' as const,
    }));

  if (toInsert.length > 0) {
    const { error } = await client.from('village_invoices').insert(toInsert);
    if (error) throw new Error(error.message);
  }

  return {
    createdCount: toInsert.length,
    skippedCount: eligibleVillages.length - toInsert.length,
  };
}

export async function markVillageInvoicePaidManual(invoice: VillageInvoice): Promise<void> {
  const client = requireSupabase();
  const now = new Date();
  const manualOrderId =
    invoice.midtrans_order_id ||
    `VLG-MANUAL-${invoice.invoice_number}-${Date.now().toString(36).toUpperCase()}`.slice(0, 50);

  const { error: invErr } = await client
    .from('village_invoices')
    .update({
      status: 'paid',
      paid_at: now.toISOString(),
      midtrans_order_id: manualOrderId,
    })
    .eq('id', invoice.id);
  if (invErr) throw new Error(invErr.message);

  const village = await fetchVillageById(invoice.village_id);
  let villagePatch: Record<string, unknown>;

  if (invoice.type === 'activation') {
    const nextExpiry = new Date(now.getTime());
    nextExpiry.setDate(nextExpiry.getDate() + 30);
    villagePatch = {
      activation_paid: true,
      subscription_status: 'active',
      subscription_expires_at: nextExpiry.toISOString(),
    };
  } else {
    const currentExpiry = village?.subscription_expires_at
      ? new Date(village.subscription_expires_at)
      : null;
    const baseDate =
      currentExpiry && !Number.isNaN(currentExpiry.getTime()) && currentExpiry > now
        ? currentExpiry
        : now;
    const nextExpiry = new Date(baseDate.getTime());
    nextExpiry.setMonth(nextExpiry.getMonth() + 1);
    villagePatch = {
      subscription_status: 'active',
      subscription_expires_at: nextExpiry.toISOString(),
    };
  }

  const { error: villageErr } = await client
    .from('villages')
    .update(villagePatch)
    .eq('id', invoice.village_id);
  if (villageErr) throw new Error(villageErr.message);
}

export async function updateVillageSubscriptionStatus(
  villageId: string,
  status: SubscriptionStatus
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('villages')
    .update({ subscription_status: status })
    .eq('id', villageId);
  if (error) throw new Error(error.message);
}

export async function initiateVillagePayment(
  villageInvoiceId: string
): Promise<CreateVillagePaymentResponse> {
  const client = requireSupabase();
  const { data: sessionData, error: sessionErr } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (sessionErr || !accessToken) {
    throw new Error('Sesi login tidak ditemukan. Silakan masuk kembali.');
  }

  const res = await fetch('/api/create-village-payment', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ villageInvoiceId }),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.token) {
    throw new Error(json?.error || 'Gagal memulai transaksi Midtrans Snap.');
  }
  return json as CreateVillagePaymentResponse;
}

export async function verifyVillagePayment(
  orderId: string,
  villageInvoiceId: string
): Promise<{ settled: boolean; transaction_status?: string }> {
  const client = requireSupabase();
  const { data: sessionData, error: sessionErr } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (sessionErr || !accessToken) {
    return { settled: false };
  }

  const res = await fetch('/api/verify-village-payment', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ order_id: orderId, villageInvoiceId }),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { settled: false };
  return {
    settled: Boolean(json?.settled),
    transaction_status: json?.transaction_status as string | undefined,
  };
}
