import React, { useState, useEffect } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Dices,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MessageCircle,
  X,
} from 'lucide-react';
import { resetManagedUserPassword } from '../services/dataService';
import { normalizeWaPhone } from '../lib/format';
import { useToast } from '../context/ToastContext';
import type { UserRole } from '../types/database';

export interface ResetPasswordTarget {
  userId: string;
  fullName: string;
  role: UserRole;
  villageName?: string;
  phone?: string | null;
  email?: string;
}

interface ResetPasswordModalProps {
  target: ResetPasswordTarget | null;
  onClose: () => void;
}

const ROLE_LOGIN_URL: Record<UserRole, string> = {
  super_admin: '/super-admin/login',
  admin_desa: '/admin/login',
  petugas: '/petugas/login',
  warga: '/login',
};

const ROLE_LABEL: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  admin_desa: 'Admin Desa',
  petugas: 'Petugas Lapangan',
  warga: 'Warga',
};

function generateRandomPassword(length = 8): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;

  const chars = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
  ];

  while (chars.length < length) {
    chars.push(all[Math.floor(Math.random() * all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function ResetPasswordModal({ target, onClose }: ResetPasswordModalProps) {
  const { showToast } = useToast();

  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savedPassword, setSavedPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (target) {
      setNewPassword('');
      setShowPassword(false);
      setSavedPassword(null);
      setCopied(false);
    }
  }, [target]);

  if (!target) return null;

  const handleGenerate = () => {
    const generated = generateRandomPassword(8);
    setNewPassword(generated);
    setShowPassword(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('Kata sandi terlalu pendek', 'Minimal 6 karakter.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const res = await resetManagedUserPassword(target.userId, newPassword);
      setSavedPassword(newPassword);
      showToast('Berhasil reset sandi', res.message);
    } catch (err) {
      showToast(
        'Gagal mereset sandi',
        err instanceof Error ? err.message : 'Periksa izin akses atau coba lagi.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!savedPassword) return;
    try {
      await navigator.clipboard.writeText(savedPassword);
      setCopied(true);
      showToast('Sandi disalin', 'Kata sandi baru telah disalin ke clipboard.', 'info');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast('Gagal menyalin', 'Silakan salin kata sandi secara manual.', 'warning');
    }
  };

  const buildWhatsAppUrl = () => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://desalink.vercel.app';
    const loginPath = ROLE_LOGIN_URL[target.role] || '/login';
    const message =
      `Halo Bapak/Ibu ${target.fullName},\n\n` +
      `Kata sandi akun DesaLink (${ROLE_LABEL[target.role]}${
        target.villageName ? ` — ${target.villageName}` : ''
      }) Anda telah direset oleh pengelola.\n\n` +
      `• Kata Sandi Sementara: ${savedPassword}\n` +
      `• Halaman Login: ${origin}${loginPath}\n\n` +
      `Demi keamanan akun, mohon segera mengganti kata sandi Anda melalui menu Profil setelah berhasil masuk. Terima kasih.`;

    if (target.phone && target.phone.replace(/\D/g, '').length >= 8) {
      return `https://wa.me/${normalizeWaPhone(target.phone)}?text=${encodeURIComponent(message)}`;
    }
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-surface-deep/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-password-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-outline-variant bg-surface shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-outline-variant bg-primary px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-lime">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <h3 id="reset-password-modal-title" className="font-display text-base font-extrabold">
                Reset Kata Sandi
              </h3>
              <p className="text-[11px] text-white/80">Peran: {ROLE_LABEL[target.role]}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 text-white hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {/* Info Akun Target */}
          <div className="rounded-2xl border border-outline-variant bg-mint p-4 text-xs">
            <p className="font-display text-sm font-bold text-on-surface">{target.fullName}</p>
            <p className="mt-1 text-on-surface-muted">
              {target.villageName || 'Desa Mitra'}
              {target.phone ? ` · ${target.phone}` : ''}
              {target.email ? ` · ${target.email}` : ''}
            </p>
          </div>

          {savedPassword ? (
            /* SUCCESS STATE */
            <div className="mt-5 space-y-4">
              <div className="flex items-start gap-3 rounded-2xl border border-emerald/30 bg-status-success-bg/70 p-4">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div>
                  <p className="font-display text-sm font-bold text-primary">
                    Password Berhasil Direset!
                  </p>
                  <p className="mt-0.5 text-xs text-primary/80">
                    Bagikan sandi sementara ini kepada pengguna dan ingatkan untuk segera menggantinya
                    di menu Profil.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-outline-variant bg-mint/70 p-4 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
                  Kata Sandi Baru
                </p>
                <p className="mt-1.5 select-all font-mono text-2xl font-extrabold tracking-widest text-primary">
                  {savedPassword}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-outline-variant bg-surface px-4 text-xs font-bold text-primary transition hover:bg-mint"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald" />
                      Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Salin Sandi
                    </>
                  )}
                </button>
                <a
                  href={buildWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-emerald px-4 text-xs font-extrabold text-on-emerald transition hover:bg-emerald/90"
                >
                  <MessageCircle className="h-4 w-4" />
                  Kirim via WhatsApp
                </a>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-2xl bg-primary text-xs font-bold text-on-primary hover:bg-primary/90"
              >
                Selesai
              </button>
            </div>
          ) : (
            /* FORM INPUT SANDI BARU */
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="resetNewPassword"
                    className="block text-xs font-bold text-on-surface"
                  >
                    Sandi Baru (minimal 6 karakter) *
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerate}
                    className="inline-flex items-center gap-1 rounded-lg bg-mint px-2.5 py-1 text-[11px] font-bold text-primary transition hover:bg-emerald/20"
                  >
                    <Dices className="h-3.5 w-3.5 text-emerald" />
                    Generate Acak
                  </button>
                </div>

                <div className="relative mt-1.5">
                  <input
                    id="resetNewPassword"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Ketik atau klik Generate Acak"
                    className="min-h-[48px] w-full rounded-2xl border border-outline-variant bg-mint/40 pl-4 pr-11 font-mono text-sm text-on-surface focus:border-primary focus:bg-surface"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                    className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-on-surface-muted hover:bg-surface-muted"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-bold text-on-primary transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-lime" />
                      Mereset...
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4 text-lime" />
                      Simpan Sandi Baru
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-outline-variant px-5 text-sm font-semibold text-on-surface hover:bg-surface-muted"
                >
                  Batal
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
