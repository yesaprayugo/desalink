import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Headphones,
  Home,
  Info,
  Landmark,
  Leaf,
  Lightbulb,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Truck,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { initiateOnlinePayment, verifyOnlinePayment } from '../../services/dataService';
import type {
  BillWithStatus,
  Customer,
  Pickup,
  Profile,
  Schedule,
} from '../../types/database';
import {
  calculateQrisAdminFee,
  formatDateId,
  formatPeriod,
  formatRupiah,
  formatShortDateId,
  normalizeWaPhone,
} from '../../lib/format';

interface HomeBillsProps {
  profile: Profile | null;
  customer: Customer | null;
  bills: BillWithStatus[];
  pickups: Pickup[];
  schedules: Schedule[];
  onRefresh: () => Promise<void>;
  onSelectInvoice: (bill: BillWithStatus) => void;
}

const DAY_INDEX_MAP: Record<string, number> = {
  minggu: 0,
  ahad: 0,
  senin: 1,
  selasa: 2,
  rabu: 3,
  kamis: 4,
  jumat: 5,
  "jum'at": 5,
  sabtu: 6,
};

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function pickMatchingSchedule(schedules: Schedule[], customer: Customer | null): Schedule | null {
  if (schedules.length === 0) return null;
  const rtRw = (customer?.rt_rw || '').toLowerCase();
  if (rtRw) {
    const rwMatch = rtRw.match(/rw\s*0*(\d+)/i);
    if (rwMatch) {
      const rwNum = rwMatch[1];
      const rwRegex = new RegExp(`rw\\s*0*${rwNum}\\b`, 'i');
      const byRw = schedules.find((s) => rwRegex.test(s.area_name));
      if (byRw) return byRw;
    }
    const exact = schedules.find((s) => s.area_name.toLowerCase().includes(rtRw));
    if (exact) return exact;
  }
  return schedules[0];
}

function getNextPickupBadge(dayOfWeek: string): string | null {
  const lower = dayOfWeek.toLowerCase();
  const matchedDays: number[] = [];
  Object.entries(DAY_INDEX_MAP).forEach(([name, idx]) => {
    if (lower.includes(name) && !matchedDays.includes(idx)) {
      matchedDays.push(idx);
    }
  });
  if (matchedDays.length === 0) return null;

  const todayIdx = new Date().getDay();
  let minOffset = 7;
  let nextDayIdx = matchedDays[0];

  matchedDays.forEach((dayIdx) => {
    const offset = (dayIdx - todayIdx + 7) % 7;
    if (offset < minOffset) {
      minOffset = offset;
      nextDayIdx = dayIdx;
    }
  });

  if (minOffset === 0) return `Hari ini (${DAY_NAMES_ID[nextDayIdx]})`;
  if (minOffset === 1) return `Besok (${DAY_NAMES_ID[nextDayIdx]})`;
  return `${DAY_NAMES_ID[nextDayIdx]} (${minOffset} hari lagi)`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatDisplayPhone(phone: string | null | undefined): string {
  if (!phone) return 'Kontak via Admin Desa';
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10 && digits.length <= 13) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
  return phone;
}

