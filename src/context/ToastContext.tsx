import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

type ToastTone = 'success' | 'warning' | 'error' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (title: string, description?: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, description?: string, tone: ToastTone = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, description, tone }]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="no-print fixed bottom-20 right-4 z-[90] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 sm:bottom-5 sm:right-5"
      >
        {toasts.map((item) => {
          const icon =
            item.tone === 'error' ? (
              <AlertTriangle className="h-5 w-5 shrink-0 text-status-danger-text" />
            ) : item.tone === 'warning' ? (
              <AlertTriangle className="h-5 w-5 shrink-0 text-status-warning-text" />
            ) : item.tone === 'info' ? (
              <Info className="h-5 w-5 shrink-0 text-primary" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald" />
            );

          return (
            <div
              key={item.id}
              className="flex items-start gap-3 rounded-2xl border border-outline-variant bg-surface p-4 text-on-surface shadow-elevated"
            >
              <div className="mt-0.5">{icon}</div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold text-on-surface">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-on-surface-muted">
                    {item.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Tutup notifikasi"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-on-surface-muted hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast harus digunakan di dalam ToastProvider');
  return ctx;
}
