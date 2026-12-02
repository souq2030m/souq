import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { toUserFriendlyError } from '../../utils/userFriendlyError';
import { GlobalModal } from './GlobalModal';

/** Above GlobalModal (10000), FloatingPopover (11000), MediaPicker (99999). */
const TOAST_STACK_Z = 'z-[200000]';
/** Confirm/alert dialogs must sit above MediaPicker + toasts host siblings. */
const CONFIRM_STACK_Z = 'z-[210000]';

type ToastKind = 'success' | 'error' | 'info' | 'warning';

type ToastItem = {
  id: number;
  kind: ToastKind;
  message: string;
};

type ConfirmOpts = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

type ConfirmReasonOpts = ConfirmOpts & {
  reasonLabel?: string;
  reasonPlaceholder?: string;
  reasonRequired?: boolean;
};

/** Legacy shadcn-style toast payload — never render raw object (React #31). */
type ToastObjectPayload = {
  title?: string;
  description?: string;
  variant?: string;
  message?: string;
};

type ToastApi = {
  toast: (message: string | ToastObjectPayload, kind?: ToastKind) => void;
  confirm: (opts: ConfirmOpts) => Promise<boolean>;
  /** Confirm dialog with required/optional reason textarea. Returns reason or null if cancelled. */
  confirmWithReason: (opts: ConfirmReasonOpts) => Promise<string | null>;
};

const ToastContext = createContext<ToastApi | null>(null);

let nextId = 1;

/**
 * ToastProvider is mounted above PrefsProvider (see App.tsx), so usePrefs()
 * would only return defaults here. PrefsProvider applies `lang` to <html>,
 * so read it at render time for the built-in labels.
 */
