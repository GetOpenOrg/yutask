import { useState, useEffect, useRef } from "react";
import { MagnifyingGlass, Plus } from "@phosphor-icons/react";
import { useT } from "../i18n";
import type { ListParams, TaskCounts } from "../types";
import { STATUS_ACTIVE, PRIORITY_ACTIVE } from "../styles/semantic";

interface Props {
  params: ListParams;
  onChange: (p: ListParams) => void;
  selectedCount: number;
  counts: TaskCounts;
  onBulkDelete: () => void;
  onBulkStatusChange?: (status: string) => void;
  onBulkArchive?: () => void;
  onBulkUnarchive?: () => void;
  onAdd: () => void;
  selectedTags?: string[];
  onTagRemove: (tag: string) => void;
  showArchived?: boolean;
  onToggleArchived?: () => void;
}

const STATUSES = ["todo", "in_progress", "done"] as const;
const PRIORITIES = ["high", "medium", "low"] as const;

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

export function TaskToolbar({
  params, onChange, selectedCount, counts,
  onBulkDelete, onBulkStatusChange, onBulkArchive, onBulkUnarchive,
  onAdd, selectedTags, onTagRemove, showArchived, onToggleArchived,
}: Props) {
  const { t } = useT();
  const [searchValue, setSearchValue] = useState(params.search ?? "");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setSearchValue(params.search ?? ""); }, [params.search]);
  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current); }, []);

  const handleSearchChange = (value: string) => {
    setSearchValue(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      onChange({ ...params, search: value || undefined, page: 1 });
    }, 300);
  };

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
    <div style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }} className="border-b">
      {/* Row 1: Filters + New Task */}
      <div className="flex items-center gap-2 px-4 py-2">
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
            value={searchValue}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg text-sm outline-none"
            style={{
              background: "var(--bg-primary)",
              border: "1px solid var(--border)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        {DIVIDER}

        {/* Status filter chips */}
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

        {/* Priority filter chips */}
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

        {/* Selected tag chips */}
        {(selectedTags?.length ?? 0) > 0 && (
          <>
            {DIVIDER}
            {selectedTags!.map((tag) => (
              <button
                key={tag}
                onClick={() => onTagRemove(tag)}
                className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-colors shrink-0"
                style={{
                  background: "var(--fill-accent)",
                  color: "var(--accent)",
                  border: "1px solid var(--fill-blue-border)",
                  height: 24,
                }}
              >
                <span>#{tag}</span>
                <span style={{ opacity: 0.7, fontSize: 10 }}>×</span>
              </button>
            ))}
          </>
        )}

        {/* Archive toggle */}
        <button
          onClick={onToggleArchived}
          className="flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          style={showArchived
            ? { background: "var(--fill-gray-active)", color: "var(--text-primary)", border: "1px solid var(--border-strong)" }
            : { background: "var(--bg-hover)", color: "var(--text-tertiary)", border: "1px solid var(--border)" }
          }
        >
          {showArchived ? "隐藏已归档" : "显示已归档"}
          {(counts.archived_total ?? 0) > 0 && (
            <span className="tabular-nums" style={{ opacity: 0.6, fontSize: 10 }}>
              {counts.archived_total}
            </span>
          )}
        </button>

        {/* Spacer */}
        <div style={{ flex: "0 0 0" }} />

        {/* New Task — always visible in row 1 */}
        <button
          onClick={onAdd}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 ml-auto"
          style={{ background: "var(--accent)", color: "var(--text-on-accent)" }}
        >
          <Plus size={14} weight="bold" />
          {t.addTask}
        </button>
      </div>

      {/* Row 2: Bulk action bar — slides in when tasks are selected */}
      <div
        style={{
          maxHeight: selectedCount > 0 ? "48px" : "0px",
          overflow: "hidden",
          transition: "max-height 200ms ease",
        }}
      >
        <div
          className="flex items-center gap-2 px-4 py-1.5 border-t"
          style={{ borderColor: "var(--border)", background: "var(--bg-primary)" }}
        >
          {/* Selection count label */}
          <span className="text-xs shrink-0" style={{ color: "var(--text-tertiary)" }}>
            已选 {selectedCount} 项
          </span>

          {DIVIDER}

          {/* Bulk status chips */}
          <div className="flex items-center gap-1 shrink-0">
            {STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => onBulkStatusChange?.(s)}
                title={`设为 ${statusLabel(s)}`}
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap"
                style={STATUS_ACTIVE[s]}
              >
                {statusLabel(s)}
              </button>
            ))}
          </div>

          {DIVIDER}

          {/* Archive / Unarchive — merged button */}
          {showArchived ? (
            <button
              onClick={onBulkUnarchive}
              title="取消归档"
              className="flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0"
              style={{ background: "var(--fill-gray)", color: "var(--text-secondary)", border: "1px solid var(--border)" }}
            >
              取消归档
            </button>
          ) : (
            <button
              onClick={onBulkArchive}
              title="设为已归档"
              className="flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0"
              style={{ background: "var(--fill-gray)", color: "var(--text-secondary)", border: "1px solid var(--border)" }}
            >
              归档
            </button>
          )}

          {DIVIDER}

          {/* Bulk delete */}
          <button
            onClick={onBulkDelete}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0"
            style={{ background: "var(--danger)", color: "var(--text-on-accent)" }}
          >
            {t.bulkDeleteBtn(selectedCount)}
          </button>
        </div>
      </div>
    </div>
  );
}
