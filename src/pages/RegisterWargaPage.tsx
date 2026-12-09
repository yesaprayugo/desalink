import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Crosshair, MapPin, UserPlus } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { LeafletMap } from '../components/LeafletMap';
import { fetchActiveVillages, registerWargaAccount } from '../services/dataService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Village } from '../types/database';

export function RegisterWargaPage() {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [villages, setVillages] = useState<Village[]>([]);
  const [villageId, setVillageId] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [address, setAddress] = useState('');
  const [rtRw, setRtRw] = useState('');
  const [coords, setCoords] = useState<[number, number]>([-6.9815, 109.1395]);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchActiveVillages()
      .then((list) => {
        setVillages(list);
        if (list.length > 0) setVillageId(list[0].id);
      })
      .catch(() => setVillages([]));
  }, []);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      showToast('GPS tidak didukung', 'Silakan klik langsung titik rumah Anda pada peta.', 'warning');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6)),
        ]);
        setLocating(false);
        showToast('Titik lokasi ditemukan', 'Geser pin pada peta jika perlu penyesuaian posisi rumah.');
      },
      () => {
        setLocating(false);
        showToast(
          'Akses lokasi ditolak',
          'Silakan ketuk titik lokasi rumah Anda langsung pada peta OpenStreetMap.',
          'warning'
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!villageId) {
      showToast('Pilih desa terlebih dahulu', 'Silakan pilih desa mitra tempat tinggal Anda.', 'warning');
      return;
    }
    if (password.length < 8) {
      showToast('Kata sandi terlalu pendek', 'Gunakan minimal 8 karakter untuk keamanan akun.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerWargaAccount({
        village_id: villageId,
        full_name: fullName,
        phone,
        email,
        password,
        address,
        rt_rw: rtRw,
        latitude: coords[0],
        longitude: coords[1],
      });

      if (result.needsEmailVerification) {
        showToast(
          'Pendaftaran berhasil',
          'Periksa kotak masuk email Anda untuk konfirmasi akun, lalu tunggu verifikasi Admin Desa.'
        );
        navigate('/login');
      } else {
        await refreshProfile();
        showToast(
          'Pendaftaran warga berhasil',
          'Akun Anda berstatus Menunggu Verifikasi oleh Admin Desa.'
        );
        navigate('/warga');
      }
    } catch (err) {
      showToast(
        'Gagal mendaftar',
        err instanceof Error ? err.message : 'Periksa kembali data pendaftaran Anda.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-mint px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
          <p className="text-sm text-on-surface-muted">
            Sudah terdaftar?{' '}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Login Warga
            </Link>
          </p>
        </div>

        <div className="mt-4 overflow-hidden rounded-3xl border border-outline-variant bg-surface shadow-soft">
          <div className="border-b border-outline-variant bg-primary px-6 py-6 text-on-primary sm:px-8">
            <div className="mb-3">
              <BrandLogo variant="dark" size="sm" />
            </div>
            <p className="text-xs font-bold uppercase tracking-wider text-lime">
              Pendaftaran Mandiri Pelanggan
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-on-primary">
              Daftar Layanan Sampah Warga
            </h1>
            <p className="mt-1.5 text-sm text-on-primary/80">
              Pendaftaran ini khusus untuk warga rumah tangga/UMKM desa mitra. Akun akan aktif
              setelah diverifikasi oleh Admin Desa.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-2">
            {/* Kolom Kiri: Data Diri */}
            <div className="space-y-4">
              <div>
                <label htmlFor="village" className="block text-sm font-semibold text-on-surface">
                  Pilih Desa Mitra Aktif *
                </label>
                <select
                  id="village"
                  required
                  value={villageId}
                  onChange={(e) => setVillageId(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
                >
                  {villages.length === 0 ? (
                    <option value="">Memuat daftar desa...</option>
                  ) : (
                    villages.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} {v.district ? `— ${v.district}` : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="fullName" className="block text-sm font-semibold text-on-surface">
                  Nama Lengkap *
                </label>
                <input
                  id="fullName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama lengkap sesuai KTP"
                  className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="phone" className="block text-sm font-semibold text-on-surface">
                    Nomor HP / WhatsApp *
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0856-xxxx-xxxx"
                    className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 font-mono text-sm text-on-surface focus:border-primary focus:bg-surface"
                  />
                </div>
                <div>
                  <label htmlFor="rtRw" className="block text-sm font-semibold text-on-surface">
                    RT / RW *
                  </label>
                  <input
                    id="rtRw"
                    type="text"
                    required
                    value={rtRw}
                    onChange={(e) => setRtRw(e.target.value)}
                    placeholder="RT 03/RW 02"
                    className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="address" className="block text-sm font-semibold text-on-surface">
                  Alamat Lengkap Rumah *
                </label>
                <input
                  id="address"
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Jl. Melati No. 14 (depan musala / patokan rumah)"
                  className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="email" className="block text-sm font-semibold text-on-surface">
                    Email *
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
                  />
                </div>
                <div>
                  <label htmlFor="password" className="block text-sm font-semibold text-on-surface">
                    Kata Sandi (min. 8 karakter) *
                  </label>
                  <input
                    id="password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface focus:border-primary focus:bg-surface"
                  />
                </div>
              </div>
            </div>

            {/* Kolom Kanan: Peta Titik Koordinat Rumah */}
            <div className="flex flex-col justify-between space-y-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-sm font-semibold text-on-surface">
                    <MapPin className="h-4 w-4 text-primary" />
                    Tentukan Titik Rumah di Peta *
                  </label>
                  <button
                    type="button"
                    onClick={handleUseGps}
                    disabled={locating}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-outline-variant bg-mint px-3 py-1.5 text-xs font-semibold text-primary hover:border-emerald"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    {locating ? 'Mencari GPS...' : 'Gunakan Lokasi Saya'}
                  </button>
                </div>
                <p className="mt-1 text-xs text-on-surface-muted">
                  Ketuk peta atau geser pin untuk menandai lokasi tepat rumah Anda agar mudah
                  ditemukan petugas pengangkutan.
                </p>

                <div className="mt-3">
                  <LeafletMap
                    selectable
                    selectedPosition={coords}
                    onSelectPosition={(lat, lng) => setCoords([lat, lng])}
                    className="h-72 w-full"
                  />
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl border border-outline-variant bg-mint px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-on-surface-muted">Koordinat Terpilih</span>
                  <span className="font-mono font-semibold text-primary tabular-nums">
                    {coords[0].toFixed(6)}, {coords[1].toFixed(6)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3.5 text-sm font-semibold text-on-primary transition hover:bg-primary/90 disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Memproses Pendaftaran...' : 'Daftar Sebagai Warga'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
