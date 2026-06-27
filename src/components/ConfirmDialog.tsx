import { Warning } from "@phosphor-icons/react";
import { useT } from "../i18n";

interface Props {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel, onConfirm, onCancel }: Props) {
  const { t } = useT();
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.35)" }}
      onMouseDown={onCancel}
    >
      <div
        className="rounded-xl p-6 w-80 shadow-xl"
        style={{
          background: "var(--bg-elevated)",
          border: "1px solid var(--border)",
          boxShadow: "var(--shadow-md)",
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-2">
          <Warning size={20} weight="fill" style={{ color: "var(--warning)", flexShrink: 0, marginTop: 1 }} />
          <h3 className="font-semibold" style={{ color: "var(--text-primary)" }}>
            {title}
          </h3>
        </div>
        <p className="text-sm mb-6 pl-8" style={{ color: "var(--text-secondary)" }}>
          {message}
        </p>
        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
            style={{ background: "var(--bg-hover)", color: "var(--text-primary)" }}
          >
            {t.cancel}
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
            style={{ background: "var(--danger)", color: "var(--text-on-accent)" }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
