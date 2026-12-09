import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CreditCard,
  Edit3,
  FileBarChart2,
  Info,
  KeyRound,
  LayoutDashboard,
  MapPin,
  Plus,
  Power,
  Receipt,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  Truck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { DesktopSidebarLayout, type SidebarNavItem } from '../../components/layouts/DesktopSidebarLayout';
import { LeafletMap } from '../../components/LeafletMap';
import { InvoiceModal } from '../../components/InvoiceModal';
import {
  ResetPasswordModal,
  type ResetPasswordTarget,
} from '../../components/ResetPasswordModal';
import { ChangePasswordCard } from '../../components/ChangePasswordCard';
import { AdminBillingSection, AdminReportsSection } from './AdminBillingReports';
import { AdminVillageBilling } from './AdminVillageBilling';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  createManagedUser,
  deleteSchedule,
  deleteTariff,
  fetchProfilesByRole,
  fetchVillageBills,
  fetchVillageById,
  fetchVillageCustomers,
  fetchVillageInvoices,
  fetchVillagePayments,
  fetchVillagePickups,
  fetchVillageSchedules,
  fetchVillageTariffs,
  toggleTariffActive,
  updateCustomerCoordinates,
  updateCustomerStatus,
  upsertSchedule,
  upsertTariff,
} from '../../services/dataService';
import type {
  BillWithStatus,
  Customer,
  CustomerStatus,
  Payment,
  Pickup,
  Profile,
  Schedule,
  Tariff,
  Village,
  VillageInvoice,
} from '../../types/database';
import { formatDateId, formatRupiah } from '../../lib/format';

