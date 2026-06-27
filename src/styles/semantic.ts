import type React from "react";

export const STATUS_STYLE: Record<string, React.CSSProperties> = {
  todo:        { background: "var(--fill-gray)",  color: "var(--text-secondary)" },
  in_progress: { background: "var(--fill-blue)",  color: "var(--accent)" },
  done:        { background: "var(--fill-green)", color: "var(--success)" },
};

export const PRIORITY_STYLE: Record<string, React.CSSProperties> = {
  high:   { background: "var(--fill-red)",    color: "var(--danger)" },
  medium: { background: "var(--fill-orange)", color: "var(--warning)" },
  low:    { background: "var(--fill-gray)",   color: "var(--text-secondary)" },
};

export const STATUS_ACTIVE: Record<string, React.CSSProperties> = {
  todo:        { background: "var(--fill-gray-active)",  color: "var(--text-primary)",  border: "1px solid var(--border-strong)" },
  in_progress: { background: "var(--fill-blue)",         color: "var(--accent)",        border: "1px solid var(--fill-blue-border)" },
  done:        { background: "var(--fill-green)",        color: "var(--success)",       border: "1px solid var(--fill-green-border)" },
};

export const PRIORITY_ACTIVE: Record<string, React.CSSProperties> = {
  high:   { background: "var(--fill-red)",          color: "var(--danger)",       border: "1px solid var(--fill-red-border)" },
  medium: { background: "var(--fill-orange)",       color: "var(--warning)",      border: "1px solid var(--fill-orange-border)" },
  low:    { background: "var(--fill-gray-active)",  color: "var(--text-primary)", border: "1px solid var(--border-strong)" },
};
