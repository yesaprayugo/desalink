import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  Plus,
  Receipt,
  Wallet,
  X,
} from 'lucide-react';
import {
  createActivationInvoice,
  generateMonthlyVillageInvoices,
  markVillageInvoicePaidManual,
  updateVillageSubscriptionStatus,
} from '../../services/dataService';
import type { Profile, Village, VillageInvoice } from '../../types/database';
import { formatDateId, formatRupiah, normalizeWaPhone } from '../../lib/format';
import { useToast } from '../../context/ToastContext';

interface SuperAdminBillingProps {
  villages: Village[];
  admins: Profile[];
  invoices: VillageInvoice[];
  migrationNeeded?: boolean;
  onRefresh: () => Promise<void>;
}

type ComputedPartnerStatus =
  | 'active'
  | 'due_soon'
  | 'overdue'
  | 'suspended'
  | 'pending_activation';

function diffDaysFromToday(isoDate: string | null | undefined): number | null {
  if (!isoDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function getPartnerComputedState(
  village: Village,
  unpaidInvoice: VillageInvoice | null
): { state: ComputedPartnerStatus; label: string; cls: string; nextDue: string | null } {
  if (village.subscription_status === 'suspended') {
    return {
      state: 'suspended',
      label: 'Ditangguhkan',
      cls: 'bg-status-danger-bg text-status-danger-text',
      nextDue: unpaidInvoice?.due_date || village.subscription_expires_at || null,
    };
  }

  if (unpaidInvoice) {
    const days = diffDaysFromToday(unpaidInvoice.due_date);
    if (days !== null && days < 0) {
      return {
        state: 'overdue',
        label: 'Menunggak',
        cls: 'bg-status-danger-bg text-status-danger-text',
        nextDue: unpaidInvoice.due_date,
      };
    }
    if (days !== null && days <= 7) {
      return {
        state: 'due_soon',
        label: 'Segera Jatuh Tempo',
        cls: 'bg-status-warning-bg text-status-warning-text',
        nextDue: unpaidInvoice.due_date,
      };
    }
  }

  if (village.subscription_status === 'pending_activation' || village.activation_paid === false) {
    if (village.subscription_status !== 'active') {
      return {
        state: 'pending_activation',
        label: 'Menunggu Aktivasi',
        cls: 'bg-surface-muted text-on-surface-muted',
        nextDue: unpaidInvoice?.due_date || null,
      };
    }
  }

  if (village.subscription_status === 'overdue') {
    return {
      state: 'overdue',
      label: 'Menunggak',
      cls: 'bg-status-danger-bg text-status-danger-text',
      nextDue: village.subscription_expires_at || null,
    };
  }

  if (village.subscription_status === 'due_soon') {
    return {
      state: 'due_soon',
      label: 'Segera Jatuh Tempo',
      cls: 'bg-status-warning-bg text-status-warning-text',
      nextDue: village.subscription_expires_at || null,
    };
  }

  const expiryDays = diffDaysFromToday(village.subscription_expires_at);
  if (expiryDays !== null && expiryDays < 0) {
    return {
      state: 'overdue',
      label: 'Menunggak',
      cls: 'bg-status-danger-bg text-status-danger-text',
      nextDue: village.subscription_expires_at || null,
    };
  }
  if (expiryDays !== null && expiryDays <= 7) {
    return {
      state: 'due_soon',
      label: 'Segera Jatuh Tempo',
      cls: 'bg-status-warning-bg text-status-warning-text',
      nextDue: village.subscription_expires_at || null,
    };
  }

  return {
    state: 'active',
    label: 'Aktif',
    cls: 'bg-status-success-bg text-status-success-text',
    nextDue: unpaidInvoice?.due_date || village.subscription_expires_at || null,
  };
}

export function SuperAdminBilling({
  villages,
  admins,
  invoices,
  migrationNeeded = false,
  onRefresh,
}: SuperAdminBillingProps) {
  const { showToast } = useToast();

  const today = new Date();
  const defaultPeriod = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const defaultDue = new Date(today.getTime() + 7 * 86400000).toISOString().slice(0, 10);

  // Modal Terbitkan Tagihan Aktivasi
  const [activationOpen, setActivationOpen] = useState(false);
  const [actVillageId, setActVillageId] = useState(villages[0]?.id || '');
  const [actDueDate, setActDueDate] = useState(defaultDue);
  const [creatingAct, setCreatingAct] = useState(false);

  // Modal Generate Tagihan Bulanan
  const [monthlyOpen, setMonthlyOpen] = useState(false);
  const [monthlyPeriod, setMonthlyPeriod] = useState(defaultPeriod);
  const [monthlyDueDate, setMonthlyDueDate] = useState(defaultDue);
  const [generatingMonthly, setGeneratingMonthly] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);

  const adminByVillage = useMemo(() => {
    const map = new Map<string, Profile>();
    admins.forEach((a) => {
      if (a.village_id && !map.has(a.village_id)) {
        map.set(a.village_id, a);
      }
    });
    return map;
  }, [admins]);

  const rows = useMemo(() => {
    return villages.map((village) => {
      const vInvoices = invoices.filter((inv) => inv.village_id === village.id);
      const unpaidInvoice =
        vInvoices.find((inv) => inv.status === 'unpaid' && inv.type === 'activation') ||
        vInvoices.find((inv) => inv.status === 'unpaid') ||
        null;
      const activationPaid =
        Boolean(village.activation_paid) ||
        vInvoices.some((inv) => inv.type === 'activation' && inv.status === 'paid');
      const computed = getPartnerComputedState(village, unpaidInvoice);
      const admin = adminByVillage.get(village.id) || null;
      const picPhone = village.pic_phone || admin?.phone || null;

      return {
        village,
        unpaidInvoice,
        activationPaid,
        computed,
        admin,
        picPhone,
      };
    });
  }, [villages, invoices, adminByVillage]);

  // 4 Summary Metrics
  const activeCount = rows.filter((r) => r.computed.state === 'active').length;
  const dueSoonCount = rows.filter((r) => r.computed.state === 'due_soon').length;
  const overdueOrSuspendedCount = rows.filter(
    (r) => r.computed.state === 'overdue' || r.computed.state === 'suspended'
  ).length;

  const curMonthPrefix = defaultPeriod; // YYYY-MM
  const monthlyPartnerRevenue = useMemo(() => {
    return invoices
      .filter((inv) => inv.status === 'paid' && (inv.paid_at || '').startsWith(curMonthPrefix))
      .reduce((sum, inv) => sum + inv.amount, 0);
  }, [invoices, curMonthPrefix]);

  const handleCreateActivation = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = actVillageId || villages[0]?.id;
    if (!targetId) return;
    setCreatingAct(true);
    try {
      const created = await createActivationInvoice(targetId, actDueDate);
      setActivationOpen(false);
      showToast(
        'Tagihan Aktivasi Diterbitkan',
        `Invoice ${created.invoice_number} (Rp 500.000) siap dibayar oleh Admin Desa.`
      );
      await onRefresh();
    } catch (err) {
      showToast(
        'Gagal menerbitkan tagihan aktivasi',
        err instanceof Error ? err.message : '',
        'error'
      );
    } finally {
      setCreatingAct(false);
    }
  };

  const handleGenerateMonthly = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingMonthly(true);
    try {
      const result = await generateMonthlyVillageInvoices(monthlyPeriod, monthlyDueDate);
      setMonthlyOpen(false);
      showToast(
        'Tagihan Bulanan Selesai Dibuat',
        `${result.createdCount} invoice baru diterbitkan (${result.skippedCount} desa dilewati karena sudah ada).`
      );
      await onRefresh();
    } catch (err) {
      showToast(
        'Gagal generate tagihan bulanan',
        err instanceof Error ? err.message : '',
        'error'
      );
    } finally {
      setGeneratingMonthly(false);
    }
  };

  const handleMarkManualPaid = async (invoice: VillageInvoice) => {
    setBusyId(invoice.id);
    try {
      await markVillageInvoicePaidManual(invoice);
      showToast(
        'Tagihan Ditandai Lunas Manual',
        `${invoice.invoice_number} lunas dan masa aktif desa diperpanjang otomatis.`
      );
      await onRefresh();
    } catch (err) {
      showToast('Gagal menandai lunas', err instanceof Error ? err.message : '', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleSuspend = async (village: Village) => {
    const nextStatus = village.subscription_status === 'suspended' ? 'active' : 'suspended';
    setBusyId(village.id);
    try {
      await updateVillageSubscriptionStatus(village.id, nextStatus);
      showToast(
        nextStatus === 'suspended' ? 'Desa Ditangguhkan' : 'Desa Diaktifkan Kembali',
        `${village.name} kini berstatus ${nextStatus === 'suspended' ? 'Ditangguhkan' : 'Aktif'}.`
      );
      await onRefresh();
    } catch (err) {
      showToast('Gagal mengubah status desa', err instanceof Error ? err.message : '', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const buildPartnerWaReminder = (
    village: Village,
    unpaidInvoice: VillageInvoice | null,
    picPhone: string | null,
    adminName?: string
  ) => {
    const greeting = adminName ? `Bapak/Ibu ${adminName}` : `Pengelola ${village.name}`;
    const billLine = unpaidInvoice
      ? `• No. Invoice: ${unpaidInvoice.invoice_number}\n` +
        `• Jenis: ${
          unpaidInvoice.type === 'activation'
            ? 'Biaya Aktivasi Awal DesaLink'
            : `Langganan Operasional (${unpaidInvoice.billing_period || '-'})`
        }\n` +
        `• Nominal: ${formatRupiah(unpaidInvoice.amount)}\n` +
        `• Jatuh Tempo: ${formatDateId(unpaidInvoice.due_date)}\n\n`
      : '';

    const message =
      `Halo ${greeting} (${village.name}),\n\n` +
      `Pengingat tagihan kemitraan platform DesaLink:\n` +
      billLine +
      `Pembayaran dapat dilakukan langsung di menu "Langganan & Tagihan" pada Portal Admin Desa (QRIS / Virtual Account via Midtrans) atau transfer bank ke rekening resmi DesaLink. Terima kasih atas kerja samanya.`;

    if (picPhone && picPhone.replace(/\D/g, '').length >= 8) {
      return `https://wa.me/${normalizeWaPhone(picPhone)}?text=${encodeURIComponent(message)}`;
    }
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  };

  return (
    <div className="space-y-6">
      {migrationNeeded && (
        <div className="rounded-2xl border border-status-warning-text/20 bg-status-warning-bg p-4 text-xs text-status-warning-text">
          <p className="font-display text-sm font-bold">
            Tabel <code className="font-mono">village_invoices</code> belum ditemukan di Supabase
          </p>
          <p className="mt-1 leading-relaxed">
            Jalankan file migrasi <code className="font-mono font-bold">supabase/supabase_village_billing.sql</code> di
            Supabase Dashboard → SQL Editor terlebih dahulu untuk mengaktifkan penuh fitur B2B Billing.
          </p>
        </div>
      )}

      {/* 4 SUMMARY METRIC CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-outline-variant bg-surface p-5">
          <div className="flex items-center justify-between text-on-surface-muted">
            <span className="text-xs font-semibold">Desa Mitra Aktif</span>
            <Building2 className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 font-mono text-3xl font-extrabold text-primary tabular-nums">
            {activeCount}
          </p>
          <p className="mt-1 text-xs text-on-surface-muted">
            Dari {villages.length} desa terdaftar
          </p>
        </div>

        <div className="rounded-3xl border border-outline-variant bg-surface p-5">
          <div className="flex items-center justify-between text-on-surface-muted">
            <span className="text-xs font-semibold">Segera Jatuh Tempo (H-7)</span>
            <Clock className="h-4 w-4 text-status-warning-text" />
          </div>
          <p className="mt-2 font-mono text-3xl font-extrabold text-status-warning-text tabular-nums">
            {dueSoonCount}
          </p>
          <p className="mt-1 text-xs text-on-surface-muted">Perlu dikirim pengingat WA</p>
        </div>

        <div className="rounded-3xl border border-outline-variant bg-surface p-5">
          <div className="flex items-center justify-between text-on-surface-muted">
            <span className="text-xs font-semibold">Menunggak / Ditangguhkan</span>
            <AlertTriangle className="h-4 w-4 text-status-danger-text" />
          </div>
          <p className="mt-2 font-mono text-3xl font-extrabold text-status-danger-text tabular-nums">
            {overdueOrSuspendedCount}
          </p>
          <p className="mt-1 text-xs text-on-surface-muted">Akses dapat ditangguhkan otomatis</p>
        </div>

        <div className="rounded-3xl border border-outline-variant bg-surface p-5">
          <div className="flex items-center justify-between text-on-surface-muted">
            <span className="text-xs font-semibold">Pendapatan Mitra Bulan Ini</span>
            <Wallet className="h-4 w-4 text-emerald" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-primary tabular-nums">
            {formatRupiah(monthlyPartnerRevenue)}
          </p>
          <p className="mt-1 text-xs text-on-surface-muted">Aktivasi + langganan lunas</p>
        </div>
      </div>

      {/* ACTION BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-outline-variant bg-surface p-5">
        <div>
          <h2 className="font-display text-base font-bold text-on-surface">
            Penerbitan Tagihan Kemitraan Desa
          </h2>
          <p className="mt-0.5 text-xs text-on-surface-muted">
            Aktivasi awal <strong>Rp 500.000</strong> (sekali bayar) · Langganan operasional{' '}
            <strong>Rp 250.000 / desa / bulan</strong>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (!actVillageId && villages[0]) setActVillageId(villages[0].id);
              setActivationOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-outline-variant bg-mint px-4 text-xs font-bold text-primary transition hover:border-emerald"
          >
            <Plus className="h-4 w-4 text-emerald" />
            Terbitkan Tagihan Aktivasi
          </button>
          <button
            type="button"
            onClick={() => setMonthlyOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-primary px-4 text-xs font-bold text-on-primary transition hover:bg-primary/90"
          >
            <CalendarPlus className="h-4 w-4 text-lime" />
            Terbitkan Tagihan Bulanan
          </button>
        </div>
      </div>

      {/* PARTNER MONITORING TABLE */}
      <div className="rounded-3xl border border-outline-variant bg-surface p-6">
        <h2 className="font-display text-lg font-bold text-on-surface">
          Monitoring Langganan Desa Mitra
        </h2>
        <p className="mt-1 text-sm text-on-surface-muted">
          Kelola status aktivasi, masa aktif langganan, pengingat WhatsApp, pelunasan manual, dan
          penangguhan akses desa.
        </p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-outline-variant text-xs font-semibold uppercase text-on-surface-muted">
                <th className="pb-3">Nama Desa</th>
                <th className="pb-3">Aktivasi Awal</th>
                <th className="pb-3">Status Langganan</th>
                <th className="pb-3">Jatuh Tempo Berikutnya</th>
                <th className="pb-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {rows.map(({ village, unpaidInvoice, activationPaid, computed, admin, picPhone }) => {
                const isSuspended = village.subscription_status === 'suspended';
                const rowBusy = busyId === village.id || (unpaidInvoice && busyId === unpaidInvoice.id);
                return (
                  <tr key={village.id} className="hover:bg-mint/40">
                    <td className="py-4">
                      <p className="font-display font-bold text-on-surface">{village.name}</p>
                      <p className="text-xs text-on-surface-muted">
                        {village.district || '-'}
                        {admin ? ` · Admin: ${admin.full_name}` : ''}
                      </p>
                    </td>
                    <td className="py-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                          activationPaid
                            ? 'bg-status-success-bg text-status-success-text'
                            : 'bg-status-warning-bg text-status-warning-text'
                        }`}
                      >
                        {activationPaid ? 'Lunas' : 'Belum'}
                      </span>
                    </td>
                    <td className="py-4">
                      <span
                        className={`inline-flex rounded-xl px-2.5 py-1 text-xs font-bold ${computed.cls}`}
                      >
                        {computed.label}
                      </span>
                    </td>
                    <td className="py-4 font-mono text-xs text-on-surface tabular-nums">
                      {computed.nextDue ? formatDateId(computed.nextDue) : '—'}
                      {unpaidInvoice && (
                        <p className="mt-0.5 text-[11px] font-semibold text-status-danger-text">
                          Tagihan: {formatRupiah(unpaidInvoice.amount)}
                        </p>
                      )}
                    </td>
                    <td className="py-4 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <a
                          href={buildPartnerWaReminder(
                            village,
                            unpaidInvoice,
                            picPhone,
                            admin?.full_name
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-outline-variant bg-mint px-2.5 text-xs font-bold text-primary transition hover:border-emerald"
                        >
                          <MessageCircle className="h-3.5 w-3.5 text-emerald" />
                          Pengingat WA
                        </a>

                        {unpaidInvoice && (
                          <button
                            type="button"
                            disabled={Boolean(rowBusy)}
                            onClick={() => handleMarkManualPaid(unpaidInvoice)}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-emerald px-2.5 text-xs font-bold text-on-emerald transition hover:bg-emerald/90 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Tandai Lunas
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={Boolean(rowBusy)}
                          onClick={() => handleToggleSuspend(village)}
                          className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl px-2.5 text-xs font-bold transition disabled:opacity-60 ${
                            isSuspended
                              ? 'bg-primary text-on-primary hover:bg-primary/90'
                              : 'bg-status-danger-bg text-status-danger-text hover:opacity-85'
                          }`}
                        >
                          {isSuspended ? (
                            <>
                              <PlayCircle className="h-3.5 w-3.5 text-lime" />
                              Aktifkan
                            </>
                          ) : (
                            <>
                              <PauseCircle className="h-3.5 w-3.5" />
                              Tangguhkan
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* DAFTAR SELURUH TAGIHAN MITRA (village_invoices) */}
      <div className="rounded-3xl border border-outline-variant bg-surface p-6">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              Daftar Invoice Desa Mitra ({invoices.length})
            </h2>
            <p className="mt-0.5 text-xs text-on-surface-muted">
              Seluruh invoice aktivasi (`ACT-DSL`) dan langganan bulanan (`SUB-DSL`) dengan prefix
              order Midtrans <code className="font-mono">VLG-</code>.
            </p>
          </div>
          <Receipt className="h-5 w-5 text-primary" />
        </div>

        <div className="mt-4 overflow-x-auto">
          {invoices.length === 0 ? (
            <p className="rounded-2xl bg-mint p-6 text-center text-sm text-on-surface-muted">
              Belum ada invoice desa mitra yang diterbitkan. Gunakan tombol di atas untuk membuat
              tagihan aktivasi atau tagihan bulanan.
            </p>
          ) : (
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-outline-variant text-xs font-semibold uppercase text-on-surface-muted">
                  <th className="pb-3">Invoice</th>
                  <th className="pb-3">Desa Mitra</th>
                  <th className="pb-3">Jenis / Periode</th>
                  <th className="pb-3 text-right">Nominal</th>
                  <th className="pb-3">Jatuh Tempo</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-mint/40">
                    <td className="py-3 font-mono text-xs font-bold text-primary tabular-nums">
                      {inv.invoice_number}
                    </td>
                    <td className="py-3 font-semibold text-on-surface">
                      {inv.village_name || 'Desa Mitra'}
                    </td>
                    <td className="py-3 text-xs text-on-surface-muted">
                      {inv.type === 'activation'
                        ? 'Aktivasi Awal'
                        : `Langganan (${inv.billing_period || '-'})`}
                    </td>
                    <td className="py-3 text-right font-mono font-bold text-on-surface tabular-nums">
                      {formatRupiah(inv.amount)}
                    </td>
                    <td className="py-3 font-mono text-xs text-on-surface-muted tabular-nums">
                      {formatDateId(inv.due_date)}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          inv.status === 'paid'
                            ? 'bg-status-success-bg text-status-success-text'
                            : inv.status === 'expired'
                            ? 'bg-surface-muted text-on-surface-muted'
                            : 'bg-status-warning-bg text-status-warning-text'
                        }`}
                      >
                        {inv.status === 'paid'
                          ? 'Lunas'
                          : inv.status === 'expired'
                          ? 'Kedaluwarsa'
                          : 'Belum Dibayar'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {inv.status === 'unpaid' ? (
                        <button
                          type="button"
                          disabled={busyId === inv.id}
                          onClick={() => handleMarkManualPaid(inv)}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-emerald px-3 text-xs font-bold text-on-emerald hover:bg-emerald/90 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Lunas Manual
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] text-on-surface-muted">
                          {inv.paid_at ? formatDateId(inv.paid_at) : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* MODAL TERBITKAN TAGIHAN AKTIVASI */}
      {activationOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-deep/60 p-4 backdrop-blur-xs"
          onClick={() => setActivationOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-outline-variant bg-surface p-6 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-on-surface">
                Terbitkan Tagihan Aktivasi
              </h3>
              <button
                type="button"
                onClick={() => setActivationOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-outline-variant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-on-surface-muted">
              Tagihan satu kali biaya setup &amp; aktivasi awal sebesar{' '}
              <strong>Rp 500.000</strong>.
            </p>

            <form onSubmit={handleCreateActivation} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface">
                  Pilih Desa Mitra *
                </label>
                <select
                  required
                  value={actVillageId}
                  onChange={(e) => setActVillageId(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                >
                  {villages.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} {v.activation_paid ? '(Sudah Aktivasi)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface">
                  Tanggal Jatuh Tempo *
                </label>
                <input
                  type="date"
                  required
                  value={actDueDate}
                  onChange={(e) => setActDueDate(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 font-mono text-sm"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={creatingAct}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary/90 disabled:opacity-60"
                >
                  {creatingAct && <Loader2 className="h-4 w-4 animate-spin text-lime" />}
                  Terbitkan (Rp 500.000)
                </button>
                <button
                  type="button"
                  onClick={() => setActivationOpen(false)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-outline-variant px-5 text-sm font-semibold"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL GENERATE TAGIHAN BULANAN */}
      {monthlyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-deep/60 p-4 backdrop-blur-xs"
          onClick={() => setMonthlyOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-outline-variant bg-surface p-6 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-on-surface">
                Terbitkan Tagihan Bulanan Mitra
              </h3>
              <button
                type="button"
                onClick={() => setMonthlyOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-outline-variant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-on-surface-muted">
              Membuat tagihan operasional <strong>Rp 250.000</strong> untuk seluruh desa aktif yang
              belum memiliki invoice pada periode terpilih.
            </p>

            <form onSubmit={handleGenerateMonthly} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface">
                  Periode Bulan (YYYY-MM) *
                </label>
                <input
                  type="month"
                  required
                  value={monthlyPeriod}
                  onChange={(e) => setMonthlyPeriod(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface">
                  Tanggal Jatuh Tempo *
                </label>
                <input
                  type="date"
                  required
                  value={monthlyDueDate}
                  onChange={(e) => setMonthlyDueDate(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 font-mono text-sm"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={generatingMonthly}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary/90 disabled:opacity-60"
                >
                  {generatingMonthly && <Loader2 className="h-4 w-4 animate-spin text-lime" />}
                  Terbitkan (Rp 250.000/Desa)
                </button>
                <button
                  type="button"
                  onClick={() => setMonthlyOpen(false)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-outline-variant px-5 text-sm font-semibold"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