function isArabicDocument(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.getAttribute('lang') === 'ar';
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<(ConfirmOpts & {
    resolve: (v: boolean) => void;
  }) | null>(null);
  const [reasonState, setReasonState] = useState<(ConfirmReasonOpts & {
    resolve: (v: string | null) => void;
  }) | null>(null);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: string | ToastObjectPayload, kind: ToastKind = 'info') => {
      const id = nextId++;
      let text = '';
      let resolvedKind: ToastKind = kind;
      if (message && typeof message === 'object') {
        text = [message.title, message.description, message.message]
          .filter((part) => typeof part === 'string' && part.trim())
          .join(' — ');
        if (!text) text = 'Done';
        if (message.variant === 'destructive' || message.variant === 'error') {
          resolvedKind = 'error';
        } else if (message.variant === 'warning') {
          resolvedKind = 'warning';
        } else if (!kind || kind === 'info') {
          resolvedKind = 'success';
        }
      } else {
        text = String(message ?? '');
      }
      // Errors from API / catch blocks may be technical — always sanitize for UI.
      const safeMessage =
        resolvedKind === 'error' || resolvedKind === 'warning'
          ? toUserFriendlyError(text)
          : text;
      setItems((prev) => [...prev.slice(-2), { id, kind: resolvedKind, message: safeMessage }]);
      window.setTimeout(() => dismiss(id), 3500);
    },
    [dismiss],
  );

  const confirm = useCallback((opts: ConfirmOpts) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ ...opts, resolve });
    });
  }, []);

  const confirmWithReason = useCallback((opts: ConfirmReasonOpts) => {
    return new Promise<string | null>((resolve) => {
      setReasonState({ ...opts, reasonRequired: opts.reasonRequired !== false, resolve });
    });
  }, []);

  const closeConfirm = useCallback(
    (value: boolean) => {
      confirmState?.resolve(value);
      setConfirmState(null);
    },
    [confirmState],
  );

  const closeReasonConfirm = useCallback(
    (value: string | null) => {
      reasonState?.resolve(value);
      setReasonState(null);
    },
    [reasonState],
  );

  const api = useMemo(() => ({ toast, confirm, confirmWithReason }), [toast, confirm, confirmWithReason]);

  const toastLayer =
    typeof document !== 'undefined'
      ? createPortal(
          <div
            className={`fixed bottom-4 end-4 ${TOAST_STACK_Z} flex flex-col gap-2.5 max-w-sm w-[min(100%-2rem,24rem)] pointer-events-none`}
            aria-live="polite"
            data-unity-toast-stack="true"
          >
            {items.map((t) => (
              <div
                key={t.id}
                className="pointer-events-auto flex items-start gap-3 rounded-2xl px-4 py-3.5 text-xs font-semibold shadow-xl border backdrop-blur-sm transition-all duration-150"
                style={{
                  background: 'color-mix(in srgb, var(--surface, #fff) 92%, transparent)',
                  color: 'var(--text, #04222b)',
                  borderColor: 'var(--border, #98d8d0)',
                }}
              >
                <span
                  className="shrink-0 w-8 h-8 rounded-xl flex items-center justify-center"
                  style={{
                    background:
                      t.kind === 'error'
                        ? 'color-mix(in srgb, #f43f5e 16%, transparent)'
                        : t.kind === 'warning'
                          ? 'color-mix(in srgb, #f59e0b 16%, transparent)'
                          : 'color-mix(in srgb, var(--portal-600, #1d8b94) 16%, transparent)',
                  }}
                >
                  {t.kind === 'success' && (
                    <CheckCircle2 className="w-4 h-4 text-[var(--portal-600,#1d8b94)]" />
                  )}
                  {t.kind === 'error' && <XCircle className="w-4 h-4 text-rose-500" />}
                  {t.kind === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-500" />}
                  {t.kind === 'info' && (
                    <Info className="w-4 h-4 text-[var(--portal-400,#4fb8b4)]" />
                  )}
                </span>
                <span className="flex-1 leading-snug pt-1.5">{t.message}</span>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  className="shrink-0 p-1 rounded-lg opacity-50 hover:opacity-100 cursor-pointer"
                  aria-label="Dismiss"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>,
          document.body,
        )
      : null;

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toastLayer}

      {confirmState && (
        <ConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          cancelLabel={confirmState.cancelLabel}
          danger={confirmState.danger}
          onConfirm={() => closeConfirm(true)}
          onCancel={() => closeConfirm(false)}
        />
      )}

      {reasonState && (
        <ConfirmReasonModal
          title={reasonState.title}
          message={reasonState.message}
          confirmLabel={reasonState.confirmLabel}
          cancelLabel={reasonState.cancelLabel}
          danger={reasonState.danger}
          reasonLabel={reasonState.reasonLabel}
          reasonPlaceholder={reasonState.reasonPlaceholder}
          reasonRequired={reasonState.reasonRequired !== false}
          onConfirm={(reason) => closeReasonConfirm(reason)}
          onCancel={() => closeReasonConfirm(null)}
        />
      )}
    </ToastContext.Provider>
  );
}

function ConfirmModal({
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const isAr = isArabicDocument();
  const effectiveConfirmLabel = confirmLabel || (isAr ? 'تأكيد' : 'Confirm');
  const effectiveCancelLabel = cancelLabel || (isAr ? 'إلغاء' : 'Cancel');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <GlobalModal
      isOpen
      onClose={onCancel}
      dir={isAr ? 'rtl' : 'ltr'}
      aria-label={title}
      role="alertdialog"
      zIndexClassName={CONFIRM_STACK_Z}
      backdropClassName="bg-[#04222B]/55 backdrop-blur-[2px]"
      closeOnEscape={false}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl border p-6 shadow-2xl space-y-4 animate-[fadeIn_150ms_ease]"
        style={{
          background: 'var(--surface, #fff)',
          borderColor: 'var(--border, #98d8d0)',
          color: 'var(--text, #04222b)',
        }}
      >
        <div className="flex items-start gap-3">
          <span
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: danger
                ? 'color-mix(in srgb, #f43f5e 14%, transparent)'
                : 'color-mix(in srgb, var(--portal-600, #1d8b94) 14%, transparent)',
            }}
          >
            <AlertTriangle
              className={`w-5 h-5 ${danger ? 'text-rose-500' : 'text-[var(--portal-600,#1d8b94)]'}`}
            />
          </span>
          <div className="min-w-0 pt-0.5">
            <h2 id={titleId} className="text-base font-extrabold leading-tight">
              {title}
            </h2>
            <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--muted, #0a3d4a)' }}>
              {message}
            </p>
          </div>
        </div>
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold border cursor-pointer hover:opacity-90 transition-opacity duration-150"
            style={{
              background: 'var(--bg, #e2f4f0)',
              borderColor: 'var(--border, #98d8d0)',
            }}
          >
            {effectiveCancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer hover:opacity-90 transition-opacity duration-150"
            style={{
              background: danger
                ? 'linear-gradient(90deg, #e11d48, #f43f5e)'
                : 'var(--portal-cta, linear-gradient(90deg, #1d8b94, #4fb8b4))',
            }}
          >
            {effectiveConfirmLabel}
          </button>
        </div>
      </div>
    </GlobalModal>
  );
}

