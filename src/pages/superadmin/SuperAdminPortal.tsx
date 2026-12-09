import React, { useEffect, useState, useCallback } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Edit3,
  Globe,
  Inbox,
  KeyRound,
  MessageCircle,
  Plus,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { DesktopSidebarLayout, type SidebarNavItem } from '../../components/layouts/DesktopSidebarLayout';
import {
  ResetPasswordModal,
  type ResetPasswordTarget,
} from '../../components/ResetPasswordModal';
import { SuperAdminBilling } from './SuperAdminBilling';
import {
  createManagedUser,
  deleteVillage,
  fetchAllVillageInvoices,
  fetchAllVillages,
  fetchPartnerInquiries,
  fetchProfilesByRole,
  updateInquiryStatus,
  upsertVillage,
} from '../../services/dataService';
import type {
  PartnerInquiry,
  Profile,
  SubscriptionStatus,
  Village,
  VillageInvoice,
} from '../../types/database';
import { formatDateId, formatNumberId, formatRupiah, normalizeWaPhone } from '../../lib/format';
import { useToast } from '../../context/ToastContext';

const SUBSCRIPTION_META: Record<SubscriptionStatus, { label: string; cls: string }> = {
  active: { label: 'Aktif', cls: 'bg-status-success-bg text-status-success-text' },
  pending_activation: { label: 'Menunggu Aktivasi', cls: 'bg-surface-muted text-on-surface-muted' },
  due_soon: { label: 'Segera Jatuh Tempo', cls: 'bg-status-warning-bg text-status-warning-text' },
  overdue: { label: 'Menunggak', cls: 'bg-status-danger-bg text-status-danger-text' },
  suspended: { label: 'Suspended', cls: 'bg-status-danger-bg text-status-danger-text' },
  trial: { label: 'Trial', cls: 'bg-status-warning-bg text-status-warning-text' },
  inactive: { label: 'Nonaktif', cls: 'bg-status-danger-bg text-status-danger-text' },
};

