import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CreditCard,
  FileText,
  Landmark,
  Leaf,
  MapPin,
  MessageCircle,
  Receipt,
  ShieldCheck,
  TrendingUp,
  Truck,
  UserPlus,
  Users,
  Home,
  AlertTriangle,
  Building2,
} from 'lucide-react';
import { Navbar } from '../components/landing/Navbar';
import { Footer } from '../components/landing/Footer';
import { fetchActiveVillages } from '../services/dataService';
import type { Village } from '../types/database';
import { formatNumberId } from '../lib/format';

export function LandingPage() {
  const [villages, setVillages] = useState<Village[]>([]);
  const [loadingVillages, setLoadingVillages] = useState(true);

  useEffect(() => {
    let active = true;
    fetchActiveVillages()
      .then((data) => {
        if (active) setVillages(data);
      })
      .catch(() => {
        if (active) setVillages([]);
      })
      .finally(() => {
        if (active) setLoadingVillages(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const benefits = [
    {
      icon: <Leaf className="h-5 w-5" />,
      title: 'Rute Lebih Efisien',
      desc: 'Titik rumah terpetakan jelas agar tidak ada warga yang terlewat.',
    },
    {
      icon: <TrendingUp className="h-5 w-5" />,
      title: 'Kas Desa Transparan',
      desc: '100% iuran warga masuk kas desa dan tercatat per transaksi.',
    },
    {
      icon: <CreditCard className="h-5 w-5" />,
      title: 'Bayar Online & Tunai',
      desc: 'Mendukung QRIS, VA, e-wallet via Midtrans maupun tunai petugas.',
    },
    {
      icon: <ShieldCheck className="h-5 w-5" />,
      title: 'Isolasi Multi-Desa',
      desc: 'Data pelanggan, tarif, dan kas tiap desa terpisah penuh.',
    },
    {
      icon: <Users className="h-5 w-5" />,
      title: 'Desa Bersih Bersama',
      desc: 'Warga, petugas lapangan, dan admin desa terhubung real-time.',
    },
  ];

  const problems = [
    {
      img: '/images/masalah-sampah.jpg',
      caption: 'Sampah Menumpuk di Lingkungan',
      title: 'Rute Angkut Tidak Terpantau',
      desc: 'Petugas hanya mengandalkan ingatan sehingga rumah pelanggan baru sering terlewat dan tidak ada bukti pengangkutan harian.',
    },
    {
      img: '/images/masalah-manual.jpg',
      caption: 'Pendataan Masih di Buku Tulis',
      title: 'Data Pelanggan Rawan Hilang',
      desc: 'Pencatatan nama warga, RT/RW, dan histori iuran di kertas mudah rusak, sulit dicari, dan rawan selisih perhitungan.',
    },
    {
      img: '/images/masalah-bayar.jpg',
      caption: 'Pembayaran Kurang Praktis',
      title: 'Tagihan Sering Terlambat',
      desc: 'Tanpa pengingat jatuh tempo dan opsi bayar non-tunai, warga lupa membayar dan penagihan pintu ke pintu memakan waktu.',
    },
    {
      img: null,
      caption: 'Rekap Keuangan Tidak Rapi',
      title: 'Laporan Kas Sulit Diaudit',
      desc: 'Pengelola desa kesulitan memisahkan setoran tunai petugas, pembayaran transfer, serta daftar warga yang masih menunggak.',
    },
  ];

  const features = [
    {
      icon: <UserPlus className="h-6 w-6" />,
      title: 'Pendataan Warga & Verifikasi',
      desc: 'Warga mendaftar mandiri dari ponsel, lalu Admin Desa memverifikasi dan menetapkan kategori tarif iuran secara rapi per RT/RW.',
    },
    {
      icon: <MapPin className="h-6 w-6" />,
      title: 'Peta Titik Rumah (Leaflet)',
      desc: 'Setiap rumah memiliki pin koordinat OpenStreetMap. Warna pin membedakan status lunas/diangkut, segera jatuh tempo, dan menunggak.',
    },
    {
      icon: <Receipt className="h-6 w-6" />,
      title: 'Tagihan & Invoice Digital',
      desc: 'Terbitkan tagihan bulanan untuk seluruh warga aktif dalam sekali klik lengkap dengan nomor invoice unik siap cetak.',
    },
    {
      icon: <CreditCard className="h-6 w-6" />,
      title: 'Pembayaran Midtrans & Tunai',
      desc: 'Warga dapat melunasi via QRIS, Virtual Account, atau e-wallet secara otomatis, atau membayar tunai yang dicatat langsung oleh petugas.',
    },
    {
      icon: <MessageCircle className="h-6 w-6" />,
      title: 'Pengingat via WhatsApp',
      desc: 'Tagihan H-3 jatuh tempo atau menunggak terdeteksi otomatis. Admin Desa cukup satu ketuk untuk mengirim pengingat resmi ke WhatsApp warga.',
    },
    {
      icon: <Truck className="h-6 w-6" />,
      title: 'Pencatatan Angkut & Rekap Setoran',
      desc: 'Petugas menandai rumah diangkut atau terlewat di lapangan, dan total setoran tunai harian ke bendahara desa terhitung otomatis.',
    },
  ];

  const steps = [
    {
      num: '01',
      title: 'Ajukan Kemitraan Desa',
      desc: 'Perangkat desa atau pengurus BUMDes mengisi formulir kemitraan, lalu tim Desalink menghubungi via WhatsApp untuk aktivasi.',
    },
    {
      num: '02',
      title: 'Atur Tarif & Jadwal RT/RW',
      desc: 'Admin Desa masuk ke portal pengelola untuk mengatur kategori tarif iuran, akun petugas lapangan, dan jadwal angkut mingguan.',
    },
    {
      num: '03',
      title: 'Warga Daftar & Pin Rumah',
      desc: 'Warga mendaftar mandiri di /register sambil menandai titik rumah pada peta Leaflet, kemudian diverifikasi oleh Admin Desa.',
    },
    {
      num: '04',
      title: 'Tagihan Jalan, Sampah Terangkut',
      desc: 'Tagihan bulanan terbit otomatis, warga membayar online atau tunai, petugas bekerja mengikuti peta, dan laporan kas selalu siap cetak.',
    },
  ];

  const audiences = [
    {
      icon: <Building2 className="h-6 w-6" />,
      role: 'Pemerintah Desa & BUMDes',
      desc: 'Kelola verifikasi warga, koreksi koordinat rumah, penerbitan tagihan massal, pengingat WA, serta laporan kas bulanan siap ekspor CSV.',
      ctaLabel: 'Ajukan Kemitraan Desa',
      to: '/daftar-mitra',
      secondaryLabel: 'Login Admin Desa',
      secondaryTo: '/admin/login',
    },
    {
      icon: <Truck className="h-6 w-6" />,
      role: 'Petugas Pengangkutan',
      desc: 'Antarmuka mobile bertombol besar dengan peta rumah berwarna, penandaan status angkut harian, pencatatan bayar tunai, dan rekap setoran.',
      ctaLabel: 'Login Petugas',
      to: '/petugas/login',
      secondaryLabel: null,
      secondaryTo: null,
    },
    {
      icon: <Home className="h-6 w-6" />,
      role: 'Warga Desa',
      desc: 'Pantau status tagihan dan pengingat jatuh tempo, bayar iuran via Midtrans Snap dari rumah, cetak invoice digital, dan cek riwayat angkut.',
      ctaLabel: 'Daftar Sebagai Warga',
      to: '/register',
      secondaryLabel: 'Sudah punya akun? Login',
      secondaryTo: '/login',
    },
  ];

  return (
    <div className="min-h-screen bg-mint text-on-surface">
      <Navbar />

      <main id="beranda">
        {/* HERO SECTION */}
        <section className="relative isolate -mt-16 overflow-hidden pb-28 pt-28 sm:pb-32 sm:pt-36">
          <div className="absolute inset-0 -z-20">
            <img
              src="/images/hero-petugas.jpg"
              alt="Petugas pengangkutan sampah desa memasukkan kantong sampah ke armada motor roda tiga di jalan desa"
              className="h-full w-full object-cover object-[72%_55%]"
              referrerPolicy="no-referrer"
            />
          </div>
          <div
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              background:
                'linear-gradient(95deg, rgba(240,253,244,0.97) 0%, rgba(240,253,244,0.93) 42%, rgba(240,253,244,0.68) 64%, rgba(240,253,244,0.18) 88%, rgba(240,253,244,0.05) 100%)',
            }}
          />

          <div className="mx-auto max-w-6xl px-5">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-primary">
                Platform Pengelolaan Sampah Multi-Desa · Tegal, Jawa Tengah
              </p>
              <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-on-surface sm:text-5xl lg:text-6xl">
                Satu Platform, Banyak Desa,{' '}
                <span className="text-primary underline decoration-lime decoration-4 underline-offset-4">
                  Lingkungan Terjaga.
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-on-surface-muted sm:text-lg">
                Solusi digital terpadu untuk pendataan warga, pemetaan titik rumah, tagihan &amp;
                invoice bulanan, pembayaran online maupun tunai, hingga pencatatan pengangkutan
                harian dalam satu aplikasi.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  to="/daftar-mitra"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-on-primary shadow-soft transition hover:bg-primary/90"
                >
                  Ajukan Kemitraan Desa
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-outline-variant bg-surface/90 px-7 py-3.5 text-sm font-semibold text-primary backdrop-blur transition hover:border-emerald hover:bg-surface"
                >
                  Daftar Mandiri Warga
                </Link>
              </div>

              {/* Ringkasan Kuantitatif */}
              <div className="mt-10 grid max-w-xl grid-cols-3 gap-3 sm:gap-4">
                <div className="rounded-2xl border border-outline-variant bg-surface/90 p-4 backdrop-blur">
                  <p className="font-mono text-2xl font-bold text-primary tabular-nums sm:text-3xl">
                    {villages.length > 0 ? villages.length : 3}+
                  </p>
                  <p className="mt-1 text-xs font-medium text-on-surface-muted">
                    Desa mitra aktif terhubung
                  </p>
                </div>
                <div className="rounded-2xl border border-outline-variant bg-surface/90 p-4 backdrop-blur">
                  <p className="font-mono text-2xl font-bold text-primary tabular-nums sm:text-3xl">
                    100%
                  </p>
                  <p className="mt-1 text-xs font-medium text-on-surface-muted">
                    Iuran masuk ke kas desa
                  </p>
                </div>
                <div className="rounded-2xl border border-outline-variant bg-surface/90 p-4 backdrop-blur">
                  <p className="font-mono text-2xl font-bold text-primary tabular-nums sm:text-3xl">
                    4 Peran
                  </p>
                  <p className="mt-1 text-xs font-medium text-on-surface-muted">
                    Tampilan terpisah &amp; aman
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5 BENEFIT BAR */}
        <section className="relative z-10 -mt-14 px-5">
          <div className="mx-auto max-w-6xl rounded-3xl border border-outline-variant bg-surface p-6 shadow-elevated sm:p-8">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5 lg:gap-0 lg:divide-x lg:divide-outline-variant">
              {benefits.map((item) => (
                <div key={item.title} className="flex items-start gap-3.5 lg:px-5 first:lg:pl-0 last:lg:pr-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mint text-primary">
                    {item.icon}
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-bold text-on-surface">{item.title}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-on-surface-muted">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4 MASALAH */}
        <section id="masalah" className="mx-auto max-w-6xl px-5 py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              Tantangan di Lapangan
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-on-surface sm:text-4xl">
              Mengapa Pengelolaan Sampah Desa Perlu Beralih ke Digital?
            </h2>
            <p className="mt-3 text-base text-on-surface-muted">
              Empat kendala utama yang kerap menghambat operasional layanan pengangkutan sampah dan
              pengelolaan kas di tingkat desa maupun kelurahan.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {problems.map((prob) => (
              <article
                key={prob.title}
                className="flex flex-col overflow-hidden rounded-3xl border border-outline-variant bg-surface transition hover:border-emerald hover:shadow-soft"
              >
                {prob.img ? (
                  <div className="relative h-44 overflow-hidden bg-surface-muted">
                    <img
                      src={prob.img}
                      alt={prob.caption}
                      className="h-full w-full object-cover transition duration-500 hover:scale-105"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-surface-deep/75 via-transparent to-transparent" />
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-xl bg-surface/95 px-2.5 py-1 text-xs font-bold text-primary">
                      <AlertTriangle className="h-3.5 w-3.5 text-status-warning-text" />
                      {prob.caption}
                    </span>
                  </div>
                ) : (
                  <div className="flex h-44 flex-col justify-between bg-surface-deep p-5 text-on-surface-deep">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-lime">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-mono text-xs text-lime">SELISIH KAS BULANAN</p>
                      <p className="mt-1 font-display text-base font-bold text-on-primary">
                        {prob.caption}
                      </p>
                    </div>
                  </div>
                )}
                <div className="flex-1 p-5">
                  <h3 className="font-display text-lg font-bold text-on-surface">{prob.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-on-surface-muted">{prob.desc}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 6 FITUR UTAMA */}
        <section id="fitur" className="border-y border-outline-variant bg-surface py-20">
          <div className="mx-auto max-w-6xl px-5">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-primary">
                Fitur Utama Desalink
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-on-surface sm:text-4xl">
                Dirancang Praktis untuk Perangkat Desa, Petugas, dan Warga
              </h2>
              <p className="mt-3 text-base text-on-surface-muted">
                Antarmuka ringkas, tombol besar siap sentuh di lapangan, dan pencatatan keuangan yang
                terstruktur otomatis.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {features.map((feat) => (
                <article
                  key={feat.title}
                  className="rounded-3xl border border-outline-variant bg-mint/60 p-6 transition hover:border-emerald hover:bg-surface hover:shadow-soft"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-lime">
                    {feat.icon}
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-on-surface">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-on-surface-muted">{feat.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 4 LANGKAH CARA KERJA */}
        <section id="cara-kerja" className="mx-auto max-w-6xl px-5 py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Cara Kerja</p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-on-surface sm:text-4xl">
              Aktifkan Layanan Sampah Desa dalam 4 Langkah
            </h2>
            <p className="mt-3 text-base text-on-surface-muted">
              Proses onboarding yang jelas tanpa kerumitan teknis bagi pengurus desa.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => (
              <div
                key={step.num}
                className="rounded-3xl border border-outline-variant bg-surface p-6 transition hover:border-emerald hover:shadow-soft"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary font-mono text-sm font-bold text-lime tabular-nums">
                  {step.num}
                </span>
                <h3 className="mt-5 font-display text-lg font-bold text-on-surface">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-on-surface-muted">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3 KARTU UNTUK SIAPA */}
        <section id="untuk-siapa" className="mx-auto max-w-6xl px-5 pb-20">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Untuk Siapa</p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-on-surface sm:text-4xl">
              Pintu Masuk Terpisah untuk Setiap Peran
            </h2>
            <p className="mt-3 text-base text-on-surface-muted">
              Setiap pengguna mendapatkan ruang kerja sesuai tugasnya agar data desa tetap aman dan
              mudah dipahami.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {audiences.map((item) => (
              <div
                key={item.role}
                className="flex flex-col justify-between rounded-3xl border border-outline-variant bg-surface p-7 shadow-soft"
              >
                <div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-primary">
                    {item.icon}
                  </div>
                  <h3 className="mt-5 font-display text-xl font-bold text-on-surface">
                    {item.role}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-on-surface-muted">
                    {item.desc}
                  </p>
                </div>

                <div className="mt-6 flex flex-col gap-2.5 pt-4">
                  <Link
                    to={item.to}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition hover:bg-primary/90"
                  >
                    {item.ctaLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  {item.secondaryLabel && item.secondaryTo && (
                    <Link
                      to={item.secondaryTo}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-2xl border border-outline-variant px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-surface-muted"
                    >
                      {item.secondaryLabel}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* DAFTAR DESA MITRA AKTIF */}
        <section
          id="desa-mitra"
          className="border-y border-outline-variant bg-surface py-20"
        >
          <div className="mx-auto max-w-6xl px-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-widest text-primary">
                  Desa Mitra Aktif
                </p>
                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-on-surface sm:text-4xl">
                  Desa &amp; Kelurahan yang Telah Terhubung
                </h2>
                <p className="mt-3 text-base text-on-surface-muted">
                  Daftar desa aktif dimuat langsung dari basis data Desalink. Warga dari desa di
                  bawah dapat langsung mendaftar layanan secara mandiri.
                </p>
              </div>
              <Link
                to="/daftar-mitra"
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl border border-outline-variant bg-mint px-5 py-3 text-sm font-semibold text-primary transition hover:border-emerald"
              >
                Daftarkan Desa Anda
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {loadingVillages ? (
              <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-24 animate-pulse rounded-2xl border border-outline-variant bg-surface-muted"
                  />
                ))}
              </div>
            ) : villages.length === 0 ? (
              <div className="mt-10 rounded-3xl border border-outline-variant bg-mint p-8 text-center">
                <p className="font-display text-base font-bold text-on-surface">
                  Belum ada desa mitra aktif yang ditampilkan.
                </p>
                <p className="mt-1 text-sm text-on-surface-muted">
                  Ajukan kemitraan desa pertama di wilayah Anda sekarang.
                </p>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {villages.map((village) => (
                  <div
                    key={village.id}
                    className="flex items-center gap-4 rounded-2xl border border-outline-variant bg-mint/50 p-5 transition hover:border-emerald hover:bg-surface"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <Landmark className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-base font-bold text-on-surface">
                        {village.name}
                      </h3>
                      <p className="truncate text-xs text-on-surface-muted">
                        {village.district || 'Tegal, Jawa Tengah'}
                        {typeof village.customer_count === 'number' && village.customer_count > 0
                          ? ` · ${formatNumberId(village.customer_count)} warga`
                          : ''}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-xl bg-status-success-bg px-2.5 py-1 text-xs font-bold text-status-success-text">
                      Aktif
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* PAKET HARGA */}
        <section id="harga" className="mx-auto max-w-6xl px-5 py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              Biaya Transparan
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-on-surface sm:text-4xl">
              Model Kemitraan Terjangkau untuk Pemerintah Desa
            </h2>
            <p className="mt-3 text-base text-on-surface-muted">
              Tidak ada potongan dari iuran sampah warga. 100% iuran bulanan warga masuk langsung ke
              kas resmi desa.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Biaya Pendaftaran */}
            <div className="flex flex-col justify-between rounded-3xl border border-outline-variant bg-surface p-8 shadow-soft">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-muted">
                  Aktivasi Awal · Sekali Bayar
                </p>
                <h3 className="mt-2 font-display text-2xl font-bold text-on-surface">
                  Pendaftaran &amp; Setup Desa
                </h3>
                <p className="mt-4 font-mono text-4xl font-extrabold tracking-tight text-primary tabular-nums">
                  Rp 500.000
                </p>
                <p className="mt-1 text-sm text-on-surface-muted">
                  Dibayarkan satu kali saat desa resmi bergabung
                </p>

                <ul className="mt-6 space-y-3 text-sm text-on-surface">
                  {[
                    'Pembuatan ruang data desa terisolasi penuh (multi-tenant)',
                    'Pembuatan akun Admin Desa & pelatihan singkat perangkat',
                    'Pengaturan kategori tarif iuran & jadwal pengangkutan RT/RW',
                    'Pendampingan onboarding warga & pemetaan titik rumah awal',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/daftar-mitra"
                className="mt-8 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-outline-variant bg-mint px-6 py-3 text-sm font-semibold text-primary transition hover:border-emerald hover:bg-surface-muted"
              >
                Ajukan Aktivasi Desa
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {/* Langganan Bulanan */}
            <div className="flex flex-col justify-between rounded-3xl bg-primary p-8 text-on-primary shadow-elevated">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-lime">
                  Langganan Operasional · Per Desa
                </p>
                <h3 className="mt-2 font-display text-2xl font-bold text-on-primary">
                  Langganan Platform Desalink
                </h3>
                <div className="mt-4 flex items-baseline gap-2">
                  <p className="font-mono text-4xl font-extrabold tracking-tight text-on-primary tabular-nums">
                    Rp 250.000
                  </p>
                  <span className="text-sm text-on-primary/75">/ desa / bulan</span>
                </div>
                <p className="mt-1 text-sm text-on-primary/80">
                  Jumlah warga, petugas, dan tagihan tidak dibatasi per desa
                </p>

                <ul className="mt-6 space-y-3 text-sm text-on-primary/95">
                  {[
                    'Seluruh fitur Admin Desa, Petugas Lapangan, dan Aplikasi Warga',
                    'Peta titik rumah interaktif OpenStreetMap (tanpa biaya peta tambahan)',
                    'Tagihan otomatis, invoice digital siap cetak & pengingat WhatsApp',
                    'Integrasi pembayaran online Midtrans Snap + pencatatan tunai',
                    'Laporan kas bulanan & ekspor CSV untuk transparansi musyawarah desa',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-lime" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/daftar-mitra"
                className="mt-8 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-lime px-6 py-3 text-sm font-bold text-on-lime transition hover:bg-lime/90"
              >
                Mulai Kemitraan Sekarang
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* CTA BANNER */}
        <section className="mx-auto max-w-6xl px-5">
          <div className="grid grid-cols-1 items-center gap-8 rounded-3xl bg-surface-deep p-8 text-on-surface-deep shadow-elevated sm:p-12 lg:grid-cols-[1.35fr_0.65fr]">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-on-primary sm:text-3xl">
                Siap Mewujudkan Tata Kelola Sampah Desa yang Bersih dan Transparan?
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-on-surface-deep/80 sm:text-base">
                Hubungi tim Desalink di Tegal untuk demo langsung bersama perangkat desa atau
                daftarkan diri Anda jika desa Anda sudah terdaftar sebagai mitra aktif.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <Link
                to="/daftar-mitra"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-lime px-6 py-3.5 text-sm font-bold text-on-lime transition hover:bg-lime/90"
              >
                Ajukan Kemitraan Desa
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-white/25 px-6 py-3.5 text-sm font-semibold text-on-primary transition hover:bg-white/10"
              >
                Daftar Mandiri Warga
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
