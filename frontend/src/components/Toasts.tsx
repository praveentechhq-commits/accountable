// Short confirmation messages ("Deal saved"), read out by screen readers (spec 6.1).
import { CircleAlert, CircleCheck } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

type Toast = { id: number; text: string; error: boolean };
type Notify = (text: string, options?: { error?: boolean }) => void;

const ToastContext = createContext<Notify>(() => {});

export function useNotify(): Notify {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const notify = useCallback<Notify>((text, options) => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-2), { id, text, error: Boolean(options?.error) }]);
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4500);
  }, []);

  const value = useMemo(() => notify, [notify]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast${toast.error ? " is-error" : ""}`}>
            {toast.error ? (
              <CircleAlert className="icon" aria-hidden />
            ) : (
              <CircleCheck className="icon" aria-hidden />
            )}
            {toast.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
