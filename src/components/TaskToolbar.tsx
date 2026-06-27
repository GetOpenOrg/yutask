import { MagnifyingGlass, Plus } from "@phosphor-icons/react";
import { useT } from "../i18n";
import type { ListParams, TaskCounts } from "../types";

interface Props {
  params: ListParams;
  onChange: (p: ListParams) => void;
  selectedCount: number;
  counts: TaskCounts;
  onBulkDelete: () => void;
  onAdd: () => void;
}

const STATUSES = ["todo", "in_progress", "done"] as const;
const PRIORITIES = ["high", "medium", "low"] as const;

const GRAY_ACTIVE = {
  background: "rgba(142,142,147,0.28)",
  color: "var(--text-primary)",
  border: "1px solid var(--border-strong)",
};

const STATUS_ACTIVE: Record<string, object> = {
  todo:        GRAY_ACTIVE,
  in_progress: { background: "rgba(10,132,255,0.15)",  color: "var(--accent)",   border: "1px solid rgba(10,132,255,0.4)" },
  done:        { background: "rgba(48,209,88,0.18)",   color: "var(--success)",  border: "1px solid rgba(48,209,88,0.4)" },
};

const PRIORITY_ACTIVE: Record<string, object> = {
  high:   { background: "rgba(255,69,58,0.15)",   color: "var(--danger)",   border: "1px solid rgba(255,69,58,0.4)" },
  medium: { background: "rgba(255,159,10,0.18)",  color: "var(--warning)",  border: "1px solid rgba(255,159,10,0.4)" },
  low:    GRAY_ACTIVE,
};

const INACTIVE_CHIP = {
  background: "var(--bg-hover)",
  color: "var(--text-secondary)",
  border: "1px solid var(--border)",
};

const DIVIDER = (
  <span
    aria-hidden
    style={{ width: "1px", height: "18px", background: "var(--border)", flexShrink: 0 }}
  />
);

export function TaskToolbar({ params, onChange, selectedCount, counts, onBulkDelete, onAdd }: Props) {
  const { t } = useT();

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

  return (
    <div
      className="flex items-center gap-2 px-4 py-2 border-b"
      style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}
    >
      {/* Search */}
      <div className="relative" style={{ flex: "1 1 0", minWidth: 0 }}>
        <MagnifyingGlass
          size={14}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: "var(--text-tertiary)" }}
        />
        <input
          type="search"
          placeholder={t.search}
          value={params.search ?? ""}
          onChange={(e) =>
            onChange({ ...params, search: e.target.value || undefined, page: 1 })
          }
          className="w-full pl-8 pr-3 py-1.5 rounded-lg text-sm outline-none"
          style={{
            background: "var(--bg-primary)",
            border: "1px solid var(--border)",
            color: "var(--text-primary)",
          }}
        />
      </div>

      {DIVIDER}

      {/* Status chips */}
      <div className="flex items-center gap-1 shrink-0">
        {STATUSES.map((s) => {
          const active = (params.statuses ?? []).includes(s);
          const n = counts.status[s] ?? 0;
          return (
            <button
              key={s}
              onClick={() => toggleStatus(s)}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap"
              style={active ? STATUS_ACTIVE[s] : INACTIVE_CHIP}
            >
              {statusLabel(s)}
              <span
                className="font-normal tabular-nums"
                style={{ opacity: active ? 0.75 : 0.5, fontSize: "10px" }}
              >
                {n}
              </span>
            </button>
          );
        })}
      </div>

      {DIVIDER}

      {/* Priority chips */}
      <div className="flex items-center gap-1 shrink-0">
        {PRIORITIES.map((p) => {
          const active = (params.priorities ?? []).includes(p);
          const n = counts.priority[p] ?? 0;
          return (
            <button
              key={p}
              onClick={() => togglePriority(p)}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap"
              style={active ? PRIORITY_ACTIVE[p] : INACTIVE_CHIP}
            >
              {priorityLabel(p)}
              <span
                className="font-normal tabular-nums"
                style={{ opacity: active ? 0.75 : 0.5, fontSize: "10px" }}
              >
                {n}
              </span>
            </button>
          );
        })}
      </div>

      {DIVIDER}

      {/* Right actions: bulk delete (when selected) OR new task */}
      {selectedCount > 0 ? (
        <button
          onClick={onBulkDelete}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0"
          style={{ background: "var(--danger)", color: "var(--text-on-accent)" }}
        >
          {t.bulkDeleteBtn(selectedCount)}
        </button>
      ) : (
        <button
          onClick={onAdd}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0"
          style={{ background: "var(--accent)", color: "var(--text-on-accent)" }}
        >
          <Plus size={14} weight="bold" />
          {t.addTask}
        </button>
      )}
    </div>
  );
}
