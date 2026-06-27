import { useT } from "../i18n";
import { useTheme } from "../contexts/ThemeContext";
import type { ListParams } from "../types";

interface Props {
  params: ListParams;
  onChange: (p: ListParams) => void;
  selectedCount: number;
  onBulkDelete: () => void;
  onAdd: () => void;
}

const STATUSES = ["todo", "in_progress", "done"] as const;
const PRIORITIES = ["high", "medium", "low"] as const;
const THEMES = ["light", "dark", "system"] as const;

export function TaskToolbar({ params, onChange, selectedCount, onBulkDelete, onAdd }: Props) {
  const { t, lang, setLang } = useT();
  const { theme, setTheme } = useTheme();

  const toggleStatus = (s: string) => {
    const cur = params.statuses ?? [];
    const next = cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s];
    onChange({ ...params, statuses: next.length ? next : undefined, page: 1 });
  };

  const togglePriority = (p: string) => {
    const cur = params.priorities ?? [];
    const next = cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p];
    onChange({ ...params, priorities: next.length ? next : undefined, page: 1 });
  };

  const statusLabel = (s: string) =>
    ({ todo: t.statusTodo, in_progress: t.statusInProgress, done: t.statusDone }[s] ?? s);

  const priorityLabel = (p: string) =>
    ({ high: t.priorityHigh, medium: t.priorityMedium, low: t.priorityLow }[p] ?? p);

  const themeLabel = (th: string) =>
    ({ light: t.themeLight, dark: t.themeDark, system: t.themeSystem }[th] ?? th);

  const chipStyle = (active: boolean) => ({
    background: active ? "var(--accent)" : "var(--bg-hover)",
    color: active ? "var(--text-on-accent)" : "var(--text-secondary)",
    border: "1px solid " + (active ? "var(--accent)" : "var(--border)"),
  });

  return (
    <div
      className="flex flex-col gap-2 px-4 py-3 border-b"
      style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}
    >
      {/* Row 1: search + controls */}
      <div className="flex items-center gap-2">
        <input
          type="search"
          placeholder={t.search}
          value={params.search ?? ""}
          onChange={(e) =>
            onChange({ ...params, search: e.target.value || undefined, page: 1 })
          }
          className="flex-1 px-3 py-1.5 rounded-lg text-sm outline-none"
          style={{
            background: "var(--bg-primary)",
            border: "1px solid var(--border)",
            color: "var(--text-primary)",
          }}
        />

        {/* Theme selector */}
        <div className="flex rounded-lg overflow-hidden" style={{ border: "1px solid var(--border)" }}>
          {THEMES.map((th) => (
            <button
              key={th}
              onClick={() => setTheme(th)}
              className="px-2.5 py-1.5 text-xs font-medium transition-colors"
              style={chipStyle(theme === th)}
            >
              {themeLabel(th)}
            </button>
          ))}
        </div>

        {/* Language toggle */}
        <button
          onClick={() => setLang(lang === "zh" ? "en" : "zh")}
          className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
          style={{
            background: "var(--bg-hover)",
            border: "1px solid var(--border)",
            color: "var(--text-secondary)",
          }}
        >
          {lang === "zh" ? "EN" : "中文"}
        </button>

        {/* New task */}
        <button
          onClick={onAdd}
          className="px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap"
          style={{ background: "var(--accent)", color: "var(--text-on-accent)" }}
        >
          + {t.addTask}
        </button>
      </div>

      {/* Row 2: filter chips */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-xs" style={{ color: "var(--text-tertiary)" }}>
          {t.filterStatus}:
        </span>
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => toggleStatus(s)}
            className="px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors"
            style={chipStyle((params.statuses ?? []).includes(s))}
          >
            {statusLabel(s)}
          </button>
        ))}

        <span className="text-xs ml-2" style={{ color: "var(--text-tertiary)" }}>
          {t.filterPriority}:
        </span>
        {PRIORITIES.map((p) => (
          <button
            key={p}
            onClick={() => togglePriority(p)}
            className="px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors"
            style={chipStyle((params.priorities ?? []).includes(p))}
          >
            {priorityLabel(p)}
          </button>
        ))}

        {/* Bulk delete bar */}
        {selectedCount > 0 && (
          <button
            onClick={onBulkDelete}
            className="ml-auto px-3 py-1 rounded-lg text-xs font-medium transition-colors"
            style={{ background: "var(--danger)", color: "var(--text-on-accent)" }}
          >
            {t.bulkDeleteBtn(selectedCount)}
          </button>
        )}
      </div>
    </div>
  );
}
