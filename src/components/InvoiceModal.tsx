import { Printer, X, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { BillWithStatus } from '../types/database';
import {
  calculateQrisAdminFee,
  formatDateId,
  formatPeriod,
  formatRupiah,
} from '../lib/format';

interface InvoiceModalProps {
  bill: BillWithStatus | null;
  onClose: () => void;
}

export function InvoiceModal({ bill, onClose }: InvoiceModalProps) {
  if (!bill) return null;

  const isPaid = bill.status === 'paid';
  const adminFee = isPaid
    ? bill.payment_admin_fee ?? 0
    : calculateQrisAdminFee(bill.amount);
  const totalAmount = bill.amount + adminFee;

  const statusMeta =
    bill.billing_state === 'paid'
      ? {
          label: 'Lunas',
          bg: 'bg-status-success-bg text-status-success-text',
          icon: <CheckCircle2 className="h-4 w-4" />,
        }
      : bill.billing_state === 'overdue'
      ? {
          label: 'Menunggak',
          bg: 'bg-status-danger-bg text-status-danger-text',
          icon: <AlertTriangle className="h-4 w-4" />,
        }
      : bill.billing_state === 'due_soon'
      ? {
          label: 'Akan Jatuh Tempo',
          bg: 'bg-status-warning-bg text-status-warning-text',
          icon: <Clock className="h-4 w-4" />,
        }
      : {
          label: 'Belum Dibayar',
          bg: 'bg-surface-muted text-on-surface-muted',
          icon: <Clock className="h-4 w-4" />,
        };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-surface-deep/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
      onClick={onClose}
    >
      <div
        className="printable-invoice relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-outline-variant bg-surface p-6 shadow-elevated sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print mb-5 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
            Invoice Digital Desalink
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup invoice"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-outline-variant text-on-surface hover:bg-surface-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Kop Invoice */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-outline-variant pb-5">
          <div className="flex items-center gap-3">
            <BrandLogo variant="light" size="md" />
          </div>
          <div className="text-left sm:text-right">
            <h2
              id="invoice-modal-title"
              className="font-mono text-sm font-bold text-primary tabular-nums"
            >
              {bill.invoice_number}
            </h2>
            <p className="mt-0.5 text-xs text-on-surface-muted">
              {bill.village_name || 'Desa Mitra Desalink'}
            </p>
          </div>
        </div>

        {/* Status & Penerima */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-on-surface-muted">Ditagihkan kepada</p>
            <p className="font-display text-lg font-bold text-on-surface">
              {bill.customer_name || 'Warga Desa'}
            </p>
            <p className="text-sm text-on-surface-muted">
              {bill.customer_address || '-'}
              {bill.customer_rt_rw ? ` · ${bill.customer_rt_rw}` : ''}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${statusMeta.bg}`}
          >
            {statusMeta.icon}
            {statusMeta.label}
          </span>
        </div>

        {/* Rincian Tagihan */}
        <div className="mt-6 space-y-3 rounded-2xl border border-outline-variant bg-mint p-4 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-on-surface-muted">Periode Layanan</span>
            <span className="font-semibold text-on-surface">
              {formatPeriod(bill.month, bill.year)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-on-surface-muted">Tanggal Jatuh Tempo</span>
            <span className="font-semibold text-on-surface tabular-nums">
              {formatDateId(bill.due_date)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-on-surface-muted">Iuran Sampah Bulanan</span>
            <span className="font-mono font-semibold text-on-surface tabular-nums">
              {formatRupiah(bill.amount)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-on-surface-muted">
              Biaya Admin {isPaid && bill.payment_method === 'cash' ? '(Tunai)' : '(QRIS Online)'}
            </span>
            <span className="font-mono font-semibold text-on-surface tabular-nums">
              {formatRupiah(adminFee)}
            </span>
          </div>
          <div className="flex justify-between gap-4 border-t border-dashed border-outline-variant pt-3">
            <span className="font-display text-base font-bold text-on-surface">Total Pembayaran</span>
            <span className="font-mono text-lg font-bold text-primary tabular-nums">
              {formatRupiah(totalAmount)}
            </span>
          </div>
        </div>

        {/* Metadata Transaksi */}
        <div className="mt-5 space-y-2 text-xs text-on-surface-muted">
          <div className="flex justify-between gap-4">
            <span>Kode Transaksi</span>
            <span className="font-mono font-semibold text-on-surface tabular-nums">
              {bill.payment_code || '—'}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span>Metode Pembayaran</span>
            <span className="font-semibold text-on-surface">
              {bill.payment_method === 'online'
                ? 'Online (Midtrans Snap)'
                : bill.payment_method === 'cash'
                ? 'Tunai via Petugas Desa'
                : 'Menunggu Pembayaran'}
            </span>
          </div>
          {bill.paid_at && (
            <div className="flex justify-between gap-4">
              <span>Tanggal Pembayaran</span>
              <span className="font-semibold text-on-surface tabular-nums">
                {formatDateId(bill.paid_at)}
              </span>
            </div>
          )}
        </div>

        <p className="mt-5 rounded-xl bg-surface-muted px-3.5 py-2.5 text-xs leading-relaxed text-on-surface-muted">
          100% iuran pokok masuk ke kas resmi {bill.village_name || 'Desa Mitra'}. Dokumen ini sah
          sebagai bukti tagihan dan pembayaran layanan pengangkutan sampah Desalink.
        </p>

        <div className="no-print mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition hover:bg-primary/90"
          >
            <Printer className="h-4 w-4" />
            Cetak / Simpan PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-outline-variant bg-surface px-5 py-3 text-sm font-semibold text-on-surface hover:bg-surface-muted"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