export function AdminDesaPortal() {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();

  const villageId = profile?.village_id || '';
  const villageName = profile?.village_name || 'Desa Mitra';

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [petugasList, setPetugasList] = useState<Profile[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [bills, setBills] = useState<BillWithStatus[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [pickups, setPickups] = useState<Pickup[]>([]);
  const [villageInfo, setVillageInfo] = useState<Village | null>(null);
  const [villageInvoices, setVillageInvoices] = useState<VillageInvoice[]>([]);
  const [billingMigrationNeeded, setBillingMigrationNeeded] = useState(false);
  const [loading, setLoading] = useState(true);

  // Modal Reset Sandi Warga / Petugas
  const [resetTarget, setResetTarget] = useState<ResetPasswordTarget | null>(null);

  // Filter Warga
  const [custFilter, setCustFilter] = useState<'all' | CustomerStatus>('all');
  const [custSearch, setCustSearch] = useState('');

  // Modal Koreksi Koordinat Peta
  const [coordCustomer, setCoordCustomer] = useState<Customer | null>(null);
  const [coordPos, setCoordPos] = useState<[number, number]>([-6.9815, 109.1395]);
  const [savingCoord, setSavingCoord] = useState(false);

  // Modal Tambah Warga Manual
  const [addWargaOpen, setAddWargaOpen] = useState(false);
  const [wName, setWName] = useState('');
  const [wPhone, setWPhone] = useState('');
  const [wEmail, setWEmail] = useState('');
  const [wPassword, setWPassword] = useState('');
  const [wAddress, setWAddress] = useState('');
  const [wRtRw, setWRtRw] = useState('');
  const [wTariffId, setWTariffId] = useState('');
  const [wCoords, setWCoords] = useState<[number, number]>([-6.9815, 109.1395]);
  const [savingWarga, setSavingWarga] = useState(false);

  // Form Tambah Petugas
  const [pName, setPName] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pPassword, setPPassword] = useState('');
  const [savingPetugas, setSavingPetugas] = useState(false);

  // Modal & Form Tarif (Tambah / Edit)
  const [tariffModalOpen, setTariffModalOpen] = useState(false);
  const [editingTariff, setEditingTariff] = useState<Tariff | null>(null);
  const [tName, setTName] = useState('');
  const [tAmount, setTAmount] = useState('25000');
  const [tAdminFee, setTAdminFee] = useState('500');
  const [tDescription, setTDescription] = useState('');
  const [tActive, setTActive] = useState(true);
  const [savingTariff, setSavingTariff] = useState(false);

  // Form Jadwal
  const [sArea, setSArea] = useState('');
  const [sDay, setSDay] = useState('Senin, Rabu, Jumat');
  const [sPetugasId, setSPetugasId] = useState('');

  // Modal Invoice
  const [selectedInvoice, setSelectedInvoice] = useState<BillWithStatus | null>(null);

  const loadAll = useCallback(async () => {
    if (!villageId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [cList, pList, tList, sList, bList, payList, pkList, vInfo] = await Promise.all([
        fetchVillageCustomers(villageId),
        fetchProfilesByRole('petugas', villageId),
        fetchVillageTariffs(villageId),
        fetchVillageSchedules(villageId),
        fetchVillageBills(villageId),
        fetchVillagePayments(villageId),
        fetchVillagePickups(villageId),
        fetchVillageById(villageId),
      ]);
      setCustomers(cList);
      setPetugasList(pList);
      setTariffs(tList);
      setSchedules(sList);
      setBills(bList);
      setPayments(payList);
      setPickups(pkList);
      setVillageInfo(vInfo);
      if (tList.length > 0 && !wTariffId) setWTariffId(tList[0].id);
      if (pList.length > 0 && !sPetugasId) setSPetugasId(pList[0].id);

      try {
        const vInv = await fetchVillageInvoices(villageId);
        setVillageInvoices(vInv);
        setBillingMigrationNeeded(false);
      } catch {
        setVillageInvoices([]);
        setBillingMigrationNeeded(true);
      }
    } catch (err) {
      showToast(
        'Gagal memuat data desa',
        err instanceof Error ? err.message : 'Coba muat ulang halaman.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [villageId, wTariffId, sPetugasId, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleVerifyCustomer = async (cust: Customer, status: CustomerStatus) => {
    try {
      const fallbackTariff = cust.tariff_id || tariffs[0]?.id || null;
      await updateCustomerStatus(cust.id, status, fallbackTariff);
      showToast(
        status === 'active' ? 'Warga disetujui' : 'Pendaftaran ditolak',
        `${cust.full_name} kini berstatus ${status === 'active' ? 'Aktif' : 'Ditolak'}.`
      );
      await loadAll();
    } catch (err) {
      showToast('Gagal memperbarui status', err instanceof Error ? err.message : '', 'error');
    }
  };

  const openCoordModal = (cust: Customer) => {
    setCoordCustomer(cust);
    setCoordPos([cust.latitude ?? -6.9815, cust.longitude ?? 109.1395]);
  };

  const handleSaveCoordinates = async () => {
    if (!coordCustomer) return;
    setSavingCoord(true);
    try {
      await updateCustomerCoordinates(coordCustomer.id, coordPos[0], coordPos[1]);
      setCoordCustomer(null);
      showToast(
        'Koordinat rumah diperbarui',
        `Titik peta untuk ${coordCustomer.full_name} berhasil dikoreksi.`
      );
      await loadAll();
    } catch (err) {
      showToast('Gagal menyimpan koordinat', err instanceof Error ? err.message : '', 'error');
    } finally {
      setSavingCoord(false);
    }
  };

  const handleAddWargaManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWarga(true);
    try {
      await createManagedUser({
        email: wEmail,
        password: wPassword,
        full_name: wName,
        phone: wPhone,
        role: 'warga',
        village_id: villageId,
        address: wAddress,
        rt_rw: wRtRw,
        tariff_id: wTariffId || tariffs[0]?.id,
        latitude: wCoords[0],
        longitude: wCoords[1],
      });
      setAddWargaOpen(false);
      setWName('');
      setWPhone('');
      setWEmail('');
      setWPassword('');
      setWAddress('');
      setWRtRw('');
      showToast('Warga manual ditambahkan', 'Akun warga langsung aktif dan siap ditagih.');
      await loadAll();
    } catch (err) {
      showToast('Gagal menambah warga', err instanceof Error ? err.message : '', 'error');
    } finally {
      setSavingWarga(false);
    }
  };

  const handleAddPetugas = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPetugas(true);
    try {
      await createManagedUser({
        email: pEmail,
        password: pPassword,
        full_name: pName,
        phone: pPhone,
        role: 'petugas',
        village_id: villageId,
      });
      setPName('');
      setPPhone('');
      setPEmail('');
      setPPassword('');
      showToast('Akun petugas dibuat', 'Petugas dapat login melalui /petugas/login.');
      await loadAll();
    } catch (err) {
      showToast('Gagal membuat akun petugas', err instanceof Error ? err.message : '', 'error');
    } finally {
      setSavingPetugas(false);
    }
  };

  const openCreateTariffModal = () => {
    setEditingTariff(null);
    setTName('');
    setTAmount('25000');
    setTAdminFee('500');
    setTDescription('');
    setTActive(true);
    setTariffModalOpen(true);
  };

  const openEditTariffModal = (tariff: Tariff) => {
    setEditingTariff(tariff);
    setTName(tariff.name);
    setTAmount(String(tariff.amount));
    setTAdminFee(String(tariff.admin_fee ?? 500));
    setTDescription(tariff.description || '');
    setTActive(tariff.is_active !== false);
    setTariffModalOpen(true);
  };

  const handleSaveTariff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim()) return;
    setSavingTariff(true);
    try {
      await upsertTariff({
        id: editingTariff?.id,
        village_id: villageId,
        name: tName,
        amount: Math.max(0, Number(tAmount) || 0),
        admin_fee: Math.max(0, Number(tAdminFee) || 0),
        description: tDescription,
        is_active: tActive,
      });
      setTariffModalOpen(false);
      showToast(
        editingTariff ? 'Kategori tarif diperbarui' : 'Kategori tarif ditambahkan',
        editingTariff
          ? `Nominal ${tName.trim()} diperbarui dan otomatis berlaku untuk tagihan bulanan baru.`
          : `Tarif ${tName.trim()} siap ditetapkan pada pelanggan warga.`
      );
      await loadAll();
    } catch (err) {
      showToast('Gagal menyimpan tarif', err instanceof Error ? err.message : '', 'error');
    } finally {
      setSavingTariff(false);
    }
  };

  const handleToggleTariff = async (tariff: Tariff) => {
    const nextActive = tariff.is_active === false;
    try {
      await toggleTariffActive(tariff.id, nextActive);
      showToast(
        nextActive ? 'Kategori tarif diaktifkan' : 'Kategori tarif dinonaktifkan',
        `${tariff.name} kini berstatus ${nextActive ? 'Aktif' : 'Nonaktif'}.`
      );
      await loadAll();
    } catch (err) {
      showToast('Gagal mengubah status tarif', err instanceof Error ? err.message : '', 'error');
    }
  };

  const handleDeleteTariff = async (tariff: Tariff) => {
    try {
      await deleteTariff(tariff.id);
      showToast('Kategori tarif dihapus', `${tariff.name} telah dihapus.`);
      await loadAll();
    } catch (err) {
      showToast('Gagal menghapus tarif', err instanceof Error ? err.message : '', 'error');
    }
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sArea.trim() || !sDay.trim()) return;
    try {
      await upsertSchedule({
        village_id: villageId,
        petugas_id: sPetugasId || null,
        area_name: sArea,
        day_of_week: sDay,
      });
      setSArea('');
      showToast('Jadwal pengangkutan disimpan', 'Jadwal baru berhasil ditambahkan.');
      await loadAll();
    } catch (err) {
      showToast('Gagal menyimpan jadwal', err instanceof Error ? err.message : '', 'error');
    }
  };

  // Metrik Ringkasan Desa
  const activeCustomers = customers.filter((c) => c.status === 'active');
  const pendingCustomers = customers.filter((c) => c.status === 'pending');
  const overdueBills = bills.filter((b) => b.billing_state === 'overdue');
  const totalRevenue = payments.reduce((sum, p) => sum + p.amount, 0);
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayPickedUp = pickups.filter(
    (pk) => pk.pickup_date === todayStr && pk.status === 'picked_up'
  ).length;
  const pickupProgressPct =
    activeCustomers.length > 0
      ? Math.min(100, Math.round((todayPickedUp / activeCustomers.length) * 100))
      : 0;

  const filteredCustomers = customers.filter((c) => {
    const matchStatus = custFilter === 'all' || c.status === custFilter;
    const q = custSearch.trim().toLowerCase();
    const matchSearch =
      !q ||
      (c.full_name || '').toLowerCase().includes(q) ||
      c.address.toLowerCase().includes(q) ||
      (c.rt_rw || '').toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const isVillageSuspended = villageInfo?.subscription_status === 'suspended';

  const urgentVillageInvoice = useMemo(() => {
    const unpaidActivation = villageInvoices.find(
      (inv) => inv.status === 'unpaid' && inv.type === 'activation'
    );
    if (unpaidActivation) return unpaidActivation;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return (
      villageInvoices.find((inv) => {
        if (inv.status !== 'unpaid') return false;
        const due = new Date(`${inv.due_date.slice(0, 10)}T00:00:00`);
        const diff = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        return diff <= 7;
      }) || null
    );
  }, [villageInvoices]);

  const urgentVillageDays = useMemo(() => {
    if (!urgentVillageInvoice) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(`${urgentVillageInvoice.due_date.slice(0, 10)}T00:00:00`);
    return Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }, [urgentVillageInvoice]);

  const unpaidVillageInvoicesCount = villageInvoices.filter((inv) => inv.status === 'unpaid').length;

  const navItems: SidebarNavItem[] = [
    { to: '/admin', label: 'Dashboard Desa', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    {
      to: '/admin/warga',
      label: 'Warga & Verifikasi',
      icon: <Users className="h-4 w-4" />,
      badge: pendingCustomers.length,
    },
    { to: '/admin/petugas', label: 'Petugas Lapangan', icon: <Truck className="h-4 w-4" /> },
    { to: '/admin/tarif-jadwal', label: 'Tarif & Jadwal', icon: <Calendar className="h-4 w-4" /> },
    {
      to: '/admin/tagihan',
      label: 'Tagihan & Invoice',
      icon: <Receipt className="h-4 w-4" />,
      badge: overdueBills.length,
    },
    { to: '/admin/laporan', label: 'Laporan Kas', icon: <FileBarChart2 className="h-4 w-4" /> },
    {
      to: '/admin/langganan',
      label: 'Langganan & Tagihan',
      icon: <CreditCard className="h-4 w-4" />,
      badge: unpaidVillageInvoicesCount,
    },
    { to: '/admin/profil', label: 'Profil & Keamanan', icon: <ShieldCheck className="h-4 w-4" /> },
  ];

  const pageTitleMap: Record<string, string> = {
    '/admin': `Dashboard ${villageName}`,
    '/admin/warga': 'Data Warga & Verifikasi',
    '/admin/petugas': 'Kelola Petugas Lapangan',
    '/admin/tarif-jadwal': 'Kategori Tarif & Jadwal Angkut',
    '/admin/tagihan': 'Tagihan & Invoice Bulanan',
    '/admin/laporan': 'Laporan Kas & Pengangkutan',
    '/admin/langganan': `Langganan & Tagihan ${villageName}`,
    '/admin/profil': 'Profil & Keamanan Akun',
  };

  const guardSuspended = (element: React.ReactNode) =>
    isVillageSuspended ? <Navigate to="/admin/langganan" replace /> : element;

  return (
    <DesktopSidebarLayout
      roleLabel="Admin Desa"
      subtitle={villageName}
      navItems={navItems}
      pageTitle={pageTitleMap[location.pathname] || `Dashboard ${villageName}`}
      headerAction={
        !isVillageSuspended ? (
          <button
            type="button"
            onClick={() => setAddWargaOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-2xl bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary/90"
          >
            <UserPlus className="h-4 w-4" />
            Tambah Warga
          </button>
        ) : undefined
      }
    >
      {!loading && urgentVillageInvoice && location.pathname !== '/admin/langganan' && (
        <div
          role="alert"
          className={`mb-5 flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow-xs sm:flex-row sm:items-center ${
            urgentVillageDays !== null && urgentVillageDays < 0
              ? 'border-red-300 bg-status-danger-bg text-status-danger-text'
              : 'border-amber-300 bg-status-warning-bg text-status-warning-text'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-display text-sm font-extrabold">
                {urgentVillageInvoice.type === 'activation'
                  ? 'Tagihan Aktivasi Awal Desa Belum Dibayar (Rp 500.000)'
                  : urgentVillageDays !== null && urgentVillageDays < 0
                  ? `Tagihan Langganan Desa Menunggak (${Math.abs(urgentVillageDays)} Hari)`
                  : `Tagihan Langganan Desa Segera Jatuh Tempo (${
                      urgentVillageDays === 0 ? 'Hari Ini' : `${urgentVillageDays} Hari Lagi`
                    })`}
              </p>
              <p className="mt-0.5 text-xs">
                Invoice <span className="font-mono font-bold">{urgentVillageInvoice.invoice_number}</span>{' '}
                jatuh tempo {formatDateId(urgentVillageInvoice.due_date)}. Segera selesaikan
                pembayaran agar layanan portal desa tetap aktif.
              </p>
            </div>
          </div>
          <Link
            to="/admin/langganan"
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-surface px-4 text-xs font-extrabold text-primary shadow-2xs transition hover:bg-mint"
          >
            Bayar Sekarang
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-3xl bg-surface-muted" />
          ))}
        </div>
      ) : (
        <Routes>
          {/* RINGKASAN DASHBOARD DESA */}
          <Route
            index
            element={guardSuspended(
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-3xl border border-outline-variant bg-surface p-5">
                    <div className="flex items-center justify-between text-on-surface-muted">
                      <span className="text-xs font-semibold">Warga Aktif / Pending</span>
                      <Users className="h-4 w-4 text-primary" />
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold text-primary tabular-nums">
                      {activeCustomers.length}
                      <span className="ml-1.5 text-base font-semibold text-status-warning-text">
                        / {pendingCustomers.length}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-on-surface-muted">
                      {pendingCustomers.length} menunggu verifikasi
                    </p>
                  </div>

                  <div className="rounded-3xl border border-outline-variant bg-surface p-5">
                    <div className="flex items-center justify-between text-on-surface-muted">
                      <span className="text-xs font-semibold">Pemasukan Kas Desa</span>
                      <Wallet className="h-4 w-4 text-emerald" />
                    </div>
                    <p className="mt-2 font-mono text-2xl font-extrabold text-primary tabular-nums">
                      {formatRupiah(totalRevenue)}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-muted">
                      {payments.length} transaksi tercatat lunas
                    </p>
                  </div>

                  <div className="rounded-3xl border border-outline-variant bg-surface p-5">
                    <div className="flex items-center justify-between text-on-surface-muted">
                      <span className="text-xs font-semibold">Tagihan Menunggak</span>
                      <AlertTriangle className="h-4 w-4 text-status-danger-text" />
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold text-status-danger-text tabular-nums">
                      {overdueBills.length}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-muted">
                      Total {formatRupiah(overdueBills.reduce((s, b) => s + b.amount, 0))}
                    </p>
                  </div>

                  <div className="rounded-3xl border border-outline-variant bg-surface p-5">
                    <div className="flex items-center justify-between text-on-surface-muted">
                      <span className="text-xs font-semibold">Progres Angkut Hari Ini</span>
                      <Truck className="h-4 w-4 text-primary" />
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold text-primary tabular-nums">
                      {pickupProgressPct}%
                    </p>
                    <p className="mt-1 text-xs text-on-surface-muted">
                      {todayPickedUp} dari {activeCustomers.length} rumah aktif
                    </p>
                  </div>
                </div>

                {/* Antrean Verifikasi Cepat */}
                <div className="rounded-3xl border border-outline-variant bg-surface p-6">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    Antrean Verifikasi Warga Baru ({pendingCustomers.length})
                  </h2>
                  <p className="mt-1 text-sm text-on-surface-muted">
                    Periksa alamat dan titik koordinat rumah warga sebelum menyetujui pendaftaran.
                  </p>

                  <div className="mt-4 space-y-3">
                    {pendingCustomers.length === 0 ? (
                      <p className="rounded-2xl bg-mint p-5 text-sm text-on-surface-muted">
                        Semua pendaftaran warga telah diverifikasi.
                      </p>
                    ) : (
                      pendingCustomers.map((c) => (
                        <div
                          key={c.id}
                          className="flex flex-col justify-between gap-3 rounded-2xl border border-outline-variant p-4 sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="font-display text-sm font-bold text-on-surface">
                              {c.full_name}
                            </p>
                            <p className="text-xs text-on-surface-muted">
                              {c.address} {c.rt_rw ? `· ${c.rt_rw}` : ''} · {c.phone || '-'}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => openCoordModal(c)}
                              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-outline-variant px-3 text-xs font-semibold text-primary hover:bg-mint"
                            >
                              <MapPin className="h-3.5 w-3.5" />
                              Cek Peta
                            </button>
                            <button
                              type="button"
                              onClick={() => handleVerifyCustomer(c, 'active')}
                              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald px-3.5 text-xs font-bold text-on-emerald hover:bg-emerald/90"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() => handleVerifyCustomer(c, 'rejected')}
                              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-status-danger-bg px-3.5 text-xs font-semibold text-status-danger-text"
                            >
                              <X className="h-3.5 w-3.5" />
                              Tolak
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          />

          {/* WARGA & VERIFIKASI */}
          <Route
            path="warga"
            element={guardSuspended(
              <div className="rounded-3xl border border-outline-variant bg-surface p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-display text-lg font-bold text-on-surface">
                      Daftar Pelanggan Warga
                    </h2>
                    <p className="mt-1 text-sm text-on-surface-muted">
                      Verifikasi warga pending, tambah warga manual, atau koreksi titik koordinat
                      rumah pada peta Leaflet.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddWargaOpen(true)}
                    className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-on-primary"
                  >
                    <Plus className="h-4 w-4" />
                    Tambah Warga Manual
                  </button>
                </div>

                {/* Filter & Pencarian */}
                <div className="mt-5 flex flex-col justify-between gap-3 md:flex-row md:items-center">
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'all', label: `Semua (${customers.length})` },
                      { id: 'pending', label: `Pending (${pendingCustomers.length})` },
                      { id: 'active', label: `Aktif (${activeCustomers.length})` },
                      {
                        id: 'rejected',
                        label: `Ditolak (${customers.filter((c) => c.status === 'rejected').length})`,
                      },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCustFilter(tab.id as typeof custFilter)}
                        className={`min-h-[40px] rounded-2xl px-3.5 text-xs font-bold transition ${
                          custFilter === tab.id
                            ? 'bg-primary text-on-primary'
                            : 'border border-outline-variant bg-mint/60 text-on-surface-muted hover:text-primary'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full md:w-72">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
                    <input
                      type="text"
                      value={custSearch}
                      onChange={(e) => setCustSearch(e.target.value)}
                      placeholder="Cari nama, alamat, atau RT/RW..."
                      className="w-full rounded-2xl border border-outline-variant bg-mint/40 py-2.5 pl-10 pr-4 text-sm focus:border-primary focus:bg-surface"
                    />
                  </div>
                </div>

                {/* Daftar Warga */}
                <div className="mt-5 space-y-3">
                  {filteredCustomers.length === 0 ? (
                    <p className="rounded-2xl bg-mint p-6 text-center text-sm text-on-surface-muted">
                      Tidak ada warga yang ditemukan.
                    </p>
                  ) : (
                    filteredCustomers.map((c) => {
                      const stCls =
                        c.status === 'active'
                          ? 'bg-status-success-bg text-status-success-text'
                          : c.status === 'pending'
                          ? 'bg-status-warning-bg text-status-warning-text'
                          : 'bg-status-danger-bg text-status-danger-text';
                      const stLabel =
                        c.status === 'active'
                          ? 'Aktif'
                          : c.status === 'pending'
                          ? 'Menunggu Verifikasi'
                          : 'Ditolak';

                      return (
                        <div
                          key={c.id}
                          className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant p-4 lg:flex-row lg:items-center"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-sm font-bold text-on-surface">
                                {c.full_name}
                              </span>
                              <span className={`rounded-xl px-2.5 py-0.5 text-xs font-bold ${stCls}`}>
                                {stLabel}
                              </span>
                            </div>
                            <p className="text-xs text-on-surface-muted">
                              {c.address} {c.rt_rw ? `· ${c.rt_rw}` : ''} · {c.phone || '-'}
                            </p>
                            <p className="font-mono text-xs text-on-surface-muted tabular-nums">
                              Tarif: {c.tariff_name || 'Belum diatur'}{' '}
                              {c.tariff_amount ? `(${formatRupiah(c.tariff_amount)})` : ''} · Pin:{' '}
                              {c.latitude && c.longitude
                                ? `${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)}`
                                : 'Belum dipetakan'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openCoordModal(c)}
                              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-outline-variant bg-mint px-3.5 text-xs font-semibold text-primary hover:border-emerald"
                            >
                              <MapPin className="h-3.5 w-3.5" />
                              Koreksi Peta
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setResetTarget({
                                  userId: c.user_id,
                                  fullName: c.full_name || 'Warga',
                                  role: 'warga',
                                  villageName,
                                  phone: c.phone,
                                  email: c.email,
                                })
                              }
                              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3.5 text-xs font-bold text-primary transition hover:border-emerald hover:bg-mint"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Reset Sandi
                            </button>

                            {c.status !== 'active' && (
                              <button
                                type="button"
                                onClick={() => handleVerifyCustomer(c, 'active')}
                                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald px-3.5 text-xs font-bold text-on-emerald"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Setujui
                              </button>
                            )}
                            {c.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => handleVerifyCustomer(c, 'rejected')}
                                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-status-danger-bg px-3.5 text-xs font-semibold text-status-danger-text"
                              >
                                <X className="h-3.5 w-3.5" />
                                Tolak
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          />

          {/* PETUGAS LAPANGAN */}
          <Route
            path="petugas"
            element={guardSuspended(
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="rounded-3xl border border-outline-variant bg-surface p-6 lg:col-span-5">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    Buat Akun Petugas Desa
                  </h2>
                  <p className="mt-1 text-sm text-on-surface-muted">
                    Petugas menggunakan akun ini untuk masuk di <code className="font-mono text-xs">/petugas/login</code> dan mencatat pengangkutan serta pembayaran tunai.
                  </p>
                  <form onSubmit={handleAddPetugas} className="mt-5 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold">Nama Lengkap Petugas *</label>
                      <input
                        type="text"
                        required
                        value={pName}
                        onChange={(e) => setPName(e.target.value)}
                        placeholder="Contoh: Slamet Riyadi"
                        className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold">Nomor HP / WA</label>
                      <input
                        type="tel"
                        value={pPhone}
                        onChange={(e) => setPPhone(e.target.value)}
                        placeholder="0852-xxxx-xxxx"
                        className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold">Email Login *</label>
                      <input
                        type="email"
                        required
                        value={pEmail}
                        onChange={(e) => setPEmail(e.target.value)}
                        placeholder="petugas@desa.id"
                        className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold">Kata Sandi (min. 8 karakter) *</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={pPassword}
                        onChange={(e) => setPPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingPetugas}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary/90 disabled:opacity-60"
                    >
                      <UserPlus className="h-4 w-4" />
                      {savingPetugas ? 'Menyimpan...' : 'Buat Akun Petugas'}
                    </button>
                  </form>
                </div>

                <div className="rounded-3xl border border-outline-variant bg-surface p-6 lg:col-span-7">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    Daftar Petugas {villageName} ({petugasList.length})
                  </h2>
                  <div className="mt-5 space-y-3">
                    {petugasList.length === 0 ? (
                      <p className="rounded-2xl bg-mint p-5 text-sm text-on-surface-muted">
                        Belum ada petugas terdaftar di desa ini.
                      </p>
                    ) : (
                      petugasList.map((pt) => (
                        <div
                          key={pt.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-outline-variant p-4"
                        >
                          <div>
                            <p className="font-display text-sm font-bold text-on-surface">
                              {pt.full_name}
                            </p>
                            <p className="font-mono text-xs text-on-surface-muted">
                              {pt.phone || 'Tanpa nomor HP'} {pt.email ? `· ${pt.email}` : ''}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-xl bg-status-success-bg px-3 py-1 text-xs font-bold text-status-success-text">
                              Petugas Aktif
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setResetTarget({
                                  userId: pt.id,
                                  fullName: pt.full_name,
                                  role: 'petugas',
                                  villageName,
                                  phone: pt.phone,
                                  email: pt.email,
                                })
                              }
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-outline-variant bg-mint px-3 text-xs font-bold text-primary transition hover:border-emerald hover:bg-primary hover:text-white"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Reset Sandi
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          />

          {/* TARIF & JADWAL */}
          <Route
            path="tarif-jadwal"
            element={guardSuspended(
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Pengaturan Tarif Iuran Warga */}
                <div className="rounded-3xl border border-outline-variant bg-surface p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="flex items-center gap-2 font-display text-lg font-bold text-on-surface">
                        <Tag className="h-5 w-5 text-primary" />
                        Pengaturan Tarif Iuran Warga
                      </h2>
                      <p className="mt-1 text-xs text-on-surface-muted">
                        Atur kategori tarif lokal khusus untuk {villageName}.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openCreateTariffModal}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl bg-primary px-4 text-xs font-bold text-on-primary transition hover:bg-primary/90"
                    >
                      <Plus className="h-4 w-4 text-lime" />
                      Tambah Kategori Tarif
                    </button>
                  </div>

                  <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-outline-variant bg-mint/80 p-3.5 text-xs leading-relaxed text-on-surface-muted">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      Perubahan nominal kategori tarif akan{' '}
                      <strong className="text-on-surface">otomatis berlaku</strong> pada tagihan
                      bulanan baru yang digenerate untuk warga di kategori tersebut (tidak mengubah
                      tagihan yang sudah terbit sebelumnya).
                    </span>
                  </div>

                  <div className="mt-5 space-y-3">
                    {tariffs.length === 0 ? (
                      <p className="rounded-2xl bg-mint p-5 text-center text-sm text-on-surface-muted">
                        Belum ada kategori tarif. Klik <strong>Tambah Kategori Tarif</strong> untuk
                        memulai.
                      </p>
                    ) : (
                      tariffs.map((t) => {
                        const active = t.is_active !== false;
                        return (
                          <div
                            key={t.id}
                            className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition sm:flex-row sm:items-center ${
                              active
                                ? 'border-outline-variant bg-surface'
                                : 'border-outline-variant/60 bg-surface-muted/50 opacity-75'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-display text-sm font-bold text-on-surface">
                                  {t.name}
                                </p>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    active
                                      ? 'bg-status-success-bg text-status-success-text'
                                      : 'bg-surface-muted text-on-surface-muted'
                                  }`}
                                >
                                  {active ? 'Aktif' : 'Nonaktif'}
                                </span>
                              </div>
                              <p className="mt-1 font-mono text-sm font-extrabold text-primary tabular-nums">
                                {formatRupiah(t.amount)}{' '}
                                <span className="font-sans text-xs font-medium text-on-surface-muted">
                                  / bulan · Admin Online: {formatRupiah(t.admin_fee ?? 500)}
                                </span>
                              </p>
                              {t.description && (
                                <p className="mt-1 text-xs text-on-surface-muted">{t.description}</p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditTariffModal(t)}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-outline-variant bg-mint px-3 text-xs font-bold text-primary transition hover:border-emerald"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleTariff(t)}
                                title={active ? 'Nonaktifkan kategori' : 'Aktifkan kategori'}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-outline-variant bg-surface px-3 text-xs font-semibold text-on-surface hover:bg-surface-muted"
                              >
                                <Power className="h-3.5 w-3.5" />
                                {active ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTariff(t)}
                                aria-label={`Hapus tarif ${t.name}`}
                                className="flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-status-danger-bg text-status-danger-text hover:opacity-85"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Jadwal Pengangkutan */}
                <div className="rounded-3xl border border-outline-variant bg-surface p-6">
                  <h2 className="flex items-center gap-2 font-display text-lg font-bold text-on-surface">
                    <Calendar className="h-5 w-5 text-primary" />
                    Jadwal Pengangkutan RT/RW
                  </h2>
                  <form onSubmit={handleAddSchedule} className="mt-4 space-y-3">
                    <input
                      type="text"
                      required
                      value={sArea}
                      onChange={(e) => setSArea(e.target.value)}
                      placeholder="Area RT/RW (mis. RT 01-03 / RW 02)"
                      className="w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        value={sDay}
                        onChange={(e) => setSDay(e.target.value)}
                        placeholder="Hari (mis. Senin, Rabu, Jumat)"
                        className="w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                      />
                      <select
                        value={sPetugasId}
                        onChange={(e) => setSPetugasId(e.target.value)}
                        className="w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                      >
                        <option value="">Pilih Petugas</option>
                        {petugasList.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.full_name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-on-primary"
                    >
                      Simpan Jadwal Pengangkutan
                    </button>
                  </form>

                  <div className="mt-5 space-y-2.5">
                    {schedules.map((sc) => (
                      <div
                        key={sc.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-outline-variant p-4"
                      >
                        <div>
                          <p className="font-display text-sm font-bold text-on-surface">
                            {sc.area_name}
                          </p>
                          <p className="text-xs text-on-surface-muted">
                            {sc.day_of_week} · Petugas: {sc.petugas_name || 'Belum ditugaskan'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteSchedule(sc.id).then(loadAll)}
                          aria-label={`Hapus jadwal ${sc.area_name}`}
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-status-danger-bg text-status-danger-text"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          />

          {/* TAGIHAN & INVOICE */}
          <Route
            path="tagihan"
            element={guardSuspended(
              <AdminBillingSection
                villageId={villageId}
                villageName={villageName}
                adminUserId={profile?.id || ''}
                adminName={profile?.full_name || 'Admin Desa'}
                bills={bills}
                defaultTariffAmount={tariffs[0]?.amount ?? 25000}
                onRefresh={loadAll}
                onOpenInvoice={setSelectedInvoice}
              />
            )}
          />

          {/* LAPORAN KAS */}
          <Route
            path="laporan"
            element={guardSuspended(
              <AdminReportsSection
                villageName={villageName}
                bills={bills}
                payments={payments}
                pickups={pickups}
              />
            )}
          />

          {/* LANGGANAN & TAGIHAN MITRA (SELALU DAPAT DIAKSES WALAU SUSPENDED) */}
          <Route
            path="langganan"
            element={
              <AdminVillageBilling
                village={villageInfo}
                villageName={villageName}
                invoices={villageInvoices}
                migrationNeeded={billingMigrationNeeded}
                onRefresh={loadAll}
              />
            }
          />

          {/* PROFIL & KEAMANAN (GANTI SANDI ADMIN DESA) */}
          <Route
            path="profil"
            element={guardSuspended(
              <div className="space-y-6">
                <div className="rounded-3xl border border-outline-variant bg-surface p-6 shadow-soft">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    Informasi Akun Admin Desa
                  </h2>
                  <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div className="rounded-2xl bg-mint p-4">
                      <dt className="text-xs text-on-surface-muted">Nama Lengkap</dt>
                      <dd className="mt-1 font-bold text-on-surface">{profile?.full_name || '-'}</dd>
                    </div>
                    <div className="rounded-2xl bg-mint p-4">
                      <dt className="text-xs text-on-surface-muted">Desa Mitra</dt>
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
            )}
          />
        </Routes>
      )}

      {/* Modal Koreksi Titik Koordinat Rumah */}
      {coordCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-deep/60 p-4 backdrop-blur-xs"
          onClick={() => setCoordCustomer(null)}
        >
          <div
            className="w-full max-w-xl rounded-3xl border border-outline-variant bg-surface p-6 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-on-surface">
                  Koreksi Titik Rumah — {coordCustomer.full_name}
                </h3>
                <p className="text-xs text-on-surface-muted">
                  Ketuk peta atau geser pin ke lokasi tepat rumah warga.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCoordCustomer(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-outline-variant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <LeafletMap
                selectable
                selectedPosition={coordPos}
                onSelectPosition={(lat, lng) => setCoordPos([lat, lng])}
                className="h-72 w-full"
              />
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl bg-mint px-4 py-2.5 text-xs">
              <span className="text-on-surface-muted">Koordinat Baru</span>
              <span className="font-mono font-bold text-primary tabular-nums">
                {coordPos[0].toFixed(6)}, {coordPos[1].toFixed(6)}
              </span>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                disabled={savingCoord}
                onClick={handleSaveCoordinates}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary/90 disabled:opacity-60"
              >
                {savingCoord ? 'Menyimpan...' : 'Simpan Koordinat Baru'}
              </button>
              <button
                type="button"
                onClick={() => setCoordCustomer(null)}
                className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-outline-variant px-5 text-sm font-semibold"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Warga Manual */}
      {addWargaOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-deep/60 p-4 backdrop-blur-xs"
          onClick={() => setAddWargaOpen(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-outline-variant bg-surface p-6 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-on-surface">
                Tambah Warga Manual (Langsung Aktif)
              </h3>
              <button
                type="button"
                onClick={() => setAddWargaOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-outline-variant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddWargaManual} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={wName}
                  onChange={(e) => setWName(e.target.value)}
                  placeholder="Nama Lengkap *"
                  className="rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                />
                <input
                  type="tel"
                  required
                  value={wPhone}
                  onChange={(e) => setWPhone(e.target.value)}
                  placeholder="Nomor HP / WA *"
                  className="rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 font-mono text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="email"
                  required
                  value={wEmail}
                  onChange={(e) => setWEmail(e.target.value)}
                  placeholder="Email Login *"
                  className="rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={wPassword}
                  onChange={(e) => setWPassword(e.target.value)}
                  placeholder="Kata Sandi Awal (min. 8) *"
                  className="rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={wAddress}
                  onChange={(e) => setWAddress(e.target.value)}
                  placeholder="Alamat Rumah *"
                  className="rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm sm:col-span-2"
                />
                <input
                  type="text"
                  required
                  value={wRtRw}
                  onChange={(e) => setWRtRw(e.target.value)}
                  placeholder="RT 03/RW 02"
                  className="rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">Kategori Tarif</label>
                <select
                  value={wTariffId}
                  onChange={(e) => setWTariffId(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                >
                  {tariffs.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — {formatRupiah(t.amount)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold">
                  Titik Rumah di Peta ({wCoords[0].toFixed(5)}, {wCoords[1].toFixed(5)})
                </label>
                <LeafletMap
                  selectable
                  selectedPosition={wCoords}
                  onSelectPosition={(lat, lng) => setWCoords([lat, lng])}
                  className="h-52 w-full"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingWarga}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-on-primary disabled:opacity-60"
                >
                  {savingWarga ? 'Menyimpan...' : 'Simpan Warga Baru'}
                </button>
                <button
                  type="button"
                  onClick={() => setAddWargaOpen(false)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-outline-variant px-5 text-sm font-semibold"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Kategori Tarif */}
      {tariffModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-deep/60 p-4 backdrop-blur-xs"
          onClick={() => setTariffModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-outline-variant bg-surface p-6 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-on-surface">
                {editingTariff ? 'Edit Kategori Tarif' : 'Tambah Kategori Tarif Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setTariffModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-outline-variant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTariff} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface">
                  Nama Kategori Tarif *
                </label>
                <input
                  type="text"
                  required
                  value={tName}
                  onChange={(e) => setTName(e.target.value)}
                  placeholder="Contoh: Rumah Tangga Reguler / UMKM / Kost"
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-on-surface">
                    Tarif Bulanan (Rp) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={500}
                    value={tAmount}
                    onChange={(e) => setTAmount(e.target.value)}
                    placeholder="25000"
                    className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface">
                    Biaya Admin Online (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={tAdminFee}
                    onChange={(e) => setTAdminFee(e.target.value)}
                    placeholder="500"
                    className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface">
                  Deskripsi Singkat (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={tDescription}
                  onChange={(e) => setTDescription(e.target.value)}
                  placeholder="Mis. Untuk rumah tangga 1 KK standar atau warung makan kecil"
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-2.5 text-sm"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-xs font-semibold text-on-surface">
                <input
                  type="checkbox"
                  checked={tActive}
                  onChange={(e) => setTActive(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Kategori Tarif Aktif (digunakan pada pilihan pelanggan &amp; tagihan baru)
              </label>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingTariff}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary/90 disabled:opacity-60"
                >
                  {savingTariff ? 'Menyimpan...' : editingTariff ? 'Simpan Perubahan' : 'Simpan Tarif'}
                </button>
                <button
                  type="button"
                  onClick={() => setTariffModalOpen(false)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-outline-variant px-5 text-sm font-semibold"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <InvoiceModal bill={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
      <ResetPasswordModal target={resetTarget} onClose={() => setResetTarget(null)} />
    </DesktopSidebarLayout>
  );
}
