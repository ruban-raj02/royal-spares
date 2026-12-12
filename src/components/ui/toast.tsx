"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

export type ToastTone = "ok" | "error";
export type ToastAction = { label: string; run: () => void };
export type ToastOptions = {
  tone?: ToastTone;
  action?: ToastAction;
  /** Auto-dismiss delay in ms. Defaults to 3500. */
  ms?: number;
};

type ToastItem = {
  id: number;
  msg: string;
  tone: ToastTone;
  action?: ToastAction;
};

type ToastContextValue = {
  showToast: (msg: string, opts?: ToastOptions) => void;
  dismissToast: () => void;
};

const ToastCtx = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(0);

  const clearTimer = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const showToast = useCallback(
    (msg: string, opts?: ToastOptions) => {
      clearTimer();
      nextId.current += 1;
      setToast({
        id: nextId.current,
        msg,
        tone: opts?.tone ?? "ok",
        action: opts?.action,
      });
      timer.current = setTimeout(() => setToast(null), opts?.ms ?? 3500);
    },
    [clearTimer]
  );

  useEffect(() => clearTimer, [clearTimer]);

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast]
  );

  return (
    <ToastCtx.Provider value={value}>
      {children}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 top-20 z-[100] flex items-center gap-2.5 rounded-card border border-line bg-white px-4 py-2.5 text-[13px] text-black shadow-xl animate-in fade-in slide-in-from-top-2 motion-reduce:animate-none sm:inset-x-auto sm:right-4 sm:max-w-sm"
        >
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Close notification"
            className="absolute -left-2 -top-2 grid size-5 cursor-pointer place-items-center rounded-full border border-line bg-white text-black shadow-sm transition-colors hover:bg-well"
          >
            <X className="size-3" strokeWidth={2} />
          </button>

          {toast.tone === "error" ? (
            <AlertCircle className="size-4 shrink-0 text-danger" aria-hidden />
          ) : (
            <CheckCircle2 className="size-4 shrink-0 text-stock" aria-hidden />
          )}
          <span className="min-w-0 flex-1">{toast.msg}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.run();
                dismissToast();
              }}
              className="shrink-0 cursor-pointer font-medium text-black underline underline-offset-4"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
