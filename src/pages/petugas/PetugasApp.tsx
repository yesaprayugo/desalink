import { useEffect, useState, useCallback, useMemo } from 'react';
import { Routes, Route } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  SkipForward,
  Truck,
  User,
  X,
  XCircle,
} from 'lucide-react';
import {
  MobileBottomNavLayout,
  type MobileNavTab,
} from '../../components/layouts/MobileBottomNavLayout';
import { BrandLogo } from '../../components/BrandLogo';
import { ChangePasswordCard } from '../../components/ChangePasswordCard';
import { LeafletMap, type MapMarkerItem, type PinColor } from '../../components/LeafletMap';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  fetchVillageBills,
  fetchVillageCustomers,
  fetchVillagePayments,
  fetchVillagePickups,
  fetchVillageSchedules,
  recordCashPayment,
  recordPickup,
} from '../../services/dataService';
import type { BillWithStatus, Customer, Payment, Pickup, Schedule } from '../../types/database';
import { formatDateId, formatPeriod, formatRupiah } from '../../lib/format';

type TaskFilter = 'all' | 'pending_pickup' | 'overdue';

interface EnrichedTask {
  customer: Customer;
  unpaidBill: BillWithStatus | null;
  todayPickup: Pickup | null;
  pinColor: PinColor;
  statusLabel: string;
}

function buildGoogleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function PetugasApp() {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const villageId = profile?.village_id || '';
  const villageName = profile?.village_name || 'Desa Mitra';
  const todayStr = new Date().toISOString().slice(0, 10);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [bills, setBills] = useState<BillWithStatus[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [pickups, setPickups] = useState<Pickup[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<TaskFilter>('all');

  const [selectedTask, setSelectedTask] = useState<EnrichedTask | null>(null);
  const [pickupNotes, setPickupNotes] = useState('');
  const [confirmingCash, setConfirmingCash] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  const loadData = useCallback(
    async (silent = false) => {
      if (!villageId) {
        setLoading(false);
        return;
      }
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const [cList, bList, payList, pkList, schList] = await Promise.all([
          fetchVillageCustomers(villageId),
          fetchVillageBills(villageId),
          fetchVillagePayments(villageId),
          fetchVillagePickups(villageId),
          fetchVillageSchedules(villageId),
        ]);
        setCustomers(cList.filter((c) => c.status === 'active'));
        setBills(bList);
        setPayments(payList);
        setPickups(pkList);
        setSchedules(schList);
      } catch (err) {
        showToast(
          'Gagal memuat tugas harian',
          err instanceof Error ? err.message : 'Coba muat ulang halaman.',
          'error'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [villageId, showToast]
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const myAssignedAreas = useMemo(() => {
    if (!profile?.id) return [];
    return schedules.filter((s) => s.petugas_id === profile.id);
  }, [schedules, profile?.id]);

  const tasks: EnrichedTask[] = useMemo(() => {
    return customers.map((customer) => {
      const custBills = bills.filter((b) => b.customer_id === customer.id);
      const unpaidBill =
        custBills.find((b) => b.billing_state === 'overdue') ||
        custBills.find((b) => b.billing_state === 'due_soon') ||
        custBills.find((b) => b.status === 'unpaid') ||
        null;

      const todayPickup =
        pickups.find((p) => p.customer_id === customer.id && p.pickup_date === todayStr) || null;

      let pinColor: PinColor = 'green';
      let statusLabel = 'Lunas & Diangkut';

      if (unpaidBill?.billing_state === 'overdue') {
        pinColor = 'red';
        statusLabel = 'Menunggak';
      } else if (todayPickup?.status === 'picked_up' && !unpaidBill) {
        pinColor = 'green';
        statusLabel = 'Lunas & Diangkut';
      } else if (unpaidBill?.billing_state === 'due_soon') {
        pinColor = 'yellow';
        statusLabel = 'Segera Jatuh Tempo';
      } else if (unpaidBill) {
        pinColor = 'red';
        statusLabel = 'Belum Lunas';
      } else if (!todayPickup) {
        pinColor = 'yellow';
        statusLabel = 'Belum Diambil';
      } else if (todayPickup.status === 'skipped') {
        pinColor = 'yellow';
        statusLabel = 'Terlewat Hari Ini';
      }

      return { customer, unpaidBill, todayPickup, pinColor, statusLabel };
    });
  }, [customers, bills, pickups, todayStr]);

  const filterCounts = useMemo(() => {
    const pendingPickup = tasks.filter(
      (t) => !t.todayPickup || t.todayPickup.status !== 'picked_up'
    ).length;
    const overdue = tasks.filter(
      (t) => t.unpaidBill?.billing_state === 'overdue' || Boolean(t.unpaidBill)
    ).length;
    return { all: tasks.length, pendingPickup, overdue };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (activeFilter === 'pending_pickup') {
        if (t.todayPickup?.status === 'picked_up') return false;
      } else if (activeFilter === 'overdue') {
        if (!t.unpaidBill) return false;
      }

      if (!q) return true;
      const haystack = [
        t.customer.full_name || '',
        t.customer.address || '',
        t.customer.rt_rw || '',
        t.statusLabel,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [tasks, activeFilter, searchQuery]);

  const mapMarkers: MapMarkerItem[] = useMemo(
    () =>
      filteredTasks
        .filter(
          (t) =>
            typeof t.customer.latitude === 'number' && typeof t.customer.longitude === 'number'
        )
        .map((t) => ({
          id: t.customer.id,
          lat: t.customer.latitude!,
          lng: t.customer.longitude!,
          color: t.pinColor,
          paymentStatus: t.unpaidBill ? 'unpaid' : 'paid',
          pickupStatus:
            t.todayPickup?.status === 'picked_up'
              ? 'picked_up'
              : t.todayPickup?.status === 'skipped'
              ? 'skipped'
              : 'pending',
          label: t.customer.full_name || 'Warga',
          sublabel: `${t.customer.address} · ${t.statusLabel}`,
        })),
    [filteredTasks]
  );

  const todayPickups = useMemo(
    () => pickups.filter((p) => p.pickup_date === todayStr),
    [pickups, todayStr]
  );
  const pickedCount = todayPickups.filter((p) => p.status === 'picked_up').length;
  const skippedCount = todayPickups.filter((p) => p.status === 'skipped').length;
  const remainingCount = Math.max(0, customers.length - pickedCount);
  const progressPct = customers.length > 0 ? Math.round((pickedCount / customers.length) * 100) : 0;

  const todayCashPayments = useMemo(
    () =>
      payments.filter(
        (p) =>
          p.method === 'cash' &&
          p.paid_at.slice(0, 10) === todayStr &&
          (!profile?.id || !p.recorded_by || p.recorded_by === profile.id)
      ),
    [payments, todayStr, profile?.id]
  );
  const todayCashTotal = todayCashPayments.reduce((sum, p) => sum + p.amount, 0);

  const openTaskSheet = (task: EnrichedTask) => {
    setSelectedTask(task);
    setPickupNotes(task.todayPickup?.notes || '');
    setConfirmingCash(false);
  };

  const closeTaskSheet = () => {
    if (busyAction) return;
    setSelectedTask(null);
    setPickupNotes('');
    setConfirmingCash(false);
  };

  const handleMarkPickup = async (status: 'picked_up' | 'skipped') => {
    if (!selectedTask || !profile) return;
    setBusyAction(true);
    try {
      await recordPickup({
        village_id: villageId,
        customer_id: selectedTask.customer.id,
        petugas_id: profile.id,
        petugas_name: profile.full_name,
        status,
        notes: pickupNotes,
      });
      const customerName = selectedTask.customer.full_name || 'Warga';
      setSelectedTask(null);
      setPickupNotes('');
      setConfirmingCash(false);
      showToast(
        status === 'picked_up' ? 'Sampah Ditandai Diangkut' : 'Rumah Ditandai Terlewat',
        `${customerName} berhasil dicatat ke database hari ini.`
      );
      await loadData(true);
    } catch (err) {
      showToast(
        'Gagal menyimpan status angkut',
        err instanceof Error ? err.message : 'Periksa koneksi internet Anda.',
        'error'
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmCashPayment = async () => {
    if (!selectedTask?.unpaidBill || !profile) return;
    setBusyAction(true);
    try {
      const payment = await recordCashPayment({
        bill_id: selectedTask.unpaidBill.id,
        amount: selectedTask.unpaidBill.amount,
      });
      setSelectedTask(null);
      setPickupNotes('');
      setConfirmingCash(false);
      showToast(
        'Pembayaran Tunai Tercatat',
        `Kode ${payment.transaction_code} · ${formatRupiah(payment.amount)} masuk ke rekap setoran hari ini.`
      );
      await loadData(true);
    } catch (err) {
      showToast(
        'Gagal mencatat pembayaran tunai',
        err instanceof Error ? err.message : 'Periksa koneksi internet Anda.',
        'error'
      );
    } finally {
      setBusyAction(false);
    }
  };

  const tabs: MobileNavTab[] = [
    { to: '/petugas', label: 'Tugas Lapangan', icon: <Truck className="h-5 w-5" />, end: true },
    { to: '/petugas/rekap', label: 'Rekap Setoran', icon: <ClipboardList className="h-5 w-5" /> },
    { to: '/petugas/profil', label: 'Profil', icon: <User className="h-5 w-5" /> },
  ];

  return (
    <MobileBottomNavLayout
      title={profile?.full_name || 'Petugas Lapangan'}
      subtitle={`Petugas · ${villageName}`}
      tabs={tabs}
      logoutRedirect="/petugas/login"
    >
      {loading ? (
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-3xl bg-primary/15" />
          <div className="h-14 animate-pulse rounded-2xl bg-surface-muted" />
          <div className="h-80 animate-pulse rounded-3xl bg-surface-muted" />
        </div>
      ) : (
        <Routes>
          {/* TAB 1: TUGAS LAPANGAN (PETA & DAFTAR RUMAH) */}
          <Route
            index
            element={
              <div className="space-y-5">
                {/* 1. FIELD SUMMARY HEADER (DEEP FOREST GREEN) */}
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-surface-deep p-5 text-white shadow-elevated sm:p-6">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-lime/15 blur-3xl"
                  />

                  <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-lime/35 bg-lime/15 px-3 py-1 text-[11px] font-bold text-lime">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {formatDateId(todayStr)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/95">
                          <MapPin className="h-3.5 w-3.5 text-lime" />
                          {villageName}
                        </span>
                      </div>

                      <h1 className="mt-2.5 font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                        Halo, {profile?.full_name || 'Petugas'}
                      </h1>
                      <p className="mt-0.5 text-xs text-white/80">
                        {myAssignedAreas.length > 0
                          ? `Area tugas: ${myAssignedAreas.map((s) => `${s.area_name} (${s.day_of_week})`).join(' · ')}`
                          : `Wilayah operasional pengangkutan aktif ${villageName}`}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={refreshing}
                      onClick={() => loadData(true)}
                      aria-label="Muat ulang data lapangan"
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-2xl border border-white/20 bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
                    >
                      <RefreshCw className={`h-4 w-4 text-lime ${refreshing ? 'animate-spin' : ''}`} />
                      Sinkronkan
                    </button>
                  </div>

                  {/* Quick Progress Counters */}
                  <div className="relative mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
                      <p className="text-[11px] font-semibold text-white/80">Diangkut Hari Ini</p>
                      <p className="mt-1 font-mono text-xl font-extrabold text-white tabular-nums sm:text-2xl">
                        {pickedCount}/{customers.length}{' '}
                        <span className="font-sans text-xs font-semibold text-lime">Rumah</span>
                      </p>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
                        <div
                          className="h-full rounded-full bg-lime transition-all duration-500"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
                      <p className="text-[11px] font-semibold text-white/80">Tunai Terkumpul</p>
                      <p className="mt-1 font-mono text-xl font-extrabold text-lime tabular-nums sm:text-2xl">
                        {formatRupiah(todayCashTotal)}
                      </p>
                      <p className="mt-1.5 text-[11px] font-medium text-white/75">
                        {todayCashPayments.length} transaksi tunai · {skippedCount} terlewat
                      </p>
                    </div>
                  </div>
                </section>

                {/* 2. SEGMENTED TOGGLE, SEARCH BAR & FILTER PILLS */}
                <section className="space-y-3 rounded-3xl border border-outline-variant bg-surface p-4 shadow-soft">
                  {/* Segmented Toggle: Peta Pelanggan vs Daftar Rumah */}
                  <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-mint p-1.5">
                    <button
                      type="button"
                      onClick={() => setViewMode('map')}
                      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold transition ${
                        viewMode === 'map'
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'text-on-surface-muted hover:text-primary'
                      }`}
                    >
                      <MapIcon className="h-4 w-4" />
                      Peta Pelanggan
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold transition ${
                        viewMode === 'list'
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'text-on-surface-muted hover:text-primary'
                      }`}
                    >
                      <List className="h-4 w-4" />
                      Daftar Rumah ({filteredTasks.length})
                    </button>
                  </div>

                  {/* Search Input */}
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama warga, alamat jalan, atau RT/RW..."
                      className="min-h-[48px] w-full rounded-2xl border border-outline-variant bg-mint/50 pl-10 pr-10 text-sm font-medium text-on-surface placeholder:text-on-surface-muted/80 focus:border-primary focus:bg-surface"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Hapus pencarian"
                        className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-on-surface-muted hover:bg-surface-muted"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Filter Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { id: 'all' as TaskFilter, label: 'Semua', count: filterCounts.all },
                      {
                        id: 'pending_pickup' as TaskFilter,
                        label: 'Belum Diambil',
                        count: filterCounts.pendingPickup,
                      },
                      {
                        id: 'overdue' as TaskFilter,
                        label: 'Menunggak / Belum Lunas',
                        count: filterCounts.overdue,
                      },
                    ].map((pill) => {
                      const active = activeFilter === pill.id;
                      return (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => setActiveFilter(pill.id)}
                          className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-xs font-bold transition ${
                            active
                              ? 'bg-primary text-on-primary shadow-xs'
                              : 'border border-outline-variant bg-mint/60 text-on-surface hover:border-emerald'
                          }`}
                        >
                          <span>{pill.label}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-extrabold tabular-nums ${
                              active ? 'bg-lime text-on-lime' : 'bg-surface text-primary'
                            }`}
                          >
                            {pill.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* MAP OR ROUTE LIST VIEW */}
                {viewMode === 'map' ? (
                  <div className="space-y-3">
                    <LeafletMap
                      markers={mapMarkers}
                      showLegend
                      onMarkerClick={(custId) => {
                        const found = tasks.find((t) => t.customer.id === custId);
                        if (found) openTaskSheet(found);
                      }}
                      className="h-[440px] w-full sm:h-[500px]"
                    />
                    <p className="text-center text-xs font-medium text-on-surface-muted">
                      Ketuk pin warna rumah pada peta untuk menandai pengangkutan atau mencatat bayar
                      tunai.
                    </p>
                  </div>
                ) : filteredTasks.length === 0 ? (
                  <div className="rounded-3xl border border-outline-variant bg-surface p-8 text-center shadow-soft">
                    <p className="font-display text-base font-bold text-on-surface">
                      Tidak ada rumah yang cocok dengan filter
                    </p>
                    <p className="mt-1 text-xs text-on-surface-muted">
                      Coba ubah kata kunci pencarian atau pilih filter Semua.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                    {filteredTasks.map((task) => {
                      const accentBar =
                        task.pinColor === 'green'
                          ? 'bg-emerald'
                          : task.pinColor === 'yellow'
                          ? 'bg-status-warning-text'
                          : 'bg-status-danger-text';
                      const badgeCls =
                        task.pinColor === 'green'
                          ? 'border border-emerald/30 bg-emerald/15 text-primary'
                          : task.pinColor === 'yellow'
                          ? 'border border-status-warning-text/20 bg-status-warning-bg text-status-warning-text'
                          : 'border border-status-danger-text/20 bg-status-danger-bg text-status-danger-text';

                      const hasCoords =
                        typeof task.customer.latitude === 'number' &&
                        typeof task.customer.longitude === 'number';

                      return (
                        <div
                          key={task.customer.id}
                          onClick={() => openTaskSheet(task)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              openTaskSheet(task);
                            }
                          }}
                          className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border border-outline-variant bg-surface p-4 pl-5 shadow-soft transition hover:border-emerald active:scale-[0.99]"
                        >
                          {/* Bilah status warna di sisi kiri */}
                          <span className={`absolute bottom-0 left-0 top-0 w-1.5 ${accentBar}`} />

                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate font-display text-base font-extrabold text-on-surface">
                                {task.customer.full_name}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-on-surface-muted">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald" />
                                <span className="truncate">
                                  {task.customer.address}
                                  {task.customer.rt_rw ? ` · ${task.customer.rt_rw}` : ''}
                                </span>
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${badgeCls}`}
                            >
                              {task.statusLabel}
                            </span>
                          </div>

                          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/70 pt-3">
                            <div className="text-xs">
                              {task.unpaidBill ? (
                                <span className="inline-flex items-center gap-1 font-mono font-extrabold text-status-danger-text tabular-nums">
                                  <Banknote className="h-3.5 w-3.5" />
                                  Tagihan: {formatRupiah(task.unpaidBill.amount)}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-semibold text-primary">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald" />
                                  Iuran Lunas
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {hasCoords && (
                                <a
                                  href={buildGoogleMapsUrl(
                                    task.customer.latitude!,
                                    task.customer.longitude!
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-outline-variant bg-mint px-3 text-xs font-bold text-primary transition hover:border-emerald hover:bg-primary hover:text-white"
                                >
                                  <Navigation className="h-3.5 w-3.5" />
                                  Google Maps
                                </a>
                              )}
                              <span className="inline-flex min-h-[40px] items-center rounded-xl bg-primary px-3.5 text-xs font-bold text-lime">
                                Proses
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            }
          />

          {/* TAB 2: REKAP SETORAN HARIAN (/petugas/rekap) */}
          <Route
            path="rekap"
            element={
              <div className="space-y-6">
                {/* Total Setoran Tunai Hero Card */}
                <div className="rounded-3xl bg-gradient-to-br from-primary via-primary to-surface-deep p-6 text-white shadow-elevated">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="mb-3">
                        <BrandLogo variant="dark" size="sm" />
                      </div>
                      <p className="text-xs font-bold uppercase tracking-wider text-lime">
                        Total Setoran Tunai ke Admin Desa
                      </p>
                      <p className="mt-2 font-mono text-3xl font-extrabold text-white tabular-nums sm:text-4xl">
                        {formatRupiah(todayCashTotal)}
                      </p>
                      <p className="mt-1.5 text-xs text-white/80">
                        {todayCashPayments.length} transaksi tunai tercatat · {formatDateId(todayStr)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={refreshing}
                      onClick={() => loadData(true)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20"
                    >
                      <RefreshCw className={`h-4 w-4 text-lime ${refreshing ? 'animate-spin' : ''}`} />
                      Perbarui
                    </button>
                  </div>
                </div>

                {/* Ringkasan Pengangkutan Hari Ini */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-outline-variant bg-surface p-4 shadow-soft">
                    <p className="text-[11px] font-semibold text-on-surface-muted">Diangkut</p>
                    <p className="mt-1 font-mono text-2xl font-extrabold text-emerald tabular-nums">
                      {pickedCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-on-surface-muted">Rumah</p>
                  </div>
                  <div className="rounded-2xl border border-outline-variant bg-surface p-4 shadow-soft">
                    <p className="text-[11px] font-semibold text-on-surface-muted">Terlewat</p>
                    <p className="mt-1 font-mono text-2xl font-extrabold text-status-danger-text tabular-nums">
                      {skippedCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-on-surface-muted">Rumah</p>
                  </div>
                  <div className="rounded-2xl border border-outline-variant bg-surface p-4 shadow-soft">
                    <p className="text-[11px] font-semibold text-on-surface-muted">Tersisa</p>
                    <p className="mt-1 font-mono text-2xl font-extrabold text-status-warning-text tabular-nums">
                      {remainingCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-on-surface-muted">Belum diambil</p>
                  </div>
                </div>

                {/* Daftar Rincian Tunai Hari Ini */}
                <div className="rounded-3xl border border-outline-variant bg-surface p-5 shadow-soft sm:p-6">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-extrabold text-on-surface">
                        Rincian Uang Tunai Diterima Hari Ini
                      </h2>
                      <p className="mt-0.5 text-xs text-on-surface-muted">
                        Bukti serah terima uang iuran tunai kepada Admin {villageName}.
                      </p>
                    </div>
                    <span className="rounded-full bg-mint px-3 py-1 font-mono text-xs font-bold text-primary tabular-nums">
                      {todayCashPayments.length} trx
                    </span>
                  </div>

                  <div className="mt-4 space-y-3">
                    {todayCashPayments.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-outline-variant bg-mint/60 p-6 text-center text-sm text-on-surface-muted">
                        Belum ada pembayaran tunai yang dicatat hari ini.
                      </div>
                    ) : (
                      todayCashPayments.map((pay) => (
                        <div
                          key={pay.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-outline-variant bg-mint/40 p-4"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-bold text-on-surface">
                              {pay.customer_name || 'Warga'}
                            </p>
                            <p className="truncate font-mono text-xs text-on-surface-muted tabular-nums">
                              {pay.transaction_code} · {pay.invoice_number || '-'}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-base font-extrabold text-primary tabular-nums">
                            {formatRupiah(pay.amount)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Log Pengangkutan Hari Ini */}
                <div className="rounded-3xl border border-outline-variant bg-surface p-5 shadow-soft sm:p-6">
                  <h2 className="font-display text-base font-extrabold text-on-surface">
                    Catatan Pengangkutan Hari Ini
                  </h2>
                  <p className="mt-0.5 text-xs text-on-surface-muted">
                    Daftar rumah yang telah diproses pada tanggal {formatDateId(todayStr)}.
                  </p>
                  <div className="mt-4 space-y-2.5">
                    {todayPickups.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-outline-variant bg-mint/60 p-6 text-center text-sm text-on-surface-muted">
                        Belum ada rumah yang ditandai hari ini.
                      </div>
                    ) : (
                      todayPickups.map((pk) => {
                        const isPicked = pk.status === 'picked_up';
                        return (
                          <div
                            key={pk.id}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-outline-variant p-3.5"
                          >
                            <div className="flex min-w-0 items-start gap-3">
                              <span
                                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                  isPicked
                                    ? 'bg-emerald/15 text-primary'
                                    : 'bg-status-danger-bg text-status-danger-text'
                                }`}
                              >
                                {isPicked ? (
                                  <CheckCircle2 className="h-4 w-4 text-emerald" />
                                ) : (
                                  <XCircle className="h-4 w-4" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-display text-sm font-bold text-on-surface">
                                  {pk.customer_name || 'Warga'}
                                </p>
                                <p className="truncate text-xs text-on-surface-muted">
                                  {pk.customer_address || '-'}
                                  {pk.customer_rt_rw ? ` · ${pk.customer_rt_rw}` : ''}
                                </p>
                                {pk.notes && (
                                  <p className="mt-0.5 text-xs text-on-surface-muted">{pk.notes}</p>
                                )}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                                isPicked
                                  ? 'border border-emerald/30 bg-emerald/15 text-primary'
                                  : 'border border-status-danger-text/20 bg-status-danger-bg text-status-danger-text'
                              }`}
                            >
                              {isPicked ? 'Diangkut' : 'Terlewat'}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            }
          />

          {/* TAB 3: PROFIL & GANTI SANDI PETUGAS (/petugas/profil) */}
          <Route
            path="profil"
            element={
              <div className="space-y-5">
                <div className="rounded-3xl border border-outline-variant bg-surface p-6 shadow-soft">
                  <h2 className="font-display text-lg font-extrabold text-on-surface">
                    Profil Petugas Lapangan
                  </h2>
                  <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div className="rounded-2xl bg-mint p-4">
                      <dt className="text-xs text-on-surface-muted">Nama Lengkap</dt>
                      <dd className="mt-1 font-bold text-on-surface">
                        {profile?.full_name || 'Petugas Lapangan'}
                      </dd>
                    </div>
                    <div className="rounded-2xl bg-mint p-4">
                      <dt className="text-xs text-on-surface-muted">Desa Bertugas</dt>
                      <dd className="mt-1 font-bold text-on-surface">{villageName}</dd>
                    </div>
                    <div className="rounded-2xl bg-mint p-4">
                      <dt className="text-xs text-on-surface-muted">Email</dt>
                      <dd className="mt-1 font-mono text-xs font-bold text-on-surface">
                        {profile?.email || '-'}
                      </dd>
                    </div>
                    <div className="rounded-2xl bg-mint p-4">
                      <dt className="text-xs text-on-surface-muted">Nomor HP / WA</dt>
                      <dd className="mt-1 font-mono text-xs font-bold text-on-surface">
                        {profile?.phone || '-'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <ChangePasswordCard />
              </div>
            }
          />
        </Routes>
      )}

      {/* 3. ONE-HANDED ACTION BOTTOM SHEET */}
      {selectedTask && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-surface-deep/65 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={closeTaskSheet}
        >
          <div
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-outline-variant bg-surface p-5 shadow-elevated sm:rounded-3xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-14 rounded-full bg-outline-variant sm:hidden" />

            {/* Header Detail Rumah */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-2.5 py-0.5 text-[11px] font-bold text-primary">
                  {selectedTask.customer.tariff_name || 'Pelanggan Aktif'}
                  {selectedTask.customer.tariff_amount
                    ? ` · ${formatRupiah(selectedTask.customer.tariff_amount)}/bln`
                    : ''}
                </span>
                <h3 className="mt-1.5 font-display text-xl font-extrabold text-on-surface">
                  {selectedTask.customer.full_name}
                </h3>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-on-surface-muted">
                  <MapPin className="h-4 w-4 shrink-0 text-emerald" />
                  <span>
                    {selectedTask.customer.address}
                    {selectedTask.customer.rt_rw ? ` · ${selectedTask.customer.rt_rw}` : ''}
                  </span>
                </p>
                {selectedTask.customer.phone && (
                  <p className="mt-1 flex items-center gap-1.5 font-mono text-xs text-on-surface-muted tabular-nums">
                    <Phone className="h-3.5 w-3.5 text-primary" />
                    {selectedTask.customer.phone}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={closeTaskSheet}
                aria-label="Tutup panel"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-outline-variant text-on-surface hover:bg-surface-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tombol Navigasi Google Maps */}
            {typeof selectedTask.customer.latitude === 'number' &&
              typeof selectedTask.customer.longitude === 'number' && (
                <a
                  href={buildGoogleMapsUrl(
                    selectedTask.customer.latitude,
                    selectedTask.customer.longitude
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-outline-variant bg-mint px-4 text-sm font-bold text-primary transition hover:border-emerald hover:bg-primary hover:text-white"
                >
                  <Navigation className="h-4 w-4" />
                  Buka di Google Maps
                  <ExternalLink className="h-3.5 w-3.5 opacity-75" />
                </a>
              )}

            {/* Status Tagihan */}
            <div className="mt-4 rounded-2xl border border-outline-variant bg-mint/70 p-4 text-sm">
              {selectedTask.unpaidBill ? (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-extrabold text-status-danger-text">
                      {selectedTask.unpaidBill.billing_state === 'overdue' ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <Clock className="h-4 w-4" />
                      )}
                      {selectedTask.unpaidBill.billing_state === 'overdue'
                        ? 'Tagihan Menunggak'
                        : 'Tagihan Belum Lunas'}{' '}
                      ({formatPeriod(selectedTask.unpaidBill.month, selectedTask.unpaidBill.year)})
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-on-surface-muted tabular-nums">
                      {selectedTask.unpaidBill.invoice_number} · JT{' '}
                      {formatDateId(selectedTask.unpaidBill.due_date)}
                    </p>
                  </div>
                  <p className="font-mono text-lg font-extrabold text-primary tabular-nums">
                    {formatRupiah(selectedTask.unpaidBill.amount)}
                  </p>
                </div>
              ) : (
                <p className="flex items-center gap-2 font-bold text-primary">
                  <CheckCircle2 className="h-4 w-4 text-emerald" />
                  Seluruh tagihan warga ini sudah lunas.
                </p>
              )}
            </div>

            {/* MODE KONFIRMASI BAYAR TUNAI */}
            {confirmingCash && selectedTask.unpaidBill ? (
              <div className="mt-5 space-y-4 rounded-2xl border-2 border-emerald bg-mint p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-lime">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-extrabold text-primary">
                      Konfirmasi Terima Uang Tunai
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-on-surface-muted">
                      Pastikan Anda telah menerima uang tunai sebesar{' '}
                      <strong className="font-mono text-primary">
                        {formatRupiah(selectedTask.unpaidBill.amount)}
                      </strong>{' '}
                      dari <strong>{selectedTask.customer.full_name}</strong> untuk invoice{' '}
                      <span className="font-mono">{selectedTask.unpaidBill.invoice_number}</span>.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={handleConfirmCashPayment}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-lime px-4 text-sm font-extrabold text-on-lime transition hover:brightness-95 disabled:opacity-60"
                  >
                    {busyAction ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Menyimpan...
                      </>
                    ) : (
                      <>
                        <Banknote className="h-5 w-5" />
                        Ya, Konfirmasi Lunas
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => setConfirmingCash(false)}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-outline-variant bg-surface px-4 text-sm font-bold text-on-surface hover:bg-surface-muted"
                  >
                    Batal
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-4">
                  <label
                    htmlFor="pickupNotesInput"
                    className="block text-xs font-bold text-on-surface"
                  >
                    Catatan Lapangan (Opsional)
                  </label>
                  <input
                    id="pickupNotesInput"
                    type="text"
                    value={pickupNotes}
                    onChange={(e) => setPickupNotes(e.target.value)}
                    placeholder="Mis. 2 kantong terangkut / pagar terkunci"
                    className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 text-sm text-on-surface focus:border-primary focus:bg-surface"
                  />
                </div>

                {/* Tombol Aksi Besar Satu Tangan (min-h-[48px]) */}
                <div className="mt-5 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => handleMarkPickup('picked_up')}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
                    >
                      {busyAction ? (
                        <Loader2 className="h-5 w-5 animate-spin text-lime" />
                      ) : (
                        <CheckCircle2 className="h-5 w-5 text-lime" />
                      )}
                      Tandai Diangkut
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => handleMarkPickup('skipped')}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-status-danger-text/20 bg-status-danger-bg px-4 text-sm font-extrabold text-status-danger-text transition hover:bg-status-danger-text/10 disabled:opacity-60"
                    >
                      <SkipForward className="h-5 w-5" />
                      Terlewat
                    </button>
                  </div>

                  {selectedTask.unpaidBill && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => setConfirmingCash(true)}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-lime px-5 text-sm font-extrabold text-on-lime shadow-sm transition hover:brightness-95 disabled:opacity-60"
                    >
                      <Banknote className="h-5 w-5" />
                      Catat Bayar Tunai ({formatRupiah(selectedTask.unpaidBill.amount)})
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </MobileBottomNavLayout>
  );
}
