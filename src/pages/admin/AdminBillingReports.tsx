import React, { useState } from 'react';
import {
  Banknote,
  CreditCard,
  Download,
  Edit3,
  FileText,
  Info,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  X,
} from 'lucide-react';
import type { BillWithStatus, Payment, Pickup } from '../../types/database';
import {
  buildWhatsAppBillUrl,
  exportRowsToCsv,
  formatDateId,
  formatPeriod,
  formatRupiah,
  getMonthName,
} from '../../lib/format';
import {
  generateMonthlyBills,
  recordCashPayment,
  updateUnpaidBillAmount,
} from '../../services/dataService';
import { useToast } from '../../context/ToastContext';

interface AdminBillingSectionProps {
  villageId: string;
  villageName: string;
  bills: BillWithStatus[];
  defaultTariffAmount: number;
  onRefresh: () => Promise<void>;
  onOpenInvoice: (bill: BillWithStatus) => void;
}

export function AdminBillingSection({
  villageId,
  villageName,
  bills,
  defaultTariffAmount,
  onRefresh,
  onOpenInvoice,
}: AdminBillingSectionProps) {
  const { showToast } = useToast();
  const [filter, setFilter] = useState<'all' | 'due_soon' | 'overdue' | 'paid'>('all');
  const [genOpen, setGenOpen] = useState(false);

  const now = new Date();
  const [genMonth, setGenMonth] = useState(now.getMonth() + 1);
  const [genYear, setGenYear] = useState(now.getFullYear());
  const [genDueDate, setGenDueDate] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-20`
  );
  const [generating, setGenerating] = useState(false);

  // Modal Edit Nominal Tagihan Belum Lunas (Override Individual)
  const [editingBill, setEditingBill] = useState<BillWithStatus | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');
  const [savingBillEdit, setSavingBillEdit] = useState(false);

  const filtered = bills.filter((b) => (filter === 'all' ? true : b.billing_state === filter));

  const openEditBillModal = (bill: BillWithStatus) => {
    setEditingBill(bill);
    setEditAmount(String(bill.amount));
    setEditNote(bill.adjustment_note || '');
  };

  const handleSaveBillAmount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBill) return;
    const numericAmount = Math.max(0, Math.round(Number(editAmount) || 0));
    setSavingBillEdit(true);
    try {
      await updateUnpaidBillAmount({
        bill_id: editingBill.id,
        amount: numericAmount,
        adjustment_note: editNote,
      });
      setEditingBill(null);
      showToast(
        'Nominal tagihan diperbarui',
        `Tagihan ${editingBill.invoice_number} disesuaikan menjadi ${formatRupiah(numericAmount)}.`
      );
      await onRefresh();
    } catch (err) {
      showToast('Gagal mengubah nominal tagihan', err instanceof Error ? err.message : '', 'error');
    } finally {
      setSavingBillEdit(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await generateMonthlyBills({
        village_id: villageId,
        month: genMonth,
        year: genYear,
        due_date: genDueDate,
        default_amount: defaultTariffAmount,
      });
      setGenOpen(false);
      showToast(
        'Tagihan bulanan diterbitkan',
        `${res.createdCount} tagihan baru dibuat (${res.skippedCount} sudah ada sebelumnya).`
      );
      await onRefresh();
    } catch (err) {
      showToast('Gagal menerbitkan tagihan', err instanceof Error ? err.message : '', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleCashMark = async (bill: BillWithStatus) => {
    try {
      await recordCashPayment({
        bill_id: bill.id,
        amount: bill.amount,
      });
      showToast(
        'Pembayaran tunai tercatat',
        `Tagihan ${bill.invoice_number} atas nama ${bill.customer_name} ditandai lunas.`
      );
      await onRefresh();
    } catch (err) {
      showToast('Gagal mencatat pembayaran', err instanceof Error ? err.message : '', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-outline-variant bg-surface p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              Tagihan &amp; Invoice Bulanan
            </h2>
            <p className="mt-1 text-sm text-on-surface-muted">
              Terbitkan tagihan bulanan serentak, saring status jatuh tempo, kirim pengingat WA,
              atau cetak invoice digital.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setGenOpen(true)}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-on-primary transition hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Terbitkan Tagihan Bulanan
          </button>
        </div>

        {/* Filter Status */}
        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { id: 'all', label: `Semua (${bills.length})` },
            {
              id: 'due_soon',
              label: `Akan Jatuh Tempo (${bills.filter((b) => b.billing_state === 'due_soon').length})`,
            },
            {
              id: 'overdue',
              label: `Menunggak (${bills.filter((b) => b.billing_state === 'overdue').length})`,
            },
            {
              id: 'paid',
              label: `Lunas (${bills.filter((b) => b.billing_state === 'paid').length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`min-h-[40px] rounded-2xl px-4 text-xs font-bold transition ${
                filter === tab.id
                  ? 'bg-primary text-on-primary'
                  : 'border border-outline-variant bg-mint/60 text-on-surface-muted hover:border-emerald hover:text-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Daftar Tagihan */}
        <div className="mt-5 space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-mint p-6 text-center text-sm text-on-surface-muted">
              Tidak ada tagihan yang sesuai dengan filter status ini.
            </div>
          ) : (
            filtered.map((bill) => {
              const badge =
                bill.billing_state === 'paid'
                  ? { label: 'Lunas', cls: 'bg-status-success-bg text-status-success-text' }
                  : bill.billing_state === 'overdue'
                  ? { label: 'Menunggak', cls: 'bg-status-danger-bg text-status-danger-text' }
                  : bill.billing_state === 'due_soon'
                  ? { label: 'Akan Jatuh Tempo', cls: 'bg-status-warning-bg text-status-warning-text' }
                  : { label: 'Belum Dibayar', cls: 'bg-surface-muted text-on-surface-muted' };

              return (
                <div
                  key={bill.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant p-4 transition hover:bg-mint/40 lg:flex-row lg:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold text-on-surface">
                        {bill.customer_name}
                      </span>
                      <span className={`rounded-xl px-2.5 py-0.5 text-xs font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                    <p className="font-mono text-xs text-on-surface-muted tabular-nums">
                      {bill.invoice_number} · {formatPeriod(bill.month, bill.year)} · Jatuh tempo{' '}
                      {formatDateId(bill.due_date)}
                    </p>
                    {bill.adjustment_note && (
                      <p className="inline-flex items-center gap-1 rounded-lg bg-mint px-2.5 py-0.5 text-[11px] font-medium text-primary">
                        <Info className="h-3 w-3 shrink-0 text-emerald" />
                        Catatan penyesuaian: {bill.adjustment_note}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="mr-2 font-mono text-base font-bold text-primary tabular-nums">
                      {formatRupiah(bill.amount)}
                    </span>

                    {bill.status === 'unpaid' && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditBillModal(bill)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3.5 text-xs font-bold text-primary hover:border-emerald hover:bg-mint"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit Nominal
                        </button>
                        <a
                          href={buildWhatsAppBillUrl(bill, villageName)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-outline-variant bg-mint px-3.5 text-xs font-semibold text-primary hover:border-emerald"
                        >
                          <MessageCircle className="h-4 w-4 text-emerald" />
                          {bill.billing_state === 'overdue' ? 'Tagih via WA' : 'Ingatkan via WA'}
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCashMark(bill)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald px-3.5 text-xs font-bold text-on-emerald hover:bg-emerald/90"
                        >
                          <Banknote className="h-4 w-4" />
                          Lunasi Tunai
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenInvoice(bill)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3.5 text-xs font-semibold text-on-surface hover:bg-surface-muted"
                    >
                      <Receipt className="h-4 w-4 text-primary" />
                      Invoice
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Modal Terbitkan Tagihan Bulanan */}
      {genOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-deep/60 p-4 backdrop-blur-xs"
          onClick={() => setGenOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-outline-variant bg-surface p-6 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-on-surface">
                Terbitkan Tagihan Bulanan
              </h3>
              <button
                type="button"
                onClick={() => setGenOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-outline-variant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-on-surface-muted">
              Sistem menerbitkan tagihan otomatis untuk seluruh warga berstatus Aktif yang belum
              memiliki tagihan pada periode terpilih, menggunakan{' '}
              <strong>tarif bulanan terbaru</strong> dari menu Tarif &amp; Jadwal.
            </p>

            <form onSubmit={handleGenerate} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface">Bulan</label>
                  <select
                    value={genMonth}
                    onChange={(e) => setGenMonth(Number(e.target.value))}
                    className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-3.5 py-3 text-sm"
                  >
                    {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                      <option key={m} value={m}>
                        {getMonthName(m)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface">Tahun</label>
                  <input
                    type="number"
                    min={2024}
                    max={2035}
                    value={genYear}
                    onChange={(e) => setGenYear(Number(e.target.value))}
                    className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-3.5 py-3 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface">
                  Tanggal Jatuh Tempo *
                </label>
                <input
                  type="date"
                  required
                  value={genDueDate}
                  onChange={(e) => setGenDueDate(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-3.5 py-3 font-mono text-sm tabular-nums"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={generating}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary/90 disabled:opacity-60"
                >
                  {generating ? 'Menerbitkan...' : 'Terbitkan Tagihan'}
                </button>
                <button
                  type="button"
                  onClick={() => setGenOpen(false)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-outline-variant px-5 text-sm font-semibold"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Edit Nominal Tagihan Belum Lunas */}
      {editingBill && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-deep/60 p-4 backdrop-blur-xs"
          onClick={() => setEditingBill(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-outline-variant bg-surface p-6 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-on-surface">
                  Edit Nominal Tagihan
                </h3>
                <p className="font-mono text-xs text-on-surface-muted">
                  {editingBill.invoice_number} · {editingBill.customer_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBill(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-outline-variant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-2xl bg-mint px-4 py-3 text-xs">
              <span className="text-on-surface-muted">Nominal Saat Ini</span>
              <span className="font-mono font-bold text-primary tabular-nums">
                {formatRupiah(editingBill.amount)}
              </span>
            </div>

            <form onSubmit={handleSaveBillAmount} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface">
                  Nominal Baru (Rp) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  step={500}
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  placeholder="Contoh: 15000"
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 font-mono text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface">
                  Alasan / Catatan Penyesuaian (Opsional)
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Mis. Diskon lansia, subsidi RT, atau penyesuaian tunggakan"
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingBillEdit}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary/90 disabled:opacity-60"
                >
                  {savingBillEdit ? 'Menyimpan...' : 'Simpan Nominal'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingBill(null)}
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

interface AdminReportsSectionProps {
  villageName: string;
  bills: BillWithStatus[];
  payments: Payment[];
  pickups: Pickup[];
}

export function AdminReportsSection({
  villageName,
  bills,
  payments,
  pickups,
}: AdminReportsSectionProps) {
  const { showToast } = useToast();

  const onlinePayments = payments.filter((p) => p.method === 'online');
  const cashPayments = payments.filter((p) => p.method === 'cash');
  const onlineTotal = onlinePayments.reduce((s, p) => s + p.amount, 0);
  const cashTotal = cashPayments.reduce((s, p) => s + p.amount, 0);
  const grandTotal = onlineTotal + cashTotal;
  const onlinePct = grandTotal > 0 ? Math.round((onlineTotal / grandTotal) * 100) : 0;
  const cashPct = grandTotal > 0 ? 100 - onlinePct : 0;

  const excessPayments = payments.filter((p) => p.is_excess);

  const overdueBills = bills.filter((b) => b.billing_state === 'overdue');
  const overdueTotal = overdueBills.reduce((s, b) => s + b.amount, 0);

  const handleExportCsv = () => {
    exportRowsToCsv(
      `laporan-kas-${villageName.toLowerCase().replace(/\s+/g, '-')}.csv`,
      ['Kode Transaksi', 'No. Invoice', 'Nama Warga', 'Metode', 'Nominal Pokok (Rp)', 'Biaya Admin (Rp)', 'Tanggal Bayar', 'Catatan'],
      payments.map((p) => [
        p.transaction_code,
        p.invoice_number || '-',
        p.customer_name || 'Warga',
        p.method === 'online' ? 'Online (Midtrans)' : 'Tunai (Petugas)',
        p.amount,
        p.admin_fee,
        formatDateId(p.paid_at),
        p.is_excess ? 'Kelebihan bayar' : '',
      ])
    );
    showToast('Laporan CSV diunduh', 'File rekap pemasukan kas desa tersimpan di perangkat Anda.');
  };

  return (
    <div className="space-y-6">
      {/* Rekap Online vs Tunai */}
      <div className="rounded-3xl border border-outline-variant bg-surface p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              Rekap Pemasukan Kas — {villageName}
            </h2>
            <p className="mt-1 text-sm text-on-surface-muted">
              Perbandingan pembayaran Online (Midtrans) dan Tunai via Petugas. 100% iuran pokok
              masuk ke kas desa.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary/90"
            >
              <Download className="h-4 w-4" />
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-outline-variant bg-surface px-5 text-sm font-semibold text-on-surface hover:bg-surface-muted"
            >
              <Printer className="h-4 w-4" />
              Cetak
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-2 font-semibold text-on-surface">
                <CreditCard className="h-4 w-4 text-primary" />
                Online (Midtrans QRIS / VA / E-Wallet) — {onlinePayments.length} transaksi
              </span>
              <span className="font-mono font-bold text-primary tabular-nums">
                {formatRupiah(onlineTotal)} ({onlinePct}%)
              </span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${onlinePct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-2 font-semibold text-on-surface">
                <Banknote className="h-4 w-4 text-emerald" />
                Tunai via Petugas / Admin Desa — {cashPayments.length} transaksi
              </span>
              <span className="font-mono font-bold text-primary tabular-nums">
                {formatRupiah(cashTotal)} ({cashPct}%)
              </span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-emerald transition-all duration-500"
                style={{ width: `${cashPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-outline-variant pt-5 sm:grid-cols-2">
          <div className="rounded-2xl bg-mint p-4">
            <p className="text-xs font-semibold text-on-surface-muted">Total Pemasukan Tercatat</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-primary tabular-nums">
              {formatRupiah(grandTotal)}
            </p>
          </div>
          <div className="rounded-2xl bg-status-danger-bg p-4">
            <p className="text-xs font-semibold text-status-danger-text">
              Total Tunggakan ({overdueBills.length} tagihan)
            </p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-status-danger-text tabular-nums">
              {formatRupiah(overdueTotal)}
            </p>
          </div>
        </div>
      </div>

      {excessPayments.length > 0 && (
        <div className="rounded-3xl border border-outline-variant bg-status-warning-bg p-6 text-status-warning-text">
          <h3 className="font-display text-base font-bold">
            Kelebihan Bayar ({excessPayments.length} transaksi)
          </h3>
          <p className="mt-1 text-sm">
            Tagihan berikut dibayar lebih dari sekali. Uangnya sudah termasuk dalam rekap di atas
            dan perlu dikembalikan atau diselesaikan dengan warga.
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {excessPayments.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2">
                <span>
                  {p.customer_name} · {p.invoice_number || '-'} · {p.transaction_code}
                </span>
                <span className="font-mono font-bold tabular-nums">{formatRupiah(p.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Daftar Tunggakan & Log Pengangkutan */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-outline-variant bg-surface p-6">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-on-surface">
            <FileText className="h-4 w-4 text-status-danger-text" />
            Daftar Warga Menunggak ({overdueBills.length})
          </h3>
          <div className="mt-4 space-y-2.5">
            {overdueBills.length === 0 ? (
              <p className="rounded-2xl bg-mint p-4 text-sm text-on-surface-muted">
                Tidak ada tunggakan saat ini.
              </p>
            ) : (
              overdueBills.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-outline-variant p-3.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-on-surface">{b.customer_name}</p>
                    <p className="font-mono text-xs text-on-surface-muted tabular-nums">
                      {b.invoice_number} · Jatuh tempo {formatDateId(b.due_date)}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-status-danger-text tabular-nums">
                    {formatRupiah(b.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-outline-variant bg-surface p-6">
          <h3 className="font-display text-base font-bold text-on-surface">
            Log Pengangkutan Terbaru ({pickups.length})
          </h3>
          <div className="mt-4 space-y-2.5">
            {pickups.length === 0 ? (
              <p className="rounded-2xl bg-mint p-4 text-sm text-on-surface-muted">
                Belum ada catatan pengangkutan sampah.
              </p>
            ) : (
              pickups.slice(0, 8).map((pk) => (
                <div
                  key={pk.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-outline-variant p-3.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-on-surface">{pk.customer_name}</p>
                    <p className="truncate text-xs text-on-surface-muted">
                      {formatDateId(pk.pickup_date)} · Petugas: {pk.petugas_name}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-bold ${
                      pk.status === 'picked_up'
                        ? 'bg-status-success-bg text-status-success-text'
                        : 'bg-status-warning-bg text-status-warning-text'
                    }`}
                  >
                    {pk.status === 'picked_up' ? 'Diangkut' : 'Terlewat'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
