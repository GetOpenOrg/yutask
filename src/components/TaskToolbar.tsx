import { MagnifyingGlass } from "@phosphor-icons/react";
import { useT } from "../i18n";
import type { ListParams } from "../types";

interface Props {
  params: ListParams;
  onChange: (p: ListParams) => void;
  selectedCount: number;
  onBulkDelete: () => void;
}

const STATUSES = ["todo", "in_progress", "done"] as const;
const PRIORITIES = ["high", "medium", "low"] as const;

// 灰色系（待办/低）激活态：用深背景 + 加深边框 + 主色文字，与未激活明显区分
const GRAY_ACTIVE = {
  background: "rgba(142,142,147,0.28)",
  color: "var(--text-primary)",
  border: "1px solid var(--border-strong)",
};

const STATUS_ACTIVE: Record<string, ReturnType<typeof Object.assign>> = {
  todo:        GRAY_ACTIVE,
  in_progress: { background: "rgba(10,132,255,0.15)",  color: "var(--accent)",   border: "1px solid rgba(10,132,255,0.4)" },
  done:        { background: "rgba(48,209,88,0.18)",   color: "var(--success)",  border: "1px solid rgba(48,209,88,0.4)" },
};

const PRIORITY_ACTIVE: Record<string, ReturnType<typeof Object.assign>> = {
  high:   { background: "rgba(255,69,58,0.15)",   color: "var(--danger)",   border: "1px solid rgba(255,69,58,0.4)" },
  medium: { background: "rgba(255,159,10,0.18)",  color: "var(--warning)",  border: "1px solid rgba(255,159,10,0.4)" },
  low:    GRAY_ACTIVE,
};

const INACTIVE_CHIP = {
  background: "var(--bg-hover)",
  color: "var(--text-secondary)",
  border: "1px solid var(--border)",
};

export function TaskToolbar({ params, onChange, selectedCount, onBulkDelete }: Props) {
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

  const statusChipStyle = (s: string, active: boolean) =>
    active ? STATUS_ACTIVE[s] : INACTIVE_CHIP;

  const priorityChipStyle = (p: string, active: boolean) =>
    active ? PRIORITY_ACTIVE[p] : INACTIVE_CHIP;

  return (
    <div
      className="flex flex-col gap-2 px-4 py-2.5 border-b"
      style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}
    >
      {/* Search */}
      <div className="relative">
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

      {/* Filter chips */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs" style={{ color: "var(--text-tertiary)" }}>
          {t.filterStatus}:
        </span>
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => toggleStatus(s)}
            className="px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors"
            style={statusChipStyle(s, (params.statuses ?? []).includes(s))}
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
            style={priorityChipStyle(p, (params.priorities ?? []).includes(p))}
          >
            {priorityLabel(p)}
          </button>
        ))}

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
