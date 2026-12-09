import type { BillingState, BillWithStatus } from '../types/database';

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumberId(num: number): string {
  return new Intl.NumberFormat('id-ID').format(num);
}

export function getMonthName(month: number): string {
  return BULAN_ID[Math.max(0, Math.min(11, month - 1))] || 'Januari';
}

export function formatPeriod(month: number, year: number): string {
  return `${getMonthName(month)} ${year}`;
}

export function formatDateId(dateInput: string | Date): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatShortDateId(dateInput: string | Date): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function calculateQrisAdminFee(amount: number): number {
  return Math.max(500, Math.ceil(amount * 0.007));
}

export function computeBillingState(status: 'paid' | 'unpaid', dueDateStr: string): {
  billing_state: BillingState;
  days_until_due: number;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${dueDateStr.slice(0, 10)}T00:00:00`);
  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (status === 'paid') {
    return { billing_state: 'paid', days_until_due: diffDays };
  }
  if (diffDays < 0) {
    return { billing_state: 'overdue', days_until_due: diffDays };
  }
  if (diffDays <= 3) {
    return { billing_state: 'due_soon', days_until_due: diffDays };
  }
  return { billing_state: 'unpaid', days_until_due: diffDays };
}

export function normalizeWaPhone(phone: string | null | undefined): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '6281200000000';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return `62${digits}`;
}

export function buildWhatsAppBillUrl(bill: BillWithStatus, villageName: string): string {
  const phone = normalizeWaPhone(bill.customer_phone);
  const period = formatPeriod(bill.month, bill.year);
  const due = formatDateId(bill.due_date);
  const amount = formatRupiah(bill.amount);
  const statusText =
    bill.billing_state === 'overdue'
      ? `telah melewati jatuh tempo (${due})`
      : `akan jatuh tempo pada ${due}`;

  const message =
    `Halo Bapak/Ibu ${bill.customer_name || 'Warga'},\n\n` +
    `Pengingat tagihan iuran pengangkutan sampah ${villageName} melalui Desalink:\n` +
    `• No. Invoice: ${bill.invoice_number}\n` +
    `• Periode: ${period}\n` +
    `• Nominal: ${amount}\n` +
    `• Status: ${statusText}\n\n` +
    `Pembayaran dapat dilakukan secara online (QRIS/VA/E-Wallet) di aplikasi Desalink atau tunai saat petugas pengangkutan datang. Terima kasih telah menjaga kebersihan lingkungan desa.`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppPartnerUrl(
  villageName: string,
  district: string,
  contactName: string
): string {
  const message =
    `Halo Tim Desalink,\n` +
    `Saya ${contactName} dari ${villageName} (${district}). ` +
    `Kami berminat mengajukan kemitraan pengelolaan layanan sampah desa melalui platform Desalink.`;
  return `https://wa.me/6281234567890?text=${encodeURIComponent(message)}`;
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [headers.map(escapeCell).join(';'), ...rows.map((r) => r.map(escapeCell).join(';'))];
  const blob = new Blob([`\ufeff${csvLines.join('\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
