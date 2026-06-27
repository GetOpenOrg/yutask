import { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle, XCircle, Info } from "@phosphor-icons/react";

interface ToastItem {
  id: number;
  msg: string;
  type: "success" | "error" | "info";
}

interface ToastCtx {
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}

const Ctx = createContext<ToastCtx>({ showToast: () => {} });

export function useToast() { return useContext(Ctx); }

let nextId = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((msg: string, type: "success" | "error" | "info" = "info") => {
    const id = ++nextId;
    setToasts(prev => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  return (
    <Ctx.Provider value={{ showToast }}>
      {children}
      {/* Toast stack — top-right, above everything */}
      <div style={{
        position: "fixed", top: 48, right: 12, zIndex: 9999,
        display: "flex", flexDirection: "column", gap: 8,
        pointerEvents: "none",
      }}>
        {toasts.map(t => <ToastItemView key={t.id} toast={t} />)}
      </div>
    </Ctx.Provider>
  );
}

function ToastItemView({ toast }: { toast: ToastItem }) {
  const iconColor =
    toast.type === "success" ? "var(--success)" :
    toast.type === "error"   ? "var(--danger)"  : "var(--accent)";
  const Icon =
    toast.type === "success" ? CheckCircle :
    toast.type === "error"   ? XCircle     : Info;

  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 8,
      padding: "8px 12px",
      background: "var(--bg-surface)",
      border: "1px solid var(--border)",
      borderRadius: 8,
      boxShadow: "var(--shadow-sm)",
      color: "var(--text-primary)",
      fontSize: 13,
      maxWidth: 320,
      pointerEvents: "auto",
      animation: "toast-in 160ms ease",
    }}>
      <Icon size={16} weight="fill" style={{ color: iconColor, flexShrink: 0 }} />
      <span>{toast.msg}</span>
    </div>
  );
}
