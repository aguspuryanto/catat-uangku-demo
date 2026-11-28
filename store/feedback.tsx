import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';

// =====================================================================
// Toast
// =====================================================================

type ToastTone = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastValue {
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastValue | null>(null);

const TONE = {
  success: { icon: CheckCircle2, cls: 'text-income' },
  error: { icon: XCircle, cls: 'text-expense' },
  info: { icon: Info, cls: 'text-brand-600 dark:text-brand-400' },
};

/** ToastNotification — ditumpuk di kanan bawah (desktop) / atas bottom-nav (mobile). */
const ToastViewport: React.FC<{ toasts: Toast[]; dismiss: (id: number) => void }> = ({ toasts, dismiss }) => (
  <div
    aria-live="polite"
    className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 md:bottom-6 md:right-6 md:left-auto md:items-end"
  >
    {toasts.map((t) => {
      const { icon: Icon, cls } = TONE[t.tone];
      return (
        <div
          key={t.id}
          role={t.tone === 'error' ? 'alert' : 'status'}
          className="toast-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-surface p-3.5 shadow-lg"
        >
          <Icon size={20} className={`mt-0.5 shrink-0 ${cls}`} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">{t.title}</p>
            {t.description && <p className="mt-0.5 text-sm text-muted">{t.description}</p>}
          </div>
          <button
            onClick={() => dismiss(t.id)}
            className="rounded-md p-1 text-muted hover:bg-subtle hover:text-ink"
            aria-label="Tutup notifikasi"
          >
            <X size={16} />
          </button>
        </div>
      );
    })}
  </div>
);

// =====================================================================
// Confirmation dialog (promise-based)
// =====================================================================

interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}

const ConfirmContext = createContext<((opts: ConfirmOptions) => Promise<boolean>) | null>(null);

export const FeedbackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id: number) => setToasts((ts) => ts.filter((t) => t.id !== id)), []);
  const push = useCallback(
    (tone: ToastTone, title: string, description?: string) => {
      const id = ++idRef.current;
      setToasts((ts) => [...ts.slice(-3), { id, tone, title, description }]);
      setTimeout(() => dismiss(id), tone === 'error' ? 6000 : 3500);
    },
    [dismiss],
  );
  const toast = useMemo<ToastValue>(
    () => ({
      success: (t, d) => push('success', t, d),
      error: (t, d) => push('error', t, d),
      info: (t, d) => push('info', t, d),
    }),
    [push],
  );

  const [confirmState, setConfirmState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const confirm = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setConfirmState({ ...opts, resolve })),
    [],
  );
  const close = (value: boolean) => {
    confirmState?.resolve(value);
    setConfirmState(null);
  };

  return (
    <ToastContext.Provider value={toast}>
      <ConfirmContext.Provider value={confirm}>
        {children}
        <ToastViewport toasts={toasts} dismiss={dismiss} />
        <Modal open={!!confirmState} onClose={() => close(false)} size="sm" title={confirmState?.title ?? ''} hideTitle>
          {confirmState && (
            <div className="text-center sm:text-left">
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                    confirmState.tone === 'primary' ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15' : 'bg-expense-soft text-expense'
                  }`}
                >
                  <AlertTriangle size={20} aria-hidden />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-ink">{confirmState.title}</h2>
                  {confirmState.description && <div className="mt-1.5 text-sm text-muted">{confirmState.description}</div>}
                </div>
              </div>
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="secondary" onClick={() => close(false)}>
                  {confirmState.cancelLabel ?? 'Batal'}
                </Button>
                <Button variant={confirmState.tone === 'primary' ? 'primary' : 'danger'} onClick={() => close(true)} autoFocus>
                  {confirmState.confirmLabel ?? 'Hapus'}
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within FeedbackProvider');
  return ctx;
};

export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within FeedbackProvider');
  return ctx;
};
