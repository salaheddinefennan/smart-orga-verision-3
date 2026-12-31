import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export type AdminToastType = 'success' | 'error';

export interface AdminToastItem {
  id: string;
  type: AdminToastType;
  message: string;
  detail?: string;
  durationMs: number;
}

export type ShowAdminToastFn = (
  message: string,
  type?: AdminToastType,
  detail?: string
) => void;

const MAX_VISIBLE_TOASTS = 4;

export function useAdminToasts() {
  const [toasts, setToasts] = useState<AdminToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());
  const counterRef = useRef(0);

  const dismissToast = useCallback((id: string) => {
    const existing = timersRef.current.get(id);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearAllToasts = useCallback(() => {
    for (const timer of timersRef.current.values()) {
      window.clearTimeout(timer);
    }
    timersRef.current.clear();
    setToasts([]);
  }, []);

  const scheduleDismiss = useCallback(
    (id: string, durationMs: number) => {
      const prevTimer = timersRef.current.get(id);
      if (prevTimer !== undefined) {
        window.clearTimeout(prevTimer);
      }
      const nextTimer = window.setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, durationMs);
      timersRef.current.set(id, nextTimer);
    },
    []
  );

  const showToast = useCallback<ShowAdminToastFn>(
    (message, type = 'success', detail) => {
      const cleanMessage =
        typeof message === 'string' ? message.trim() : String(message ?? '').trim();
      if (!cleanMessage) return;
      const cleanDetail =
        typeof detail === 'string' && detail.trim() ? detail.trim() : undefined;
      const durationMs = type === 'error' ? 5800 : 3600;

      setToasts((prev) => {
        // Déduplication : rafraîchit la notification identique déjà visible au lieu d'empiler
        const existing = prev.find(
          (item) =>
            item.type === type &&
            item.message === cleanMessage &&
            item.detail === cleanDetail
        );
        if (existing) {
          scheduleDismiss(existing.id, durationMs);
          return [...prev.filter((item) => item.id !== existing.id), existing];
        }

        counterRef.current += 1;
        const id = `admin-toast-${counterRef.current}`;
        scheduleDismiss(id, durationMs);

        const next: AdminToastItem[] = [
          ...prev,
          { id, type, message: cleanMessage, detail: cleanDetail, durationMs },
        ];
        if (next.length > MAX_VISIBLE_TOASTS) {
          const dropped = next.shift();
          if (dropped) {
            const oldTimer = timersRef.current.get(dropped.id);
            if (oldTimer !== undefined) {
              window.clearTimeout(oldTimer);
              timersRef.current.delete(dropped.id);
            }
          }
        }
        return next;
      });
    },
    [scheduleDismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  return { toasts, showToast, dismissToast, clearAllToasts };
}

interface AdminToastViewportProps {
  toasts: AdminToastItem[];
  onDismiss: (id: string) => void;
}

export function AdminToastViewport({ toasts, onDismiss }: AdminToastViewportProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed z-[100] inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] sm:inset-x-auto sm:top-5 sm:right-5 sm:w-[390px] flex flex-col gap-2.5"
      aria-live="polite"
      aria-relevant="additions"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            aria-live={isError ? 'assertive' : 'polite'}
            className={`pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-sm transition-all duration-200 ${
              isError
                ? 'bg-red-50/98 border-red-200 text-red-950'
                : 'bg-emerald-50/98 border-emerald-200 text-emerald-950'
            }`}
          >
            <span
              className={`mt-0.5 shrink-0 w-7 h-7 rounded-xl flex items-center justify-center ${
                isError
                  ? 'bg-red-100 text-red-600'
                  : 'bg-emerald-100 text-[#109E61]'
              }`}
            >
              {isError ? (
                <AlertCircle className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
            </span>

            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-[13px] font-semibold leading-snug break-words">
                {toast.message}
              </p>
              {toast.detail && (
                <p
                  className={`mt-1 text-[11.5px] leading-relaxed break-words ${
                    isError ? 'text-red-800/90' : 'text-emerald-800/90'
                  }`}
                >
                  {toast.detail}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Fermer la notification"
              className={`shrink-0 p-1 rounded-lg transition-colors ${
                isError
                  ? 'text-red-500 hover:bg-red-100 hover:text-red-800'
                  : 'text-emerald-600 hover:bg-emerald-100 hover:text-emerald-900'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
