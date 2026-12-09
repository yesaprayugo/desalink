import { CheckCircle2, Printer, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { VillageInvoice } from '../types/database';
import { formatDateId, formatPeriod, formatRupiah } from '../lib/format';

interface VillageReceiptModalProps {
  invoice: VillageInvoice | null;
  villageName: string;
  onClose: () => void;
}

function formatBillingPeriod(period: string | null): string {
  if (!period) return 'Sekali Bayar (Aktivasi Awal)';
  const [yStr, mStr] = period.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (year && month) return formatPeriod(month, year);
  return period;
}

export function VillageReceiptModal({
  invoice,
  villageName,
  onClose,
}: VillageReceiptModalProps) {
  if (!invoice) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-surface-deep/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="village-receipt-title"
      onClick={onClose}
    >
      <div
        className="printable-invoice relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-outline-variant bg-surface p-6 shadow-elevated sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print mb-5 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
            Kuitansi Resmi SPJ Desa Mitra
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kuitansi"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-outline-variant text-on-surface hover:bg-surface-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Kop Kuitansi */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-outline-variant pb-5">
          <div>
            <BrandLogo variant="light" size="md" />
            <p className="mt-1 text-xs text-on-surface-muted">
              Platform Pengelolaan Layanan Sampah Multi-Desa
            </p>
          </div>
          <div className="text-left sm:text-right">
            <h2
              id="village-receipt-title"
              className="font-mono text-sm font-bold text-primary tabular-nums"
            >
              {invoice.invoice_number}
            </h2>
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-status-success-bg px-2.5 py-0.5 text-xs font-bold text-status-success-text">
              <CheckCircle2 className="h-3.5 w-3.5" />
              LUNAS
            </span>
          </div>
        </div>

        {/* Penerima */}
        <div className="mt-5">
          <p className="text-xs font-medium text-on-surface-muted">Telah diterima pembayaran dari</p>
          <p className="mt-0.5 font-display text-lg font-extrabold text-on-surface">
            Pemerintah / BUMDes {invoice.village_name || villageName}
          </p>
          {invoice.village_district && (
            <p className="text-xs text-on-surface-muted">{invoice.village_district}</p>
          )}
        </div>

        {/* Rincian SPJ */}
        <div className="mt-5 space-y-3 rounded-2xl border border-outline-variant bg-mint p-4 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-on-surface-muted">Jenis Layanan</span>
            <span className="text-right font-semibold text-on-surface">
              {invoice.type === 'activation'
                ? 'Biaya Aktivasi Awal Platform DesaLink'
                : 'Langganan Operasional Bulanan DesaLink'}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-on-surface-muted">Periode Layanan</span>
            <span className="font-semibold text-on-surface">
              {formatBillingPeriod(invoice.billing_period)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-on-surface-muted">Tanggal Pelunasan</span>
            <span className="font-semibold text-on-surface tabular-nums">
              {invoice.paid_at ? formatDateId(invoice.paid_at) : formatDateId(invoice.due_date)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-on-surface-muted">Referensi Transaksi</span>
            <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
              {invoice.midtrans_order_id || invoice.invoice_number}
            </span>
          </div>
          <div className="flex justify-between gap-4 border-t border-dashed border-outline-variant pt-3">
            <span className="font-display text-base font-bold text-on-surface">Total Dibayarkan</span>
            <span className="font-mono text-xl font-extrabold text-primary tabular-nums">
              {formatRupiah(invoice.amount)}
            </span>
          </div>
        </div>

        <p className="mt-5 rounded-xl bg-surface-muted px-3.5 py-2.5 text-xs leading-relaxed text-on-surface-muted">
          Dokumen kuitansi digital ini diterbitkan secara otomatis oleh sistem DesaLink dan sah
          digunakan sebagai lampiran bukti pertanggungjawaban keuangan desa (SPJ).
        </p>

        <div className="no-print mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-on-primary transition hover:bg-primary/90"
          >
            <Printer className="h-4 w-4 text-lime" />
            Cetak Kuitansi / Simpan PDF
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
