import { useEffect } from 'react';
import { Loader2, LogOut, X } from 'lucide-react';

interface LogoutConfirmModalProps {
  open: boolean;
  loading?: boolean;
  userName?: string | null;
  demoLabel?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Dialog konfirmasi sebelum mengakhiri sesi autentikasi pengguna.
 */
export function LogoutConfirmModal({
  open,
  loading = false,
  userName,
  demoLabel,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  useEffect(() => {
    if (!open || loading) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-surface-deep/65 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-outline-variant bg-surface p-6 text-on-surface shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-status-danger-bg text-status-danger-text">
              <LogOut className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="logout-confirm-title"
                className="font-display text-lg font-extrabold text-on-surface"
              >
                Konfirmasi Logout
              </h2>
              {userName && (
                <p className="mt-0.5 text-xs text-on-surface-muted">
                  Akun aktif: <span className="font-semibold text-on-surface">{userName}</span>
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            aria-label="Tutup dialog konfirmasi"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-outline-variant text-on-surface-muted transition hover:bg-surface-muted disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-on-surface-muted">
          Apakah Anda yakin ingin keluar dari akun ini?
        </p>

        {demoLabel && (
          <div className="mt-3 rounded-2xl border border-outline-variant bg-mint/60 px-3.5 py-2.5 text-xs text-primary">
            Sesi demo <span className="font-bold">{demoLabel}</span> dan cookie login akan dibersihkan
            saat Anda keluar.
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="inline-flex min-h-[46px] items-center justify-center rounded-2xl border border-outline-variant bg-surface px-5 text-sm font-semibold text-on-surface transition hover:bg-surface-muted disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-status-danger-text px-5 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Mengakhiri Sesi...
              </>
            ) : (
              <>
                <LogOut className="h-4 w-4" />
                Ya, Logout
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
