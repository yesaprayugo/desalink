import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { requireSupabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';

interface ChangePasswordCardProps {
  className?: string;
}

export function ChangePasswordCard({ className = '' }: ChangePasswordCardProps) {
  const { showToast } = useToast();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      showToast('Kata sandi terlalu pendek', 'Gunakan minimal 6 karakter.', 'warning');
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast(
        'Konfirmasi sandi tidak cocok',
        'Pastikan Sandi Baru dan Konfirmasi Sandi Baru sama persis.',
        'warning'
      );
      return;
    }

    setSaving(true);
    try {
      const client = requireSupabase();
      const { error } = await client.auth.updateUser({ password: newPassword });
      if (error) {
        throw new Error(error.message);
      }

      setNewPassword('');
      setConfirmPassword('');
      showToast(
        'Kata sandi berhasil diperbarui',
        'Gunakan kata sandi baru Anda saat masuk berikutnya.'
      );
    } catch (err) {
      showToast(
        'Gagal mengganti kata sandi',
        err instanceof Error ? err.message : 'Coba beberapa saat lagi.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`rounded-3xl border border-outline-variant bg-surface p-6 shadow-sm ${className}`}
    >
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-muted text-primary">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-display text-base font-extrabold text-on-surface">
            Keamanan / Ganti Sandi
          </h2>
          <p className="text-xs text-on-surface-muted">
            Perbarui kata sandi akun Anda secara berkala untuk menjaga keamanan data.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="selfNewPassword" className="block text-xs font-bold text-on-surface">
            Sandi Baru (min. 6 karakter) *
          </label>
          <div className="relative mt-1.5">
            <input
              id="selfNewPassword"
              type={showNew ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Masukkan sandi baru"
              className="min-h-[48px] w-full rounded-2xl border border-outline-variant bg-mint pl-4 pr-11 text-sm text-on-surface focus:border-primary focus:bg-surface"
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-label={showNew ? 'Sembunyikan sandi baru' : 'Tampilkan sandi baru'}
              className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-on-surface-muted hover:bg-outline-variant"
            >
              {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="selfConfirmPassword" className="block text-xs font-bold text-on-surface">
            Konfirmasi Sandi Baru *
          </label>
          <div className="relative mt-1.5">
            <input
              id="selfConfirmPassword"
              type={showConfirm ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi sandi baru"
              className="min-h-[48px] w-full rounded-2xl border border-outline-variant bg-mint pl-4 pr-11 text-sm text-on-surface focus:border-primary focus:bg-surface"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={showConfirm ? 'Sembunyikan konfirmasi sandi' : 'Tampilkan konfirmasi sandi'}
              className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-on-surface-muted hover:bg-outline-variant"
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-sm font-bold text-white transition hover:bg-primary/90 disabled:opacity-60 sm:w-auto"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-lime" />
                Menyimpan Sandi...
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4 text-lime" />
                Simpan Sandi Baru
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
