export type UserRole = 'super_admin' | 'admin_desa' | 'petugas' | 'warga';

export type SubscriptionStatus =
  | 'pending_activation'
  | 'active'
  | 'due_soon'
  | 'overdue'
  | 'suspended'
  | 'inactive'
  | 'trial';

export type VillageInvoiceType = 'activation' | 'monthly_subscription';

export type VillageInvoiceStatus = 'unpaid' | 'paid' | 'expired';

export type InquiryStatus = 'new' | 'contacted' | 'approved';

export type CustomerStatus = 'pending' | 'active' | 'rejected';

export type BillStatus = 'unpaid' | 'paid';

export type BillingState = 'paid' | 'overdue' | 'due_soon' | 'unpaid';

export type PaymentMethod = 'cash' | 'online';

export type PickupStatus = 'picked_up' | 'skipped';

export interface Village {
  id: string;
  name: string;
  district: string | null;
  subscription_status: SubscriptionStatus;
  activation_paid?: boolean;
  subscription_expires_at?: string | null;
  pic_phone?: string | null;
  created_at: string;
  customer_count?: number;
}

export interface VillageInvoice {
  id: string;
  village_id: string;
  invoice_number: string;
  type: VillageInvoiceType;
  amount: number;
  billing_period: string | null;
  due_date: string;
  status: VillageInvoiceStatus;
  midtrans_order_id: string | null;
  midtrans_snap_token: string | null;
  paid_at: string | null;
  created_at: string;
  village_name?: string;
  village_district?: string | null;
}

export interface CreateVillagePaymentResponse {
  token: string;
  snap_token: string;
  redirect_url?: string;
  order_id: string;
  amount: number;
}

export interface PartnerInquiry {
  id: string;
  village_name: string;
  district: string;
  contact_name: string;
  phone: string;
  notes: string | null;
  status: InquiryStatus;
  created_at: string;
}

export interface Profile {
  id: string;
  village_id: string | null;
  role: UserRole;
  full_name: string;
  phone: string | null;
  email?: string;
  created_at: string;
  village_name?: string;
}

export interface Tariff {
  id: string;
  village_id: string;
  name: string;
  amount: number;
  admin_fee?: number;
  description?: string | null;
  is_active?: boolean;
  created_at: string;
}

export interface Customer {
  id: string;
  user_id: string;
  village_id: string;
  tariff_id: string | null;
  address: string;
  rt_rw: string | null;
  latitude: number | null;
  longitude: number | null;
  status: CustomerStatus;
  created_at: string;
  full_name?: string;
  phone?: string | null;
  email?: string;
  tariff_name?: string;
  tariff_amount?: number;
  village_name?: string;
}

export interface Schedule {
  id: string;
  village_id: string;
  petugas_id: string | null;
  area_name: string;
  day_of_week: string;
  created_at: string;
  petugas_name?: string;
  petugas_phone?: string | null;
}

export interface BillWithStatus {
  id: string;
  village_id: string;
  customer_id: string;
  invoice_number: string;
  month: number;
  year: number;
  amount: number;
  due_date: string;
  status: BillStatus;
  billing_state: BillingState;
  days_until_due: number;
  adjustment_note?: string | null;
  created_at: string;
  customer_name?: string;
  customer_phone?: string | null;
  customer_address?: string;
  customer_rt_rw?: string | null;
  village_name?: string;
  payment_code?: string | null;
  payment_method?: PaymentMethod | null;
  payment_admin_fee?: number;
  paid_at?: string | null;
}

export interface Payment {
  id: string;
  village_id: string;
  bill_id: string;
  method: PaymentMethod;
  amount: number;
  admin_fee: number;
  transaction_code: string;
  recorded_by: string | null;
  paid_at: string;
  invoice_number?: string;
  customer_name?: string;
  recorded_by_name?: string;
  /** Tagihan ini sudah punya pembayaran lain yang lebih dulu tercatat. */
  is_excess?: boolean;
  month?: number;
  year?: number;
}

export interface Pickup {
  id: string;
  village_id: string;
  customer_id: string;
  petugas_id: string | null;
  pickup_date: string;
  status: PickupStatus;
  notes: string | null;
  created_at: string;
  customer_name?: string;
  customer_address?: string;
  customer_rt_rw?: string | null;
  petugas_name?: string;
}

export interface CreatePaymentResponse {
  snap_token: string;
  redirect_url?: string;
  order_id: string;
  admin_fee: number;
  gross_amount: number;
}
