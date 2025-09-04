import React, { createContext, useContext, useMemo, useRef, useState } from "react";

export type Toast = {
  id: number;
  message: string;
  type?: "success" | "error" | "info";
  duration?: number; // ms
};

type ToastContextType = {
  show: (message: string, opts?: Omit<Toast, "id" | "message">) => void;
  success: (message: string, duration?: number) => void;
  error: (message: string, duration?: number) => void;
};

const ToastContext = createContext<ToastContextType | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(1);

  const api = useMemo<ToastContextType>(() => ({
    show: (message, opts) => {
      const id = idRef.current++;
      const toast: Toast = { id, message, type: opts?.type ?? "info", duration: opts?.duration ?? 3000 };
      setToasts(prev => [...prev, toast]);
      window.setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, toast.duration);
    },
    success: (message, duration) => {
      api.show(message, { type: "success", duration });
    },
    error: (message, duration) => {
      api.show(message, { type: "error", duration });
    },
  }), []);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-container" aria-live="polite" aria-atomic="true">
        {toasts.map(t => (
          <div key={t.id} className={`toast toast--${t.type ?? "info"}`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