function ConfirmReasonModal({
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger,
  reasonLabel,
  reasonPlaceholder,
  reasonRequired,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  reasonRequired?: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const isAr = isArabicDocument();
  const [reason, setReason] = useState('');
  const effectiveConfirmLabel = confirmLabel || (isAr ? 'حذف' : 'Delete');
  const effectiveCancelLabel = cancelLabel || (isAr ? 'إلغاء' : 'Cancel');
  const label = reasonLabel || (isAr ? 'سبب الحذف' : 'Reason for deletion');
  const placeholder =
    reasonPlaceholder ||
    (isAr ? 'اكتب سبب الحذف…' : 'Type the reason for deletion…');
  const trimmed = reason.trim();
  const canSubmit = !reasonRequired || trimmed.length > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <GlobalModal
      isOpen
      onClose={onCancel}
      dir={isAr ? 'rtl' : 'ltr'}
      aria-label={title}
      role="alertdialog"
      zIndexClassName={CONFIRM_STACK_Z}
      backdropClassName="bg-[#04222B]/55 backdrop-blur-[2px]"
      closeOnEscape={false}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 animate-[fadeIn_150ms_ease]"
        style={{
          background: 'var(--surface, #fff)',
          borderColor: 'var(--border, #98d8d0)',
          color: 'var(--text, #04222b)',
        }}
      >
        <div className="flex items-start gap-3">
          <span
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: danger
                ? 'color-mix(in srgb, #f43f5e 14%, transparent)'
                : 'color-mix(in srgb, var(--portal-600, #1d8b94) 14%, transparent)',
            }}
          >
            <AlertTriangle
              className={`w-5 h-5 ${danger ? 'text-rose-500' : 'text-[var(--portal-600,#1d8b94)]'}`}
            />
          </span>
          <div className="min-w-0 pt-0.5 flex-1">
            <h2 id={titleId} className="text-base font-extrabold leading-tight">
              {title}
            </h2>
            <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--muted, #0a3d4a)' }}>
              {message}
            </p>
            <label className="block text-xs font-bold mt-3 mb-1.5">
              {label}
              {reasonRequired ? <span className="text-rose-500"> *</span> : null}
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder={placeholder}
              className="w-full px-3 py-2.5 text-xs rounded-xl border outline-none resize-y min-h-[72px] focus:ring-2 focus:ring-teal-500/20"
              style={{
                background: 'var(--input-bg, #fff)',
                borderColor: 'var(--border, #98d8d0)',
                color: 'var(--input-fg, #04222b)',
              }}
              autoFocus
            />
          </div>
        </div>
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold border cursor-pointer hover:opacity-90 transition-opacity duration-150"
            style={{
              background: 'var(--bg, #e2f4f0)',
              borderColor: 'var(--border, #98d8d0)',
            }}
          >
            {effectiveCancelLabel}
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => canSubmit && onConfirm(trimmed)}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer hover:opacity-90 transition-opacity duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: danger
                ? 'linear-gradient(90deg, #e11d48, #f43f5e)'
                : 'var(--portal-cta, linear-gradient(90deg, #1d8b94, #4fb8b4))',
            }}
          >
            {effectiveConfirmLabel}
          </button>
        </div>
      </div>
    </GlobalModal>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      toast: () => undefined,
      confirm: async () => false,
      confirmWithReason: async () => null,
    };
  }
  return ctx;
}