export function HomeBills({
  profile,
  customer,
  bills,
  pickups,
  schedules,
  onRefresh,
  onSelectInvoice,
}: HomeBillsProps) {
  const { showToast } = useToast();

  const [payingBillId, setPayingBillId] = useState<string | null>(null);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<{
    orderId: string;
    billId: string;
    grossAmount: number;
  } | null>(null);

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const activeUnpaidBill = useMemo(
    () =>
      bills.find((b) => b.billing_state === 'overdue') ||
      bills.find((b) => b.billing_state === 'due_soon') ||
      bills.find((b) => b.status === 'unpaid') ||
      null,
    [bills]
  );

  const latestPaidBill = useMemo(
    () => bills.find((b) => b.status === 'paid') || null,
    [bills]
  );

  const assignedSchedule = useMemo(
    () => pickMatchingSchedule(schedules, customer),
    [schedules, customer]
  );

  const nextPickupBadge = useMemo(
    () => (assignedSchedule ? getNextPickupBadge(assignedSchedule.day_of_week) : null),
    [assignedSchedule]
  );

  const recentPickups = useMemo(() => pickups.slice(0, 5), [pickups]);

  const residentName = profile?.full_name || customer?.full_name || 'Warga DesaLink';
  const villageName = customer?.village_name || profile?.village_name || 'Desa Mitra';
  const registeredSince = customer?.created_at || profile?.created_at || '';

  const scheduleRefreshRetries = () => {
    void onRefresh();
    const t1 = window.setTimeout(() => {
      void onRefresh();
    }, 1800);
    const t2 = window.setTimeout(() => {
      void onRefresh();
    }, 4000);
    timersRef.current.push(t1, t2);
  };

  const handlePayNow = async (bill: BillWithStatus) => {
    setPayingBillId(bill.id);
    setPendingOrder(null);

    try {
      const paymentInit = await initiateOnlinePayment(bill);

      if (typeof window !== 'undefined' && window.snap?.pay) {
        window.snap.pay(paymentInit.snap_token, {
          onSuccess: async (result) => {
            setPayingBillId(null);
            setPendingOrder(null);
            const settledOrderId =
              typeof result?.order_id === 'string' && result.order_id
                ? result.order_id
                : paymentInit.order_id;
            showToast(
              'Pembayaran Berhasil!',
              `Transaksi ${settledOrderId} telah lunas. Memperbarui status tagihan Anda...`,
              'success'
            );
            await verifyOnlinePayment(settledOrderId, bill.id).catch(() => null);
            scheduleRefreshRetries();
          },
          onPending: () => {
            setPayingBillId(null);
            setPendingOrder({
              orderId: paymentInit.order_id,
              billId: bill.id,
              grossAmount: paymentInit.gross_amount,
            });
            showToast(
              'Menunggu Penyelesaian Pembayaran',
              `Menunggu penyelesaian pembayaran Anda... Kode Order: ${paymentInit.order_id}`,
              'info'
            );
          },
          onError: (result) => {
            setPayingBillId(null);
            showToast(
              'Pembayaran Gagal',
              result?.status_message ||
                'Terjadi kendala saat memproses pembayaran. Silakan coba kembali.',
              'error'
            );
          },
          onClose: () => {
            setPayingBillId(null);
            showToast(
              'Jendela Pembayaran Ditutup',
              'Pembayaran belum diselesaikan. Anda dapat menekan Bayar Sekarang kapan saja.',
              'info'
            );
          },
        });
        return;
      }

      if (paymentInit.redirect_url) {
        setPayingBillId(null);
        window.open(paymentInit.redirect_url, '_blank', 'noopener,noreferrer');
        setPendingOrder({
          orderId: paymentInit.order_id,
          billId: bill.id,
          grossAmount: paymentInit.gross_amount,
        });
        showToast(
          'Halaman Midtrans Dibuka',
          `Selesaikan pembayaran untuk Order ${paymentInit.order_id}, lalu tekan Periksa Status.`,
          'info'
        );
        return;
      }

      throw new Error(
        'Script Midtrans Snap belum dimuat. Periksa koneksi internet atau konfigurasi VITE_MIDTRANS_CLIENT_KEY.'
      );
    } catch (err) {
      setPayingBillId(null);
      showToast(
        'Gagal Memulai Pembayaran',
        err instanceof Error ? err.message : 'Periksa koneksi internet Anda dan coba lagi.',
        'error'
      );
    }
  };

  const handleManualRefresh = async () => {
    setRefreshingStatus(true);
    try {
      if (pendingOrder) {
        const verified = await verifyOnlinePayment(pendingOrder.orderId, pendingOrder.billId);
        if (verified.settled) {
          setPendingOrder(null);
          showToast(
            'Pembayaran Terkonfirmasi Lunas!',
            `Transaksi ${pendingOrder.orderId} telah tercatat lunas.`,
            'success'
          );
          await onRefresh();
          return;
        }
      }
      await onRefresh();
      showToast('Data Diperbarui', 'Status tagihan dan riwayat pengangkutan sudah disinkronkan.', 'info');
    } finally {
      setRefreshingStatus(false);
    }
  };

  const activeAdminFee = activeUnpaidBill ? calculateQrisAdminFee(activeUnpaidBill.amount) : 0;
  const activeGrossTotal = activeUnpaidBill ? activeUnpaidBill.amount + activeAdminFee : 0;

  const googleMapsUrl =
    customer?.latitude != null && customer?.longitude != null
      ? `https://www.google.com/maps?q=${customer.latitude},${customer.longitude}`
      : null;

  return (
    <div className="space-y-4 md:space-y-5">
      {/* 1. HERO BANNER (FULL WIDTH LUSH GREEN VILLAGE PHOTO + LEFT-TO-TRANSPARENT OVERLAY) */}
      <section className="relative overflow-hidden rounded-2xl bg-primary shadow-sm sm:rounded-3xl">
        {/* Foto Lanskap Desa Hijau */}
        <img
          src="/images/hero-village-bg.jpg"
          alt="Pemandangan hijau desa mitra DesaLink"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Gradient Overlay: Gelap hijau hutan di kiri -> transparan di kanan */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-surface-deep/95 via-primary/82 to-primary/15 sm:via-primary/75 sm:to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface-deep/55 via-transparent to-transparent sm:hidden"
        />

        {/* Konten Kiri */}
        <div className="relative z-10 flex flex-col justify-center px-5 py-6 sm:px-8 sm:py-9 md:min-h-[210px]">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-lime sm:text-base">
              <Leaf className="h-4 w-4 fill-lime/25 text-lime" />
              Selamat Datang,
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white drop-shadow-xs sm:text-4xl">
              {residentName}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-white/90 sm:mt-2 sm:text-sm">
              Kelola desa lebih mudah, pantau lingkungan lebih baik.
            </p>

            {/* Glassmorphism Pills — Mobile: 1 badge desa; Desktop: 2 badges berdampingan */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:mt-5">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-surface-deep/55 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
                <Home className="h-3.5 w-3.5 text-lime" />
                <span className="hidden sm:inline">Terdaftar di:</span>
                <strong className="font-bold">{villageName}</strong>
              </span>

              {registeredSince && (
                <span className="hidden items-center gap-2 rounded-full border border-white/20 bg-surface-deep/55 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md sm:inline-flex">
                  <CalendarDays className="h-3.5 w-3.5 text-lime" />
                  <span>
                    Sejak: <strong className="font-bold">{formatDateId(registeredSince)}</strong>
                  </span>
                </span>
              )}

              {customer?.status === 'pending' && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-status-warning-text/20 bg-amber-500/25 px-3 py-1.5 text-xs font-bold text-amber-100 backdrop-blur-md">
                  <Clock className="h-3.5 w-3.5" />
                  Menunggu Verifikasi
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* BANNER STATUS VERIFIKASI AKUN (CONDITIONAL) */}
      {customer?.status === 'pending' && (
        <div className="flex items-start gap-3 rounded-2xl border border-status-warning-text/20 bg-status-warning-bg px-4 py-3.5 text-status-warning-text shadow-2xs sm:px-5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-status-warning-text/15 text-status-warning-text">
            <Clock className="h-4 w-4" />
          </span>
          <div>
            <p className="font-display text-sm font-bold">
              Akun Menunggu Verifikasi Admin Desa
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-status-warning-text">
              Pendaftaran dan titik lokasi rumah Anda telah diterima. Setelah Admin Desa menyetujui
              akun Anda, jadwal pengangkutan dan tagihan bulanan akan aktif otomatis.
            </p>
          </div>
        </div>
      )}

      {customer?.status === 'rejected' && (
        <div className="flex items-start gap-3 rounded-2xl border border-status-danger-text/20 bg-status-danger-bg px-4 py-3.5 text-status-danger-text shadow-2xs sm:px-5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-status-danger-text/10 text-status-danger-text">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <div>
            <p className="font-display text-sm font-bold">Pendaftaran Belum Disetujui</p>
            <p className="mt-0.5 text-xs leading-relaxed text-status-danger-text">
              Silakan hubungi Admin Desa setempat untuk memastikan alamat dan cakupan layanan
              pengangkutan di wilayah RT/RW Anda.
            </p>
          </div>
        </div>
      )}

      {/* 2. BILL DUE ALERT BANNER (SOFT PASTEL YELLOW FOR due_soon / SOFT RED FOR overdue) */}
      {activeUnpaidBill?.billing_state === 'due_soon' && (
        <div
          role="alert"
          className="rounded-2xl border border-status-warning-text/20 bg-status-warning-bg px-4 py-3.5 shadow-2xs sm:px-5 sm:py-4"
        >
          {/* Mobile Compact Single-Row Layout (< 768px) */}
          <div className="flex items-center justify-between gap-2.5 md:hidden">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-status-warning-text/15 text-status-warning-text">
                <Clock className="h-4 w-4" />
              </span>
              <p className="font-display text-xs font-extrabold text-on-surface">
                Tagihan Segera Jatuh Tempo
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectInvoice(activeUnpaidBill)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-status-warning-text/15 px-3 py-1 font-mono text-[11px] font-bold text-status-warning-text transition hover:bg-status-warning-text/25"
            >
              {activeUnpaidBill.days_until_due <= 0
                ? 'Hari ini'
                : `${activeUnpaidBill.days_until_due} hari lagi`}
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {/* Desktop Full Alert Bar (>= 768px) */}
          <div className="hidden items-center justify-between gap-4 md:flex">
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-status-warning-text/15 text-status-warning-text">
                <Clock className="h-5 w-5" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <p className="font-display text-sm font-extrabold text-on-surface">
                    Tagihan Segera Jatuh Tempo
                  </p>
                  <span className="rounded-full bg-status-warning-text/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-status-warning-text tabular-nums">
                    {activeUnpaidBill.days_until_due <= 0
                      ? 'Hari ini'
                      : `${activeUnpaidBill.days_until_due} hari lagi`}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-status-warning-text">
                  Invoice{' '}
                  <span className="font-mono font-semibold text-on-surface">
                    {activeUnpaidBill.invoice_number}
                  </span>{' '}
                  jatuh tempo pada{' '}
                  <strong className="font-semibold text-on-surface">
                    {formatDateId(activeUnpaidBill.due_date)}
                  </strong>
                  . Selesaikan pembayaran online via Midtrans atau tunai ke petugas agar layanan
                  tetap lancar.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectInvoice(activeUnpaidBill)}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl border border-status-warning-text/20 bg-surface px-4 text-xs font-bold text-on-surface shadow-2xs transition hover:border-primary/30 hover:bg-mint"
            >
              Lihat Detail
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {activeUnpaidBill?.billing_state === 'overdue' && (
        <div
          role="alert"
          className="rounded-2xl border border-status-danger-text/20 bg-status-danger-bg px-4 py-3.5 shadow-2xs sm:px-5 sm:py-4"
        >
          {/* Mobile Compact Single-Row */}
          <div className="flex items-center justify-between gap-2.5 md:hidden">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-status-danger-text/10 text-status-danger-text">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <p className="font-display text-xs font-extrabold text-status-danger-text">
                Tagihan Menunggak
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectInvoice(activeUnpaidBill)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-status-danger-text/10 px-3 py-1 font-mono text-[11px] font-bold text-status-danger-text"
            >
              +{Math.abs(activeUnpaidBill.days_until_due)} hari
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {/* Desktop Full Alert Bar */}
          <div className="hidden items-center justify-between gap-4 md:flex">
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-status-danger-text/10 text-status-danger-text">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <p className="font-display text-sm font-extrabold text-status-danger-text">
                    Tagihan Melewati Jatuh Tempo (Menunggak)
                  </p>
                  <span className="rounded-full bg-status-danger-text/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-status-danger-text tabular-nums">
                    Terlambat {Math.abs(activeUnpaidBill.days_until_due)} hari
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-status-danger-text">
                  Invoice{' '}
                  <span className="font-mono font-semibold">{activeUnpaidBill.invoice_number}</span>{' '}
                  jatuh tempo pada <strong>{formatDateId(activeUnpaidBill.due_date)}</strong>. Mohon
                  segera lunasi agar pengangkutan sampah Anda tetap berjalan lancar.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectInvoice(activeUnpaidBill)}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl border border-status-danger-text/20 bg-surface px-4 text-xs font-bold text-status-danger-text shadow-2xs transition hover:bg-status-danger-bg"
            >
              Lihat Detail
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* BANNER INFORMASI TRANSAKSI PENDING MIDTRANS */}
      {pendingOrder && activeUnpaidBill && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-primary/20 bg-surface px-4 py-3.5 shadow-sm sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-muted text-primary">
              <Info className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-sm font-bold text-on-surface">
                Menunggu penyelesaian pembayaran Anda...
              </p>
              <p className="mt-0.5 text-xs text-on-surface-muted">
                Order ID:{' '}
                <span className="font-mono font-semibold text-primary tabular-nums">
                  {pendingOrder.orderId}
                </span>{' '}
                · Total{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {formatRupiah(pendingOrder.grossAmount)}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={refreshingStatus}
            onClick={handleManualRefresh}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-outline-variant bg-mint px-4 text-xs font-bold text-primary transition hover:bg-surface-muted disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshingStatus ? 'animate-spin' : ''}`} />
            Periksa Status
          </button>
        </div>
      )}

      {/* 3. MAIN ASYMMETRIC 2-COLUMN GRID (LEFT ~58% lg:col-span-7, RIGHT ~42% lg:col-span-5) */}
      <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN: ACTIVE BILL CARD (TAGIHAN AKTIF) */}
        <div className="flex flex-col lg:col-span-7">
          {activeUnpaidBill ? (
            <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface shadow-sm sm:rounded-3xl">
              {/* Deep Forest Green Card Header */}
              <div className="bg-gradient-to-r from-primary to-primary/90 px-5 py-4 text-white sm:px-6 sm:py-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs">
                      <FileText className="h-5 w-5 text-lime" />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                        Tagihan Aktif •{' '}
                        {formatPeriod(activeUnpaidBill.month, activeUnpaidBill.year)}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold tracking-tight text-white tabular-nums sm:text-base">
                        {activeUnpaidBill.invoice_number}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold shadow-2xs ${
                      activeUnpaidBill.billing_state === 'overdue'
                        ? 'bg-status-danger-text text-white'
                        : activeUnpaidBill.billing_state === 'due_soon'
                        ? 'bg-lime text-on-lime'
                        : 'bg-white/20 text-white'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {activeUnpaidBill.billing_state === 'overdue'
                      ? 'Menunggak'
                      : activeUnpaidBill.billing_state === 'due_soon'
                      ? 'Segera Jatuh Tempo'
                      : 'Belum Dibayar'}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                <div>
                  {/* Top Row: Total Amount & Due Date Chip */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-on-surface-muted">Total Bayar Online</p>
                      <p className="mt-0.5 font-mono text-3xl font-extrabold tracking-tight text-on-surface tabular-nums sm:text-[2.35rem]">
                        {formatRupiah(activeGrossTotal)}
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-2.5 rounded-2xl border border-outline-variant bg-mint px-3.5 py-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface text-primary shadow-2xs">
                        <CalendarDays className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-on-surface-muted">
                          Jatuh Tempo
                        </p>
                        <p className="font-mono text-xs font-bold text-on-surface tabular-nums sm:hidden">
                          {formatShortDateId(activeUnpaidBill.due_date)}
                        </p>
                        <p className="hidden font-mono text-xs font-bold text-on-surface tabular-nums sm:block">
                          {formatDateId(activeUnpaidBill.due_date)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Itemized Breakdown Box */}
                  <div className="mt-5 space-y-3 rounded-2xl border border-outline-variant bg-mint p-4 text-sm">
                    <div className="flex items-center justify-between gap-4">
                      <span className="inline-flex items-center gap-2.5 text-on-surface-muted">
                        <Home className="h-4 w-4 text-primary" />
                        Pokok Iuran Sampah
                      </span>
                      <span className="font-mono font-bold text-on-surface tabular-nums">
                        {formatRupiah(activeUnpaidBill.amount)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="inline-flex items-center gap-2.5 text-on-surface-muted">
                        <ShieldCheck className="h-4 w-4 text-primary" />
                        Biaya Admin Online
                      </span>
                      <span className="font-mono font-bold text-on-surface tabular-nums">
                        {formatRupiah(activeAdminFee)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4 border-t border-outline-variant pt-3">
                      <span className="font-display font-extrabold text-on-surface">
                        Total Pembayaran
                      </span>
                      <span className="font-mono text-base font-extrabold text-primary tabular-nums">
                        {formatRupiah(activeGrossTotal)}
                      </span>
                    </div>
                  </div>

                  {/* 4 Payment Method Chips */}
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <span className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface shadow-2xs">
                      <QrCode className="h-3.5 w-3.5 text-primary" />
                      QRIS
                    </span>
                    <span className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface shadow-2xs">
                      <Landmark className="h-3.5 w-3.5 text-primary" />
                      Virtual Account
                    </span>
                    <span className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface shadow-2xs">
                      <Wallet className="h-3.5 w-3.5 text-primary" />
                      E-Wallet
                    </span>
                    <span className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface shadow-2xs">
                      <BarChart3 className="h-3.5 w-3.5 text-primary" />
                      Midtrans
                    </span>
                  </div>
                </div>

                {/* Action Buttons: Mobile -> Lime Green stacked; Desktop -> Forest Green side-by-side */}
                <div className="mt-6 space-y-3.5">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-3">
                    <button
                      type="button"
                      disabled={payingBillId === activeUnpaidBill.id}
                      onClick={() => handlePayNow(activeUnpaidBill)}
                      className="inline-flex min-h-[48px] w-full flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-on-primary transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {payingBillId === activeUnpaidBill.id ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Memproses Pembayaran...
                        </>
                      ) : (
                        <>
                          <CreditCard className="h-4 w-4" />
                          Bayar Sekarang
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectInvoice(activeUnpaidBill)}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-outline-variant bg-surface px-5 text-sm font-bold text-on-surface transition hover:border-primary/40 hover:bg-mint sm:w-auto sm:min-w-[168px]"
                    >
                      <Receipt className="h-4 w-4 text-primary" />
                      Lihat Invoice
                    </button>
                  </div>

                  <p className="flex items-start gap-2 text-xs leading-relaxed text-on-surface-muted">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-on-surface-muted" />
                    <span>
                      Tersedia juga pembayaran{' '}
                      <strong className="font-semibold text-on-surface">
                        tunai tanpa biaya admin
                      </strong>{' '}
                      ({formatRupiah(activeUnpaidBill.amount)}) di kantor desa atau petugas
                      pengangkutan.
                    </span>
                  </p>
                </div>
              </div>
            </div>
          ) : latestPaidBill ? (
            /* PAID CONFIRMATION CARD (GREEN VILLAGE STYLE) */
            <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface shadow-sm sm:rounded-3xl">
              <div className="bg-gradient-to-r from-primary to-primary/90 px-5 py-4 text-white sm:px-6 sm:py-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
                      <CheckCircle2 className="h-6 w-6 text-lime" />
                    </div>
                    <div>
                      <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-lime">
                        <Sparkles className="h-3 w-3" />
                        Pembayaran Terkonfirmasi
                      </p>
                      <h2 className="mt-0.5 font-display text-lg font-extrabold text-white sm:text-xl">
                        Tagihan Bulan Ini Lunas
                      </h2>
                    </div>
                  </div>
                  <span className="rounded-full bg-lime px-3.5 py-1 text-xs font-extrabold text-on-lime">
                    {formatPeriod(latestPaidBill.month, latestPaidBill.year)}
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                <div>
                  <p className="text-sm leading-relaxed text-on-surface-muted">
                    Terima kasih telah berkontribusi menjaga kebersihan lingkungan{' '}
                    <strong className="font-semibold text-on-surface">{villageName}</strong>.
                    Berikut bukti pembayaran terakhir Anda:
                  </p>

                  <div className="mt-5 rounded-2xl border border-outline-variant bg-mint p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-outline-variant pb-3">
                      <span className="text-xs font-semibold text-on-surface-muted">
                        Total Dibayarkan ({latestPaidBill.invoice_number})
                      </span>
                      <span className="font-mono text-2xl font-extrabold text-primary tabular-nums">
                        {formatRupiah(
                          latestPaidBill.amount + (latestPaidBill.payment_admin_fee ?? 0)
                        )}
                      </span>
                    </div>

                    <dl className="mt-3.5 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                      <div className="rounded-xl bg-surface p-3 shadow-2xs">
                        <dt className="text-on-surface-muted">Tanggal Bayar</dt>
                        <dd className="mt-1 font-bold text-on-surface tabular-nums">
                          {latestPaidBill.paid_at
                            ? formatDateId(latestPaidBill.paid_at)
                            : formatDateId(latestPaidBill.due_date)}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-surface p-3 shadow-2xs">
                        <dt className="text-on-surface-muted">Metode</dt>
                        <dd className="mt-1 font-bold text-primary">
                          {latestPaidBill.payment_method === 'online'
                            ? 'Online (Midtrans)'
                            : 'Tunai via Petugas'}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-surface p-3 shadow-2xs">
                        <dt className="text-on-surface-muted">Kode Transaksi</dt>
                        <dd className="mt-1 truncate font-mono font-bold text-on-surface tabular-nums">
                          {latestPaidBill.payment_code || '—'}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectInvoice(latestPaidBill)}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary/90"
                  >
                    <Receipt className="h-4 w-4 text-lime" />
                    Lihat Invoice Digital
                  </button>
                  <Link
                    to="/warga/riwayat"
                    className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-outline-variant bg-surface px-5 text-sm font-bold text-on-surface transition hover:bg-mint"
                  >
                    Riwayat Pembayaran
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-outline-variant bg-surface p-8 text-center shadow-sm sm:rounded-3xl">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-primary">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h2 className="mt-4 font-display text-lg font-extrabold text-on-surface">
                Belum Ada Tagihan Aktif
              </h2>
              <p className="mt-1.5 max-w-sm text-sm text-on-surface-muted">
                Tagihan iuran sampah bulanan akan muncul otomatis di sini setelah diterbitkan oleh
                Admin {villageName}.
              </p>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: 3 VERTICALLY STACKED CARDS (lg:col-span-5) */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* CARD 1: NEXT PICKUP SCHEDULE (Jadwal Pengangkutan Berikutnya) */}
          <div className="rounded-2xl border border-outline-variant bg-surface p-5 shadow-sm sm:rounded-3xl">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-muted text-primary">
                <CalendarDays className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold text-on-surface">
                  Jadwal Pengangkutan Berikutnya
                </h2>
                <p className="text-xs text-on-surface-muted">Rute layanan wilayah rumah Anda</p>
              </div>
            </div>

            {assignedSchedule ? (
              <div className="mt-4 rounded-2xl border border-outline-variant bg-mint p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[11px] font-bold text-white">
                    <Truck className="h-3 w-3 text-lime" />
                    {nextPickupBadge || 'Jadwal Rutin'}
                  </span>
                  <span className="text-[11px] font-semibold text-on-surface-muted">
                    Pagi • 07:00–10:00 WIB
                  </span>
                </div>

                <div className="mt-3 flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <p className="font-display text-sm font-extrabold text-on-surface">
                      {assignedSchedule.day_of_week}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-on-surface-muted">
                      Area:{' '}
                      <strong className="font-semibold text-on-surface">
                        {assignedSchedule.area_name}
                      </strong>
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-outline-variant bg-mint p-4 text-xs text-on-surface-muted">
                <p className="flex items-center gap-1.5 font-bold text-on-surface">
                  <UserCheck className="h-4 w-4 text-primary" />
                  Jadwal Sedang Disiapkan
                </p>
                <p className="mt-1 leading-relaxed">
                  Admin {villageName} belum menetapkan jadwal khusus untuk blok Anda.
                </p>
              </div>
            )}
          </div>

          {/* CARD 2: ASSIGNED OFFICER (Petugas Layanan Bertugas) */}
          <div className="rounded-2xl border border-outline-variant bg-surface p-5 shadow-sm sm:rounded-3xl">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-primary">
                <Headphones className="h-4 w-4" />
              </span>
              <h2 className="font-display text-base font-extrabold text-on-surface">
                Petugas Layanan Bertugas
              </h2>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary font-display text-sm font-extrabold text-white shadow-2xs">
                  {getInitials(assignedSchedule?.petugas_name || 'Petugas Desa')}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-extrabold text-on-surface">
                    {assignedSchedule?.petugas_name || 'Petugas Lapangan Desa'}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 font-mono text-xs text-on-surface-muted tabular-nums">
                    <Phone className="h-3 w-3 shrink-0 text-primary" />
                    {formatDisplayPhone(assignedSchedule?.petugas_phone)}
                  </p>
                </div>
              </div>

              {assignedSchedule?.petugas_phone && (
                <a
                  href={`https://wa.me/${normalizeWaPhone(
                    assignedSchedule.petugas_phone
                  )}?text=${encodeURIComponent(
                    `Halo Pak ${assignedSchedule.petugas_name || 'Petugas'}, saya ${residentName} (${customer?.address || ''} ${customer?.rt_rw || ''}) ingin konfirmasi pengangkutan sampah hari ini.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Hubungi petugas via WhatsApp"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-status-success-bg px-3.5 text-xs font-extrabold text-primary transition hover:bg-primary hover:text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WA
                </a>
              )}
            </div>

            <div className="mt-4 flex items-start gap-2 border-t border-outline-variant pt-3.5 text-[11px] leading-relaxed text-on-surface-muted">
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                Tip: Letakkan kantong sampah terikat rapi di depan rumah sebelum pukul{' '}
                <strong className="font-bold text-on-surface">07:00 WIB</strong> pada hari
                pengangkutan.
              </span>
            </div>
          </div>

          {/* CARD 3: HOUSE LOCATION (Titik Lokasi Rumah) */}
          <div className="overflow-hidden rounded-2xl border border-outline-variant bg-surface shadow-sm sm:rounded-3xl">
            <div className="flex items-start justify-between gap-3 px-5 pb-3.5 pt-5">
              <div className="flex min-w-0 items-start gap-2.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-primary">
                  <MapPin className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-extrabold text-on-surface">
                    Titik Lokasi Rumah
                  </h2>
                  <p className="mt-0.5 truncate text-xs text-on-surface-muted">
                    {customer?.address || 'Alamat belum dilengkapi'}
                    {customer?.rt_rw ? ` · ${customer.rt_rw}` : ''}
                  </p>
                </div>
              </div>

              <Link
                to="/warga/profil"
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-2xl border border-outline-variant bg-mint px-3 text-xs font-bold text-primary transition hover:bg-primary hover:text-white"
              >
                Peta
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Minimalist Stylized Map Graphic Strip */}
            <div className="relative mx-3 mb-3 flex h-24 items-center justify-between overflow-hidden rounded-2xl border border-outline-variant bg-surface-muted px-4">
              {/* Background Vector Roads & Parks */}
              <svg
                aria-hidden="true"
                viewBox="0 0 360 110"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <rect width="360" height="110" fill="#EDF4EF" />
                <polygon points="0,0 130,0 105,65 0,50" fill="#DFECE3" />
                <polygon points="210,15 360,0 360,110 240,110" fill="#DDECE2" />
                <polygon points="120,70 230,60 215,110 100,110" fill="#E3EFE7" />
                <path d="M-10 42 L370 74" stroke="#FFFFFF" strokeWidth="7" />
                <path d="M88 -10 L132 120" stroke="#FFFFFF" strokeWidth="6" />
                <path d="M242 -10 L198 120" stroke="#FFFFFF" strokeWidth="8" />
                <path d="M295 0 L330 120" stroke="#FFFFFF" strokeWidth="4.5" />
              </svg>

              {/* Left Coordinate Pill */}
              <div className="relative z-10 inline-flex items-center gap-2 rounded-full border border-outline-variant bg-white/95 px-3 py-1.5 font-mono text-xs font-bold text-primary shadow-xs tabular-nums">
                <span className="h-2 w-2 rounded-full bg-emerald" />
                {customer?.latitude != null && customer?.longitude != null
                  ? `${customer.latitude.toFixed(5)}, ${customer.longitude.toFixed(5)}`
                  : 'Koordinat belum ditandai'}
              </div>

              {/* Right Green House Pin Marker (Links to Google Maps if coords exist, else /warga/profil) */}
              {googleMapsUrl ? (
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Buka lokasi rumah di Google Maps"
                  className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full bg-primary/15 transition hover:scale-105"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-on-primary shadow-md ring-2 ring-white">
                    <Home className="h-4 w-4" />
                  </span>
                </a>
              ) : (
                <Link
                  to="/warga/profil"
                  aria-label="Lihat peta di profil"
                  className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full bg-primary/15"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-on-primary shadow-md ring-2 ring-white">
                    <Home className="h-4 w-4" />
                  </span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4. BOTTOM SECTION: RECENT PICKUPS CARD (Pengangkutan Terakhir, Full Width) */}
      <section className="rounded-2xl border border-outline-variant bg-surface p-5 shadow-sm sm:rounded-3xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-muted text-primary">
              <Truck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-on-surface sm:text-lg">
                Pengangkutan Terakhir
              </h2>
              <p className="text-xs text-on-surface-muted">
                Catatan {Math.min(pickups.length, 5)} aktivitas pengangkutan terbaru untuk rumah Anda
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-mint px-3 py-1.5 font-mono text-xs font-bold text-on-surface-muted tabular-nums">
              {pickups.length} total
            </span>
            <Link
              to="/warga/riwayat"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-2xl bg-surface-muted px-3.5 text-xs font-bold text-primary transition hover:bg-primary hover:text-white"
            >
              Semua Riwayat
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {recentPickups.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-outline-variant bg-mint py-8 text-center">
            <p className="text-sm font-bold text-on-surface">
              Belum ada catatan pengangkutan sampah
            </p>
            <p className="mt-1 text-xs text-on-surface-muted">
              Setiap kali petugas mengangkut sampah di rumah Anda, riwayatnya akan tampil secara
              real-time di sini.
            </p>
          </div>
        ) : (
          <ol className="relative mt-5 space-y-3 before:absolute before:bottom-6 before:left-[13px] before:top-6 before:w-px before:bg-outline-variant">
            {recentPickups.map((pk) => {
              const isPickedUp = pk.status === 'picked_up';
              return (
                <li key={pk.id} className="relative pl-10">
                  {/* Circular Timeline Status Icon */}
                  <span
                    className={`absolute left-0.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full ring-4 ring-white ${
                      isPickedUp ? 'bg-emerald text-white' : 'bg-status-danger-text text-white'
                    }`}
                  >
                    {isPickedUp ? (
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 stroke-[2.5]" />
                    )}
                  </span>

                  {/* Timeline Row Card */}
                  <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-outline-variant bg-mint px-4 py-3.5 transition hover:bg-surface-muted sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-on-surface">
                        <span>{formatDateId(pk.pickup_date)}</span>
                        <span className="mx-1.5 font-normal text-outline">•</span>
                        <span className="text-xs font-medium text-on-surface-muted">
                          Petugas:{' '}
                          <strong className="font-semibold text-on-surface">
                            {pk.petugas_name || 'Petugas Desa'}
                          </strong>
                        </span>
                      </p>
                      {pk.notes && (
                        <p className="mt-0.5 text-xs leading-relaxed text-on-surface-muted">{pk.notes}</p>
                      )}
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full px-3 py-1 text-xs font-bold sm:self-center ${
                        isPickedUp
                          ? 'bg-status-success-bg text-primary'
                          : 'bg-status-danger-bg text-status-danger-text'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isPickedUp ? 'bg-emerald' : 'bg-status-danger-text'
                        }`}
                      />
                      {isPickedUp ? 'Diangkut' : 'Terlewat'}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
