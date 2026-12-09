import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, MessageCircle, Send } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { submitPartnerInquiry } from '../services/dataService';
import { buildWhatsAppPartnerUrl } from '../lib/format';
import { useToast } from '../context/ToastContext';

export function DaftarMitraPage() {
  const { showToast } = useToast();
  const [villageName, setVillageName] = useState('');
  const [district, setDistrict] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{
    villageName: string;
    district: string;
    contactName: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!villageName.trim() || !district.trim() || !contactName.trim() || !phone.trim()) {
      showToast('Data belum lengkap', 'Mohon lengkapi seluruh kolom wajib.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      await submitPartnerInquiry({
        village_name: villageName,
        district,
        contact_name: contactName,
        phone,
        notes,
      });
      setSubmitted({
        villageName: villageName.trim(),
        district: district.trim(),
        contactName: contactName.trim(),
      });
      showToast(
        'Pengajuan kemitraan tersimpan',
        'Tim Desalink akan segera menghubungi penanggung jawab desa melalui WhatsApp.'
      );
    } catch (err) {
      showToast(
        'Gagal mengirim pengajuan',
        err instanceof Error ? err.message : 'Silakan coba beberapa saat lagi.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-mint px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </Link>

        <div className="mt-4 overflow-hidden rounded-3xl border border-outline-variant bg-surface shadow-soft">
          <div className="bg-primary px-6 py-7 text-on-primary sm:px-8">
            <div className="space-y-3">
              <BrandLogo variant="dark" size="sm" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-lime">
                  Kemitraan Pemerintah Desa &amp; BUMDes
                </p>
                <h1 className="font-display text-2xl font-extrabold text-on-primary">
                  Ajukan Kemitraan Desa
                </h1>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-on-primary/80">
              Formulir ini mencatat minat kemitraan desa Anda untuk diverifikasi oleh Super Admin
              Desalink. Akun Admin Desa dibuatkan setelah proses aktivasi resmi selesai.
            </p>
          </div>

          <div className="p-6 sm:p-8">
            {submitted ? (
              <div className="space-y-5 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-status-success-bg text-status-success-text">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-on-surface">
                    Pengajuan Kemitraan Berhasil Dikirim
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-on-surface-muted">
                    Terima kasih, <strong>{submitted.contactName}</strong>. Pengajuan untuk{' '}
                    <strong>{submitted.villageName}</strong> ({submitted.district}) telah tercatat di
                    sistem Desalink. Anda dapat mempercepat koordinasi langsung melalui WhatsApp.
                  </p>
                </div>

                <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                  <a
                    href={buildWhatsAppPartnerUrl(
                      submitted.villageName,
                      submitted.district,
                      submitted.contactName
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald px-5 py-3 text-sm font-bold text-on-emerald transition hover:bg-emerald/90"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Hubungi Tim Desalink via WhatsApp
                  </a>
                  <Link
                    to="/"
                    className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-outline-variant px-5 py-3 text-sm font-semibold text-on-surface hover:bg-surface-muted"
                  >
                    Ke Beranda
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="villageName"
                      className="block text-sm font-semibold text-on-surface"
                    >
                      Nama Desa / Kelurahan *
                    </label>
                    <input
                      id="villageName"
                      type="text"
                      required
                      value={villageName}
                      onChange={(e) => setVillageName(e.target.value)}
                      placeholder="Contoh: Desa Kalisapu"
                      className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:bg-surface"
                    />
                  </div>
                  <div>
                    <label htmlFor="district" className="block text-sm font-semibold text-on-surface">
                      Kecamatan &amp; Kabupaten/Kota *
                    </label>
                    <input
                      id="district"
                      type="text"
                      required
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="Contoh: Kec. Slawi, Kab. Tegal"
                      className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:bg-surface"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contactName"
                      className="block text-sm font-semibold text-on-surface"
                    >
                      Nama Penanggung Jawab *
                    </label>
                    <input
                      id="contactName"
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Nama & jabatan (mis. Kepala Desa / Ketua BUMDes)"
                      className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:bg-surface"
                    />
                  </div>
                  <div>
                    <label htmlFor="phone" className="block text-sm font-semibold text-on-surface">
                      Nomor WhatsApp Aktif *
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0812-xxxx-xxxx"
                      className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 font-mono text-sm text-on-surface placeholder:text-outline focus:border-primary focus:bg-surface"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="notes" className="block text-sm font-semibold text-on-surface">
                    Catatan Kebutuhan Desa (Opsional)
                  </label>
                  <textarea
                    id="notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Perkiraan jumlah rumah tangga, armada angkut, atau jadwal demo yang diinginkan..."
                    className="mt-1.5 w-full rounded-2xl border border-outline-variant bg-mint/40 px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:bg-surface"
                  />
                </div>

                <div className="rounded-2xl border border-outline-variant bg-mint p-4 text-xs leading-relaxed text-on-surface-muted">
                  <strong>Biaya Kemitraan:</strong> Rp 500.000 (sekali bayar pendaftaran &amp; setup)
                  + Rp 250.000/bulan langganan platform. 100% iuran sampah warga masuk ke kas desa.
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-semibold text-on-primary transition hover:bg-primary/90 disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                    {submitting ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan Kemitraan'}
                  </button>
                  <a
                    href={buildWhatsAppPartnerUrl(
                      villageName || 'Desa Kami',
                      district || 'Tegal',
                      contactName || 'Perangkat Desa'
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-outline-variant bg-surface px-5 py-3 text-sm font-semibold text-primary hover:bg-surface-muted"
                  >
                    <MessageCircle className="h-4 w-4 text-emerald" />
                    Tanya via WA
                  </a>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
