import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Info,
  Loader2,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { VillageReceiptModal } from '../../components/VillageReceiptModal';
import { initiateVillagePayment, verifyVillagePayment } from '../../services/dataService';
import type { Village, VillageInvoice } from '../../types/database';
import { formatDateId, formatPeriod, formatRupiah } from '../../lib/format';
import { useToast } from '../../context/ToastContext';

interface AdminVillageBillingProps {
  village: Village | null;
  villageName: string;
  invoices: VillageInvoice[];
  migrationNeeded?: boolean;
  onRefresh: () => Promise<void>;
}

function formatBillingPeriodLabel(period: string | null): string {
  if (!period) return 'Sekali Bayar (Aktivasi Awal)';
  const [yStr, mStr] = period.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (y && m) return formatPeriod(m, y);
  return period;
}

function getDueDays(dueDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${dueDate.slice(0, 10)}T00:00:00`);
  return Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function AdminVillageBilling({
  village,
  villageName,
  invoices,
  migrationNeeded = false,
  onRefresh,
}: AdminVillageBillingProps) {
  const { showToast } = useToast();

  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<{
    orderId: string;
    invoiceId: string;
    amount: number;
  } | null>(null);
  const [receiptInvoice, setReceiptInvoice] = useState<VillageInvoice | null>(null);

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const activeUnpaidInvoice = useMemo(
    () =>
      invoices.find((inv) => inv.status === 'unpaid' && inv.type === 'activation') ||
      invoices.find((inv) => inv.status === 'unpaid') ||
      null,
    [invoices]
  );

  const paidInvoices = useMemo(
    () => invoices.filter((inv) => inv.status === 'paid'),
    [invoices]
  );

  const isSuspended = village?.subscription_status === 'suspended';

  const scheduleRefreshRetries = () => {
    void onRefresh();
    const t1 = window.setTimeout(() => void onRefresh(), 1800);
    const t2 = window.setTimeout(() => void onRefresh(), 4000);
    timersRef.current.push(t1, t2);
  };

  const handlePayVillageBill = async (invoice: VillageInvoice) => {
    setPayingInvoiceId(invoice.id);
    setPendingOrder(null);
    try {
      const paymentInit = await initiateVillagePayment(invoice.id);
      const snapToken = paymentInit.token || paymentInit.snap_token;

      if (typeof window !== 'undefined' && window.snap?.pay) {
        window.snap.pay(snapToken, {
          onSuccess: async (result) => {
            setPayingInvoiceId(null);
            setPendingOrder(null);
            const settledOrderId =
              typeof result?.order_id === 'string' && result.order_id
                ? result.order_id
                : paymentInit.order_id;
            showToast(
              'Pembayaran Desa Berhasil!',
              `Transaksi ${settledOrderId} lunas. Memperbarui status langganan desa...`
            );
            await verifyVillagePayment(settledOrderId, invoice.id).catch(() => null);
            scheduleRefreshRetries();
          },
          onPending: () => {
            setPayingInvoiceId(null);
            setPendingOrder({
              orderId: paymentInit.order_id,
              invoiceId: invoice.id,
              amount: invoice.amount,
            });
            showToast(
              'Menunggu Pembayaran',
              `Selesaikan transaksi untuk kode order ${paymentInit.order_id}.`,
              'info'
            );
          },
          onError: (result) => {
            setPayingInvoiceId(null);
            showToast(
              'Pembayaran Gagal',
              result?.status_message || 'Terjadi kendala saat memproses pembayaran.',
              'error'
            );
          },
          onClose: () => {
            setPayingInvoiceId(null);
            showToast(
              'Jendela Pembayaran Ditutup',
              'Anda dapat melanjutkan pembayaran kapan saja melalui tombol Bayar Sekarang.',
              'info'
            );
          },
        });
        return;
      }

      if (paymentInit.redirect_url) {
        setPayingInvoiceId(null);
        window.open(paymentInit.redirect_url, '_blank', 'noopener,noreferrer');
        setPendingOrder({
          orderId: paymentInit.order_id,
          invoiceId: invoice.id,
          amount: invoice.amount,
        });
        showToast(
          'Halaman Midtrans Dibuka',
          `Selesaikan pembayaran untuk Order ${paymentInit.order_id}, lalu klik Periksa Status.`,
          'info'
        );
        return;
      }

      throw new Error('Script Midtrans Snap belum dimuat. Muat ulang halaman dan coba lagi.');
    } catch (err) {
      setPayingInvoiceId(null);
      showToast(
        'Gagal Memulai Pembayaran',
        err instanceof Error ? err.message : 'Coba beberapa saat lagi.',
        'error'
      );
    }
  };

  const handleCheckPending = async () => {
    setRefreshing(true);
    try {
      if (pendingOrder) {
        const verified = await verifyVillagePayment(pendingOrder.orderId, pendingOrder.invoiceId);
        if (verified.settled) {
          setPendingOrder(null);
          showToast(
            'Pembayaran Terkonfirmasi Lunas!',
            `Langganan ${villageName} aktif kembali secara otomatis.`
          );
          await onRefresh();
          return;
        }
      }
      await onRefresh();
      showToast('Status Diperbarui', 'Data tagihan desa telah disinkronkan.', 'info');
    } finally {
      setRefreshing(false);
    }
  };

  const dueDays = activeUnpaidInvoice ? getDueDays(activeUnpaidInvoice.due_date) : null;

  return (
    <div className="space-y-6">
      {/* SOFT-LOCK SUSPENDED NOTICE */}
      {isSuspended && (
        <div className="flex items-start gap-3.5 rounded-3xl border-2 border-status-danger-text/20 bg-status-danger-bg p-5 text-status-danger-text shadow-soft">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-status-danger-text/10 text-status-danger-text">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-base font-extrabold">
              Akses Portal {villageName} Sedang Ditangguhkan
            </h2>
            <p className="mt-1 text-xs leading-relaxed">
              Karena terdapat tagihan kemitraan DesaLink yang melewati jatuh tempo, menu pengelolaan
              desa lainnya dibatasi sementara. Segera lunasi tagihan di bawah ini melalui Midtrans
              Snap untuk memulihkan seluruh akses portal secara otomatis.
            </p>
          </div>
        </div>
      )}

      {migrationNeeded && (
        <div className="rounded-2xl border border-status-warning-text/20 bg-status-warning-bg p-4 text-xs text-status-warning-text">
          <p className="font-display text-sm font-bold">
            Sistem Tagihan Kemitraan Belum Diaktifkan di Database
          </p>
          <p className="mt-1">
            Minta Super Admin menjalankan file migrasi{' '}
            <code className="font-mono font-bold">supabase/supabase_village_billing.sql</code> di
            Supabase SQL Editor.
          </p>
        </div>
      )}

      {/* RINGKASAN STATUS LANGGANAN DESA */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-outline-variant bg-surface p-5">
          <p className="text-xs font-semibold text-on-surface-muted">Status Langganan</p>
          <p className="mt-2 font-display text-xl font-extrabold text-primary">
            {isSuspended
              ? 'Ditangguhkan'
              : village?.subscription_status === 'active'
              ? 'Aktif'
              : village?.subscription_status === 'due_soon'
              ? 'Segera Jatuh Tempo'
              : village?.subscription_status === 'overdue'
              ? 'Menunggak'
              : 'Menunggu Aktivasi'}
          </p>
          <p className="mt-1 text-xs text-on-surface-muted">{villageName}</p>
        </div>

        <div className="rounded-3xl border border-outline-variant bg-surface p-5">
          <p className="text-xs font-semibold text-on-surface-muted">Status Aktivasi Awal</p>
          <p className="mt-2 font-display text-xl font-extrabold text-primary">
            {village?.activation_paid ? 'Sudah Lunas' : 'Belum Lunas'}
          </p>
          <p className="mt-1 text-xs text-on-surface-muted">Sekali bayar Rp 500.000</p>
        </div>

        <div className="rounded-3xl border border-outline-variant bg-surface p-5">
          <p className="text-xs font-semibold text-on-surface-muted">Masa Aktif Hingga</p>
          <p className="mt-2 font-mono text-lg font-extrabold text-primary tabular-nums">
            {village?.subscription_expires_at
              ? formatDateId(village.subscription_expires_at)
              : '—'}
          </p>
          <p className="mt-1 text-xs text-on-surface-muted">Langganan Rp 250.000 / bulan</p>
        </div>
      </div>

      {/* BANNER PENDING MIDTRANS */}
      {pendingOrder && activeUnpaidInvoice && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald/40 bg-surface p-4 shadow-xs sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-emerald" />
            <div>
              <p className="font-display text-sm font-bold text-on-surface">
                Menunggu penyelesaian pembayaran desa...
              </p>
              <p className="mt-0.5 text-xs text-on-surface-muted">
                Order ID:{' '}
                <span className="font-mono font-bold text-primary">{pendingOrder.orderId}</span> ·{' '}
                {formatRupiah(pendingOrder.amount)}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={refreshing}
            onClick={handleCheckPending}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-outline-variant bg-mint px-4 text-xs font-bold text-primary hover:border-emerald"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Periksa Status
          </button>
        </div>
      )}

      {/* ACTIVE BILL CARD */}
      {activeUnpaidInvoice ? (
        <div className="overflow-hidden rounded-3xl border border-outline-variant bg-surface shadow-soft">
          <div className="bg-gradient-to-r from-primary to-primary/90 px-6 py-5 text-white">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-lime">
                  <Receipt className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                    {activeUnpaidInvoice.type === 'activation'
                      ? 'Tagihan Aktivasi Awal Platform'
                      : `Tagihan Langganan Bulanan · ${formatBillingPeriodLabel(
                          activeUnpaidInvoice.billing_period
                        )}`}
                  </p>
                  <p className="mt-0.5 font-mono text-base font-extrabold text-white tabular-nums">
                    {activeUnpaidInvoice.invoice_number}
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                  dueDays !== null && dueDays < 0
                    ? 'bg-status-danger-text text-white'
                    : dueDays !== null && dueDays <= 7
                    ? 'bg-lime text-on-lime'
                    : 'bg-white/20 text-white'
                }`}
              >
                {dueDays !== null && dueDays < 0 ? (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Menunggak ({Math.abs(dueDays)} hari)
                  </>
                ) : dueDays !== null && dueDays <= 7 ? (
                  <>
                    <Clock className="h-3.5 w-3.5" />
                    Jatuh Tempo {dueDays <= 0 ? 'Hari Ini' : `${dueDays} Hari Lagi`}
                  </>
                ) : (
                  'Belum Dibayar'
                )}
              </span>
            </div>
          </div>

          <div className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-on-surface-muted">
                  {activeUnpaidInvoice.type === 'activation'
                    ? 'Aktivasi Awal Rp 500.000'
                    : 'Langganan Bulanan Rp 250.000'}
                </p>
                <p className="mt-1 font-mono text-3xl font-extrabold text-primary tabular-nums sm:text-4xl">
                  {formatRupiah(activeUnpaidInvoice.amount)}
                </p>
              </div>

              <div className="inline-flex items-center gap-2.5 rounded-2xl border border-outline-variant bg-mint px-4 py-3">
                <CalendarDays className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-[11px] font-semibold text-on-surface-muted">Jatuh Tempo</p>
                  <p className="font-mono text-xs font-bold text-on-surface tabular-nums">
                    {formatDateId(activeUnpaidInvoice.due_date)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-on-surface-muted">
              <span className="inline-flex items-center gap-1 rounded-xl border border-outline-variant bg-mint/60 px-3 py-1.5 font-bold text-primary">
                <QrCode className="h-3.5 w-3.5 text-emerald" />
                QRIS
              </span>
              <span className="inline-flex items-center gap-1 rounded-xl border border-outline-variant bg-mint/60 px-3 py-1.5 font-bold text-primary">
                <CreditCard className="h-3.5 w-3.5 text-emerald" />
                Virtual Account
              </span>
              <span className="inline-flex items-center gap-1 rounded-xl border border-outline-variant bg-mint/60 px-3 py-1.5 font-bold text-primary">
                <Wallet className="h-3.5 w-3.5 text-emerald" />
                E-Wallet
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald" />
                Diproses aman via Midtrans Snap
              </span>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                disabled={payingInvoiceId === activeUnpaidInvoice.id}
                onClick={() => handlePayVillageBill(activeUnpaidInvoice)}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-lime px-6 text-sm font-extrabold text-on-lime shadow-sm transition hover:brightness-95 disabled:opacity-70"
              >
                {payingInvoiceId === activeUnpaidInvoice.id ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyiapkan Midtrans Snap...
                  </>
                ) : (
                  <>
                    <CreditCard className="h-4 w-4" />
                    Bayar Sekarang
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-4 rounded-3xl border border-emerald/35 bg-gradient-to-br from-mint via-surface to-status-success-bg/60 p-6 shadow-soft">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-lime">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold text-primary">
              Seluruh Tagihan Langganan {villageName} Sudah Lunas
            </h2>
            <p className="mt-1 text-sm text-on-surface-muted">
              Terima kasih telah menjaga kelancaran operasional platform digital desa Anda. Kuitansi
              SPJ tersedia pada riwayat pembayaran di bawah ini.
            </p>
          </div>
        </div>
      )}

      {/* PAYMENT HISTORY TABLE (SPJ KUITANSI) */}
      <div className="rounded-3xl border border-outline-variant bg-surface p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              Riwayat Pembayaran &amp; Kuitansi SPJ ({paidInvoices.length})
            </h2>
            <p className="mt-0.5 text-xs text-on-surface-muted">
              Cetak kuitansi resmi DesaLink untuk kebutuhan pelaporan keuangan / SPJ Desa.
            </p>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          {paidInvoices.length === 0 ? (
            <p className="rounded-2xl bg-mint p-6 text-center text-sm text-on-surface-muted">
              Belum ada riwayat pembayaran tagihan kemitraan yang lunas.
            </p>
          ) : (
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead>
                <tr className="border-b border-outline-variant text-xs font-semibold uppercase text-on-surface-muted">
                  <th className="pb-3">No. Invoice</th>
                  <th className="pb-3">Jenis / Periode</th>
                  <th className="pb-3">Tanggal Lunas</th>
                  <th className="pb-3 text-right">Nominal</th>
                  <th className="pb-3 text-right">Kuitansi SPJ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {paidInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-mint/40">
                    <td className="py-3.5 font-mono text-xs font-bold text-primary tabular-nums">
                      {inv.invoice_number}
                    </td>
                    <td className="py-3.5 text-xs font-semibold text-on-surface">
                      {inv.type === 'activation'
                        ? 'Aktivasi Awal Platform'
                        : `Langganan ${formatBillingPeriodLabel(inv.billing_period)}`}
                    </td>
                    <td className="py-3.5 font-mono text-xs text-on-surface-muted tabular-nums">
                      {inv.paid_at ? formatDateId(inv.paid_at) : formatDateId(inv.due_date)}
                    </td>
                    <td className="py-3.5 text-right font-mono font-bold text-primary tabular-nums">
                      {formatRupiah(inv.amount)}
                    </td>
                    <td className="py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setReceiptInvoice(inv)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-outline-variant bg-mint px-3.5 text-xs font-bold text-primary transition hover:border-emerald hover:bg-primary hover:text-white"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Cetak Kuitansi
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <VillageReceiptModal
        invoice={receiptInvoice}
        villageName={villageName}
        onClose={() => setReceiptInvoice(null)}
      />
    </div>
  );
}