export function SuperAdminPortal() {
  const { showToast } = useToast();
  const location = useLocation();

  const [villages, setVillages] = useState<Village[]>([]);
  const [inquiries, setInquiries] = useState<PartnerInquiry[]>([]);
  const [admins, setAdmins] = useState<Profile[]>([]);
  const [villageInvoices, setVillageInvoices] = useState<VillageInvoice[]>([]);
  const [billingMigrationNeeded, setBillingMigrationNeeded] = useState(false);
  const [loading, setLoading] = useState(true);

  // Modal Reset Sandi Admin Desa
  const [resetTarget, setResetTarget] = useState<ResetPasswordTarget | null>(null);

  // Modal Desa Mitra
  const [villageModalOpen, setVillageModalOpen] = useState(false);
  const [editingVillage, setEditingVillage] = useState<Village | null>(null);
  const [vName, setVName] = useState('');
  const [vDistrict, setVDistrict] = useState('');
  const [vStatus, setVStatus] = useState<SubscriptionStatus>('active');
  const [savingVillage, setSavingVillage] = useState(false);

  // Form Buat Akun Admin Desa
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminVillageId, setAdminVillageId] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [vList, iList, aList] = await Promise.all([
        fetchAllVillages(),
        fetchPartnerInquiries(),
        fetchProfilesByRole('admin_desa'),
      ]);
      setVillages(vList);
      setInquiries(iList);
      setAdmins(aList);
      if (vList.length > 0 && !adminVillageId) {
        setAdminVillageId(vList[0].id);
      }

      try {
        const invList = await fetchAllVillageInvoices();
        setVillageInvoices(invList);
        setBillingMigrationNeeded(false);
      } catch {
        setVillageInvoices([]);
        setBillingMigrationNeeded(true);
      }
    } catch (err) {
      showToast(
        'Gagal memuat data Super Admin',
        err instanceof Error ? err.message : 'Coba muat ulang halaman.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [adminVillageId, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateVillage = () => {
    setEditingVillage(null);
    setVName('');
    setVDistrict('');
    setVStatus('active');
    setVillageModalOpen(true);
  };

  const openEditVillage = (village: Village) => {
    setEditingVillage(village);
    setVName(village.name);
    setVDistrict(village.district || '');
    setVStatus(village.subscription_status);
    setVillageModalOpen(true);
  };

  const handleSaveVillage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vName.trim()) return;
    setSavingVillage(true);
    try {
      await upsertVillage({
        id: editingVillage?.id,
        name: vName,
        district: vDistrict,
        subscription_status: vStatus,
      });
      setVillageModalOpen(false);
      showToast(
        editingVillage ? 'Desa mitra diperbarui' : 'Desa mitra ditambahkan',
        `${vName} berhasil disimpan.`
      );
      await loadAll();
    } catch (err) {
      showToast('Gagal menyimpan desa', err instanceof Error ? err.message : '', 'error');
    } finally {
      setSavingVillage(false);
    }
  };

  const handleDeleteVillage = async (village: Village) => {
    try {
      await deleteVillage(village.id);
      showToast('Desa dihapus', `${village.name} dihapus dari daftar mitra.`);
      await loadAll();
    } catch (err) {
      showToast('Gagal menghapus desa', err instanceof Error ? err.message : '', 'error');
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminVillageId) {
      showToast('Pilih desa tujuan', 'Tambahkan atau pilih desa mitra terlebih dahulu.', 'warning');
      return;
    }
    setCreatingAdmin(true);
    try {
      await createManagedUser({
        email: adminEmail,
        password: adminPassword,
        full_name: adminName,
        phone: adminPhone,
        role: 'admin_desa',
        village_id: adminVillageId,
      });
      setAdminName('');
      setAdminEmail('');
      setAdminPhone('');
      setAdminPassword('');
      showToast(
        'Akun Admin Desa berhasil dibuat',
        'Admin Desa baru dapat langsung login melalui /admin/login.'
      );
      await loadAll();
    } catch (err) {
      showToast('Gagal membuat Admin Desa', err instanceof Error ? err.message : '', 'error');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleApproveInquiry = async (inq: PartnerInquiry) => {
    try {
      await updateInquiryStatus(inq.id, 'approved');
      await upsertVillage({
        name: inq.village_name,
        district: inq.district,
        subscription_status: 'active',
      });
      showToast(
        'Kemitraan disetujui',
        `${inq.village_name} ditambahkan ke daftar desa mitra aktif.`
      );
      await loadAll();
    } catch (err) {
      showToast('Gagal memproses pengajuan', err instanceof Error ? err.message : '', 'error');
    }
  };

  const activeVillageCount = villages.filter((v) => v.subscription_status === 'active').length;
  const totalCustomers = villages.reduce((acc, v) => acc + (v.customer_count || 0), 0);
  const newInquiryCount = inquiries.filter((i) => i.status === 'new').length;
  const unpaidPartnerInvoicesCount = villageInvoices.filter((inv) => inv.status === 'unpaid').length;
  const monthlyRecurring = activeVillageCount * 250000;

  const navItems: SidebarNavItem[] = [
    { to: '/super-admin', label: 'Ringkasan Global', icon: <Globe className="h-4 w-4" />, end: true },
    { to: '/super-admin/desa', label: 'Desa Mitra', icon: <Building2 className="h-4 w-4" /> },
    {
      to: '/super-admin/langganan',
      label: 'Langganan & Tagihan Mitra',
      icon: <CreditCard className="h-4 w-4" />,
      badge: unpaidPartnerInvoicesCount,
    },
    { to: '/super-admin/admin-desa', label: 'Akun Admin Desa', icon: <Users className="h-4 w-4" /> },
    {
      to: '/super-admin/pengajuan',
      label: 'Pengajuan Mitra',
      icon: <Inbox className="h-4 w-4" />,
      badge: newInquiryCount,
    },
  ];

  const pageTitleMap: Record<string, string> = {
    '/super-admin': 'Dashboard Global Desalink',
    '/super-admin/desa': 'Manajemen Desa Mitra',
    '/super-admin/langganan': 'Langganan & Tagihan Mitra',
    '/super-admin/admin-desa': 'Kelola Akun Admin Desa',
    '/super-admin/pengajuan': 'Pengajuan Kemitraan Masuk',
  };

  const pageTitle = pageTitleMap[location.pathname] || 'Dashboard Global Desalink';

  return (
    <DesktopSidebarLayout
      roleLabel="Super Admin"
      subtitle="Pengelola Platform Desalink"
      navItems={navItems}
      pageTitle={pageTitle}
      headerAction={
        <button
          type="button"
          onClick={openCreateVillage}
          className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-2xl bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Tambah Desa Mitra
        </button>
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-3xl bg-surface-muted" />
          ))}
        </div>
      ) : (
        <Routes>
          <Route
            index
            element={
              <div className="space-y-6">
                {/* KPI Global */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-3xl border border-outline-variant bg-surface p-5">
                    <div className="flex items-center justify-between text-on-surface-muted">
                      <span className="text-xs font-semibold">Desa Mitra Aktif</span>
                      <Building2 className="h-4 w-4 text-primary" />
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold text-primary tabular-nums">
                      {activeVillageCount}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-muted">
                      Dari total {villages.length} desa terdaftar
                    </p>
                  </div>

                  <div className="rounded-3xl border border-outline-variant bg-surface p-5">
                    <div className="flex items-center justify-between text-on-surface-muted">
                      <span className="text-xs font-semibold">Total Pelanggan Warga</span>
                      <Users className="h-4 w-4 text-emerald" />
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold text-primary tabular-nums">
                      {formatNumberId(totalCustomers)}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-muted">
                      Tersebar di seluruh desa mitra
                    </p>
                  </div>

                  <div className="rounded-3xl border border-outline-variant bg-surface p-5">
                    <div className="flex items-center justify-between text-on-surface-muted">
                      <span className="text-xs font-semibold">Pendapatan Langganan</span>
                      <Wallet className="h-4 w-4 text-primary" />
                    </div>
                    <p className="mt-2 font-mono text-2xl font-extrabold text-primary tabular-nums">
                      {formatRupiah(monthlyRecurring)}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-muted">
                      {activeVillageCount} desa × Rp 250.000/bulan
                    </p>
                  </div>

                  <div className="rounded-3xl border border-outline-variant bg-surface p-5">
                    <div className="flex items-center justify-between text-on-surface-muted">
                      <span className="text-xs font-semibold">Pengajuan Mitra Baru</span>
                      <Inbox className="h-4 w-4 text-status-warning-text" />
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold text-primary tabular-nums">
                      {newInquiryCount}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-muted">
                      Menunggu tindak lanjut tim
                    </p>
                  </div>
                </div>

                {/* Tabel Ringkas Desa Mitra */}
                <div className="rounded-3xl border border-outline-variant bg-surface p-6">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    Status Langganan Desa Mitra
                  </h2>
                  <p className="mt-1 text-sm text-on-surface-muted">
                    Pantau status aktif, masa uji coba (trial), dan desa nonaktif di seluruh wilayah.
                  </p>
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full min-w-[600px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-outline-variant text-xs font-semibold uppercase text-on-surface-muted">
                          <th className="pb-3">Nama Desa</th>
                          <th className="pb-3">Kecamatan / Wilayah</th>
                          <th className="pb-3 text-right">Warga</th>
                          <th className="pb-3">Status</th>
                          <th className="pb-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant">
                        {villages.map((v) => {
                          const meta = SUBSCRIPTION_META[v.subscription_status];
                          return (
                            <tr key={v.id} className="hover:bg-mint/50">
                              <td className="py-3.5 font-semibold text-on-surface">{v.name}</td>
                              <td className="py-3.5 text-on-surface-muted">{v.district || '-'}</td>
                              <td className="py-3.5 text-right font-mono font-semibold tabular-nums">
                                {formatNumberId(v.customer_count || 0)}
                              </td>
                              <td className="py-3.5">
                                <span
                                  className={`inline-flex rounded-xl px-2.5 py-1 text-xs font-bold ${meta.cls}`}
                                >
                                  {meta.label}
                                </span>
                              </td>
                              <td className="py-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => openEditVillage(v)}
                                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3 py-1.5 text-xs font-semibold text-primary hover:bg-surface-muted"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  Kelola
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            }
          />

          <Route
            path="desa"
            element={
              <div className="rounded-3xl border border-outline-variant bg-surface p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-on-surface">
                      Daftar Desa Mitra &amp; Langganan
                    </h2>
                    <p className="mt-1 text-sm text-on-surface-muted">
                      Tambah desa baru, ubah status langganan, atau perbarui informasi wilayah.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateVillage}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary/90"
                  >
                    <Plus className="h-4 w-4" />
                    Tambah Desa
                  </button>
                </div>

                <div className="mt-6 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-outline-variant text-xs font-semibold uppercase text-on-surface-muted">
                        <th className="pb-3">Desa</th>
                        <th className="pb-3">Wilayah</th>
                        <th className="pb-3 text-right">Warga</th>
                        <th className="pb-3">Langganan</th>
                        <th className="pb-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {villages.map((v) => {
                        const meta = SUBSCRIPTION_META[v.subscription_status];
                        return (
                          <tr key={v.id} className="hover:bg-mint/50">
                            <td className="py-3.5 font-semibold text-on-surface">{v.name}</td>
                            <td className="py-3.5 text-on-surface-muted">{v.district || '-'}</td>
                            <td className="py-3.5 text-right font-mono tabular-nums">
                              {formatNumberId(v.customer_count || 0)}
                            </td>
                            <td className="py-3.5">
                              <span
                                className={`inline-flex rounded-xl px-2.5 py-1 text-xs font-bold ${meta.cls}`}
                              >
                                {meta.label}
                              </span>
                            </td>
                            <td className="py-3.5 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditVillage(v)}
                                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-outline-variant px-3 text-xs font-semibold text-primary hover:bg-surface-muted"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVillage(v)}
                                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-status-danger-bg px-3 text-xs font-semibold text-status-danger-text hover:opacity-85"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Hapus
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
            }
          />

          <Route
            path="langganan"
            element={
              <SuperAdminBilling
                villages={villages}
                admins={admins}
                invoices={villageInvoices}
                migrationNeeded={billingMigrationNeeded}
                onRefresh={loadAll}
              />
            }
          />

          <Route
            path="admin-desa"
            element={
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="rounded-3xl border border-outline-variant bg-surface p-6 lg:col-span-5">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    Buat Akun Admin Desa
                  </h2>
                  <p className="mt-1 text-sm text-on-surface-muted">
                    Akun dibuat via endpoint server <code className="font-mono text-xs">/api/manage-user</code> tanpa memutus sesi Super Admin.
                  </p>

                  <form onSubmit={handleCreateAdmin} className="mt-5 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-on-surface">
                        Desa Mitra Tujuan *
                      </label>
                      <select
                        required
                        value={adminVillageId}
                        onChange={(e) => setAdminVillageId(e.target.value)}
                        className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                      >
                        {villages.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-on-surface">
                        Nama Lengkap Admin Desa *
                      </label>
                      <input
                        type="text"
                        required
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        placeholder="Contoh: Ahmad Fauzi"
                        className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-on-surface">
                        Nomor WhatsApp
                      </label>
                      <input
                        type="tel"
                        value={adminPhone}
                        onChange={(e) => setAdminPhone(e.target.value)}
                        placeholder="0813-xxxx-xxxx"
                        className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 font-mono text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-on-surface">
                        Email Login *
                      </label>
                      <input
                        type="email"
                        required
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="admin@namadesa.desa.id"
                        className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-on-surface">
                        Kata Sandi Awal (min. 8 karakter) *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={creatingAdmin}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-on-primary transition hover:bg-primary/90 disabled:opacity-60"
                    >
                      <UserPlus className="h-4 w-4" />
                      {creatingAdmin ? 'Membuat Akun...' : 'Buat Akun Admin Desa'}
                    </button>
                  </form>
                </div>

                <div className="rounded-3xl border border-outline-variant bg-surface p-6 lg:col-span-7">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    Daftar Admin Desa Terdaftar ({admins.length})
                  </h2>
                  <p className="mt-1 text-sm text-on-surface-muted">
                    Setiap akun Admin Desa hanya dapat mengakses data milik desa yang ditugaskan.
                  </p>

                  <div className="mt-5 space-y-3">
                    {admins.length === 0 ? (
                      <p className="rounded-2xl bg-mint p-5 text-sm text-on-surface-muted">
                        Belum ada akun Admin Desa yang dibuat.
                      </p>
                    ) : (
                      admins.map((adm) => (
                        <div
                          key={adm.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-outline-variant p-4"
                        >
                          <div>
                            <p className="font-display text-sm font-bold text-on-surface">
                              {adm.full_name}
                            </p>
                            <p className="text-xs text-on-surface-muted">
                              {adm.village_name || 'Desa Mitra'} · {adm.phone || 'Tanpa nomor HP'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-xl bg-status-success-bg px-3 py-1 text-xs font-bold text-status-success-text">
                              Admin Desa
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setResetTarget({
                                  userId: adm.id,
                                  fullName: adm.full_name,
                                  role: 'admin_desa',
                                  villageName: adm.village_name || 'Desa Mitra',
                                  phone: adm.phone,
                                  email: adm.email,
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
            }
          />

          <Route
            path="pengajuan"
            element={
              <div className="rounded-3xl border border-outline-variant bg-surface p-6">
                <h2 className="font-display text-lg font-bold text-on-surface">
                  Pengajuan Kemitraan dari Halaman Publik
                </h2>
                <p className="mt-1 text-sm text-on-surface-muted">
                  Tinjau desa yang mendaftar melalui <code className="font-mono text-xs">/daftar-mitra</code>, hubungi via WhatsApp, lalu setujui untuk mengaktifkan desa mitra.
                </p>

                <div className="mt-6 space-y-3.5">
                  {inquiries.length === 0 ? (
                    <p className="rounded-2xl bg-mint p-6 text-center text-sm text-on-surface-muted">
                      Belum ada pengajuan kemitraan yang masuk.
                    </p>
                  ) : (
                    inquiries.map((inq) => {
                      const statusCls =
                        inq.status === 'approved'
                          ? 'bg-status-success-bg text-status-success-text'
                          : inq.status === 'contacted'
                          ? 'bg-status-warning-bg text-status-warning-text'
                          : 'bg-status-danger-bg text-status-danger-text';
                      const statusText =
                        inq.status === 'approved'
                          ? 'Disetujui'
                          : inq.status === 'contacted'
                          ? 'Sudah Dihubungi'
                          : 'Baru';

                      return (
                        <div
                          key={inq.id}
                          className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant p-5 lg:flex-row lg:items-center"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <h3 className="font-display text-base font-bold text-on-surface">
                                {inq.village_name}
                              </h3>
                              <span className={`rounded-xl px-2.5 py-0.5 text-xs font-bold ${statusCls}`}>
                                {statusText}
                              </span>
                            </div>
                            <p className="text-xs text-on-surface-muted">
                              {inq.district} · Kontak: <strong>{inq.contact_name}</strong> ·{' '}
                              <span className="font-mono tabular-nums">{inq.phone}</span> ·{' '}
                              {formatDateId(inq.created_at)}
                            </p>
                            {inq.notes && (
                              <p className="text-xs italic text-on-surface-muted">“{inq.notes}”</p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            <a
                              href={`https://wa.me/${normalizeWaPhone(inq.phone)}?text=${encodeURIComponent(
                                `Halo ${inq.contact_name}, kami dari tim Desalink menindaklanjuti pengajuan kemitraan untuk ${inq.village_name}.`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => {
                                if (inq.status === 'new') {
                                  updateInquiryStatus(inq.id, 'contacted').then(loadAll);
                                }
                              }}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-outline-variant bg-mint px-4 text-xs font-semibold text-primary hover:border-emerald"
                            >
                              <MessageCircle className="h-4 w-4 text-emerald" />
                              Hubungi WA
                            </a>

                            {inq.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => handleApproveInquiry(inq)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-on-primary hover:bg-primary/90"
                              >
                                <CheckCircle2 className="h-4 w-4 text-lime" />
                                Setujui &amp; Aktifkan Desa
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            }
          />
        </Routes>
      )}

      {/* Modal Tambah / Edit Desa Mitra */}
      {villageModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-deep/60 p-4 backdrop-blur-xs"
          onClick={() => setVillageModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-outline-variant bg-surface p-6 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-on-surface">
                {editingVillage ? 'Ubah Desa Mitra' : 'Tambah Desa Mitra Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setVillageModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-outline-variant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVillage} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface">
                  Nama Desa / Kelurahan *
                </label>
                <input
                  type="text"
                  required
                  value={vName}
                  onChange={(e) => setVName(e.target.value)}
                  placeholder="Desa Kalisapu"
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface">
                  Kecamatan &amp; Kabupaten/Kota
                </label>
                <input
                  type="text"
                  value={vDistrict}
                  onChange={(e) => setVDistrict(e.target.value)}
                  placeholder="Kec. Slawi, Kab. Tegal"
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface">
                  Status Langganan
                </label>
                <select
                  value={vStatus}
                  onChange={(e) => setVStatus(e.target.value as SubscriptionStatus)}
                  className="mt-1 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm"
                >
                  <option value="active">Aktif</option>
                  <option value="pending_activation">Menunggu Aktivasi</option>
                  <option value="due_soon">Segera Jatuh Tempo</option>
                  <option value="overdue">Menunggak</option>
                  <option value="suspended">Suspended</option>
                  <option value="trial">Trial (Uji Coba)</option>
                  <option value="inactive">Nonaktif</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingVillage}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary/90 disabled:opacity-60"
                >
                  {savingVillage ? 'Menyimpan...' : 'Simpan Desa'}
                </button>
                <button
                  type="button"
                  onClick={() => setVillageModalOpen(false)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-outline-variant px-5 text-sm font-semibold"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ResetPasswordModal target={resetTarget} onClose={() => setResetTarget(null)} />
    </DesktopSidebarLayout>
  );
}
