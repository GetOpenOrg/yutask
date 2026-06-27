import { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle, XCircle, Info } from "@phosphor-icons/react";

interface ToastItem {
  id: number;
  msg: string;
  type: "success" | "error" | "info";
  action?: { label: string; onClick: () => void };
  duration?: number;
}

interface ToastCtx {
  showToast: (
    msg: string,
    type?: "success" | "error" | "info",
    opts?: { action?: { label: string; onClick: () => void }; duration?: number }
  ) => void;
}

const Ctx = createContext<ToastCtx>({ showToast: () => {} });

export function useToast() { return useContext(Ctx); }

let nextId = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((
    msg: string,
    type: "success" | "error" | "info" = "info",
    opts?: { action?: { label: string; onClick: () => void }; duration?: number }
  ) => {
    const id = ++nextId;
    const duration = opts?.duration ?? 3000;
    setToasts(prev => [...prev, { id, msg, type, action: opts?.action }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration);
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
        {toasts.map(t => (
          <ToastItemView
            key={t.id}
            toast={t}
            onDismiss={() => setToasts(prev => prev.filter(x => x.id !== t.id))}
          />
        ))}
      </div>
    </Ctx.Provider>
  );
}

function ToastItemView({ toast, onDismiss }: { toast: ToastItem; onDismiss: () => void }) {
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
      <span style={{ flex: 1 }}>{toast.msg}</span>
      {toast.action && (
        <button
          onClick={() => { toast.action!.onClick(); onDismiss(); }}
          style={{
            color: "var(--accent)",
            fontWeight: 600,
            fontSize: 12,
            padding: "0 4px",
            background: "none",
            border: "none",
            cursor: "pointer",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  );
}
