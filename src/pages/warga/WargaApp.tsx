import { useEffect, useState, useCallback, useMemo } from 'react';
import { Routes, Route } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  MapPin,
  Receipt,
  Truck,
} from 'lucide-react';
import { LeafletMap } from '../../components/LeafletMap';
import { InvoiceModal } from '../../components/InvoiceModal';
import { ChangePasswordCard } from '../../components/ChangePasswordCard';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fetchWargaBundle } from '../../services/dataService';
import type { BillWithStatus, Customer, Payment, Pickup, Schedule } from '../../types/database';
import {
  formatDateId,
  formatPeriod,
  formatRupiah,
} from '../../lib/format';
import { HomeBills } from './HomeBills';
import { WargaLayout, type WargaNotificationItem } from './WargaLayout';

export function WargaApp() {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [bills, setBills] = useState<BillWithStatus[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [pickups, setPickups] = useState<Pickup[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);

  const [historyTab, setHistoryTab] = useState<'payments' | 'pickups'>('payments');
  const [selectedInvoice, setSelectedInvoice] = useState<BillWithStatus | null>(null);

  const loadBundle = useCallback(async () => {
    if (!profile?.id) {
      setLoading(false);
      return;
    }
    try {
      const bundle = await fetchWargaBundle(profile.id);
      setCustomer(bundle.customer);
      setBills(bundle.bills);
      setPayments(bundle.payments);
      setPickups(bundle.pickups);
      setSchedules(bundle.schedules);
    } catch (err) {
      showToast(
        'Gagal memuat data warga',
        err instanceof Error ? err.message : 'Coba muat ulang halaman.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [profile?.id, showToast]);

  useEffect(() => {
    setLoading(true);
    void loadBundle();
  }, [loadBundle]);

  const notifications: WargaNotificationItem[] = useMemo(() => {
    const items: WargaNotificationItem[] = [];

    bills.forEach((b) => {
      if (b.billing_state === 'overdue') {
        items.push({
          id: `bill-overdue-${b.id}`,
          title: `Tagihan Menunggak (${formatPeriod(b.month, b.year)})`,
          description: `${b.invoice_number} melewati jatuh tempo ${formatDateId(b.due_date)}.`,
          tone: 'danger',
          to: '/warga',
        });
      } else if (b.billing_state === 'due_soon') {
        items.push({
          id: `bill-soon-${b.id}`,
          title: `Tagihan Segera Jatuh Tempo`,
          description: `${b.invoice_number} jatuh tempo pada ${formatDateId(b.due_date)}.`,
          tone: 'warning',
          to: '/warga',
        });
      }
    });

    const latestPickup = pickups[0];
    if (latestPickup) {
      items.push({
        id: `pickup-${latestPickup.id}`,
        title:
          latestPickup.status === 'picked_up'
            ? 'Sampah Terakhir Diangkut'
            : 'Pengangkutan Terakhir Terlewat',
        description: `${formatDateId(latestPickup.pickup_date)} · Petugas: ${
          latestPickup.petugas_name || 'Petugas Desa'
        }`,
        tone: latestPickup.status === 'picked_up' ? 'info' : 'danger',
        to: '/warga/riwayat',
      });
    }

    return items.slice(0, 5);
  }, [bills, pickups]);

  const residentName = profile?.full_name || customer?.full_name || 'Warga DesaLink';
  const villageName = customer?.village_name || profile?.village_name || 'Pelanggan Warga';

  return (
    <WargaLayout
      residentName={residentName}
      villageName={villageName}
      notifications={notifications}
    >
      {loading ? (
        <div className="space-y-5">
          <div className="h-52 animate-pulse rounded-3xl bg-primary/15" />
          <div className="h-16 animate-pulse rounded-2xl bg-status-warning-text/10" />
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="h-96 animate-pulse rounded-3xl bg-surface lg:col-span-7" />
            <div className="space-y-4 lg:col-span-5">
              <div className="h-44 animate-pulse rounded-3xl bg-surface" />
              <div className="h-36 animate-pulse rounded-3xl bg-surface" />
              <div className="h-36 animate-pulse rounded-3xl bg-surface" />
            </div>
          </div>
          <div className="h-56 animate-pulse rounded-3xl bg-surface" />
        </div>
      ) : (
        <Routes>
          {/* TAB 1: BERANDA WARGA */}
          <Route
            index
            element={
              <HomeBills
                profile={profile}
                customer={customer}
                bills={bills}
                pickups={pickups}
                schedules={schedules}
                onRefresh={loadBundle}
                onSelectInvoice={setSelectedInvoice}
              />
            }
          />

          {/* TAB 2: RIWAYAT PEMBAYARAN & PENGANGKUTAN */}
          <Route
            path="riwayat"
            element={
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-xl font-extrabold text-on-surface sm:text-2xl">
                      Riwayat Layanan
                    </h1>
                    <p className="text-xs text-on-surface-muted">
                      Catatan transaksi iuran sampah dan aktivitas pengangkutan rumah Anda
                    </p>
                  </div>

                  <div className="inline-flex rounded-full border border-outline-variant bg-surface p-1 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setHistoryTab('payments')}
                      className={`min-h-[40px] rounded-full px-4 text-xs font-bold transition sm:text-sm ${
                        historyTab === 'payments'
                          ? 'bg-primary text-on-primary shadow-xs'
                          : 'text-on-surface-muted hover:text-primary'
                      }`}
                    >
                      Pembayaran ({payments.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryTab('pickups')}
                      className={`min-h-[40px] rounded-full px-4 text-xs font-bold transition sm:text-sm ${
                        historyTab === 'pickups'
                          ? 'bg-primary text-on-primary shadow-xs'
                          : 'text-on-surface-muted hover:text-primary'
                      }`}
                    >
                      Pengangkutan ({pickups.length})
                    </button>
                  </div>
                </div>

                {historyTab === 'payments' ? (
                  <div className="space-y-3">
                    {payments.length === 0 ? (
                      <div className="rounded-3xl border border-outline-variant bg-surface p-10 text-center text-sm text-on-surface-muted shadow-sm">
                        Belum ada riwayat pembayaran yang tercatat.
                      </div>
                    ) : (
                      payments.map((pay) => {
                        const matchedBill = bills.find((b) => b.id === pay.bill_id);
                        return (
                          <div
                            key={pay.id}
                            className="flex flex-col justify-between gap-3 rounded-2xl border border-outline-variant bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:px-5"
                          >
                            <div>
                              <p className="font-display text-sm font-extrabold text-on-surface">
                                {pay.month && pay.year
                                  ? `Iuran ${formatPeriod(pay.month, pay.year)}`
                                  : 'Pembayaran Iuran Sampah'}
                              </p>
                              <p className="mt-0.5 font-mono text-xs text-on-surface-muted tabular-nums">
                                {pay.invoice_number || '-'} · Kode: {pay.transaction_code}
                              </p>
                              <p className="mt-0.5 text-xs text-on-surface-muted">
                                {formatDateId(pay.paid_at)} ·{' '}
                                {pay.method === 'online' ? 'Online (Midtrans)' : 'Tunai via Petugas'}
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-3 sm:justify-end">
                              <span className="font-mono text-base font-extrabold text-primary tabular-nums">
                                {formatRupiah(pay.amount)}
                              </span>
                              {matchedBill && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedInvoice(matchedBill)}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-outline-variant bg-mint px-3.5 text-xs font-bold text-primary transition hover:bg-primary hover:text-white"
                                >
                                  <Receipt className="h-3.5 w-3.5" />
                                  Invoice
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                ) : (
                  <div className="rounded-3xl border border-outline-variant bg-surface p-5 shadow-sm sm:p-6">
                    {pickups.length === 0 ? (
                      <div className="py-8 text-center text-sm text-on-surface-muted">
                        Belum ada riwayat pengangkutan sampah.
                      </div>
                    ) : (
                      <ol className="relative space-y-3 before:absolute before:bottom-6 before:left-[13px] before:top-6 before:w-px before:bg-outline-variant">
                        {pickups.map((pk) => {
                          const isPickedUp = pk.status === 'picked_up';
                          return (
                            <li key={pk.id} className="relative pl-10">
                              <span
                                className={`absolute left-0.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full ring-4 ring-white ${
                                  isPickedUp
                                    ? 'bg-emerald text-white'
                                    : 'bg-status-danger-text text-white'
                                }`}
                              >
                                {isPickedUp ? (
                                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                                ) : (
                                  <AlertCircle className="h-3.5 w-3.5 stroke-[2.5]" />
                                )}
                              </span>
                              <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-outline-variant bg-mint px-4 py-3.5 sm:flex-row sm:items-center">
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
                                    <p className="mt-0.5 text-xs text-on-surface-muted">{pk.notes}</p>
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
                  </div>
                )}
              </div>
            }
          />

          {/* TAB 3: PROFIL & PRATINJAU PETA RUMAH */}
          <Route
            path="profil"
            element={
              <div className="space-y-5">
                <div>
                  <h1 className="font-display text-xl font-extrabold text-on-surface sm:text-2xl">
                    Profil &amp; Lokasi Rumah
                  </h1>
                  <p className="text-xs text-on-surface-muted">
                    Informasi keanggotaan layanan pengangkutan sampah {villageName}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <div className="rounded-3xl border border-outline-variant bg-surface p-6 shadow-sm">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-muted text-primary">
                        <Truck className="h-4 w-4" />
                      </span>
                      <h2 className="font-display text-base font-extrabold text-on-surface">
                        Data Pelanggan Warga
                      </h2>
                    </div>

                    <dl className="mt-5 space-y-3 text-sm">
                      <div className="flex justify-between gap-4 border-b border-outline-variant pb-3">
                        <dt className="text-on-surface-muted">Nama Lengkap</dt>
                        <dd className="font-bold text-on-surface">{residentName}</dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-outline-variant pb-3">
                        <dt className="text-on-surface-muted">Desa Mitra</dt>
                        <dd className="font-bold text-on-surface">{villageName}</dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-outline-variant pb-3">
                        <dt className="text-on-surface-muted">Nomor HP / WA</dt>
                        <dd className="font-mono font-bold text-on-surface tabular-nums">
                          {profile?.phone || customer?.phone || '-'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-outline-variant pb-3">
                        <dt className="text-on-surface-muted">Alamat &amp; RT/RW</dt>
                        <dd className="text-right font-bold text-on-surface">
                          {customer?.address || '-'}
                          {customer?.rt_rw ? ` (${customer.rt_rw})` : ''}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-outline-variant pb-3">
                        <dt className="text-on-surface-muted">Kategori Tarif</dt>
                        <dd className="font-mono font-bold text-primary tabular-nums">
                          {customer?.tariff_name || 'Reguler'}{' '}
                          {customer?.tariff_amount
                            ? `(${formatRupiah(customer.tariff_amount)})`
                            : ''}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-on-surface-muted">Status Layanan</dt>
                        <dd>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                              customer?.status === 'active'
                                ? 'bg-status-success-bg text-primary'
                                : customer?.status === 'pending'
                                ? 'bg-status-warning-text/10 text-status-warning-text'
                                : 'bg-status-danger-text/10 text-status-danger-text'
                            }`}
                          >
                            {customer?.status === 'active'
                              ? 'Aktif'
                              : customer?.status === 'pending'
                              ? 'Menunggu Verifikasi'
                              : 'Ditolak'}
                          </span>
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-3xl border border-outline-variant bg-surface p-6 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-on-surface">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-muted text-primary">
                          <MapPin className="h-4 w-4" />
                        </span>
                        Lokasi Rumah di Peta
                      </h2>
                      {customer?.latitude != null && customer?.longitude != null && (
                        <span className="rounded-full bg-mint px-3 py-1 font-mono text-xs font-bold text-primary tabular-nums">
                          {customer.latitude.toFixed(5)}, {customer.longitude.toFixed(5)}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-on-surface-muted">
                      Titik ini digunakan oleh petugas pengangkutan untuk menemukan rumah Anda. Jika
                      perlu koreksi koordinat, hubungi Admin Desa.
                    </p>
                    <div className="mt-4">
                      <LeafletMap
                        selectedPosition={
                          customer?.latitude != null && customer?.longitude != null
                            ? [customer.latitude, customer.longitude]
                            : [-6.9815, 109.1395]
                        }
                        className="h-64 w-full"
                      />
                    </div>
                  </div>
                </div>

                {/* Keamanan / Ganti Sandi Mandiri */}
                <ChangePasswordCard />
              </div>
            }
          />
        </Routes>
      )}

      <InvoiceModal bill={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
    </WargaLayout>
  );
}
