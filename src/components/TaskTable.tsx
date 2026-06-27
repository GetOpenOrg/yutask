import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  ArrowsDownUp, ArrowUp, ArrowDown,
  PencilSimple, Trash,
  CircleNotch, ClipboardText,
} from "@phosphor-icons/react";
import { useT } from "../i18n";
import type { Task, ListParams } from "../types";

interface Props {
  tasks: Task[];
  params: ListParams;
  selectedIds: Set<number>;
  activeTaskId?: number;
  onSortChange: (field: string) => void;
  onRowClick: (task: Task) => void;
  onToggleSelect: (id: number) => void;
  onToggleAll: (ids: number[]) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  loading: boolean;
}

const SORTABLE_COLUMNS = ["id", "title", "priority", "due_date", "created_at"];

const DEFAULT_WIDTHS: Record<string, number> = {
  id:          52,
  title:      180,
  description: 360,
  status:     110,
  priority:    90,
  due_date:   110,
  tags:       160,
  created_at: 100,
  actions:     76,
};

// Only these columns are user-resizable; others have fixed predictable content
const RESIZABLE_COLS = new Set(["title", "description", "tags"]);

const STATUS_STYLE: Record<string, React.CSSProperties> = {
  todo:        { background: "rgba(142,142,147,0.15)", color: "var(--text-secondary)" },
  in_progress: { background: "rgba(10,132,255,0.12)",  color: "var(--accent)" },
  done:        { background: "rgba(48,209,88,0.15)",   color: "var(--success)" },
};

const PRIORITY_STYLE: Record<string, React.CSSProperties> = {
  high:   { background: "rgba(255,69,58,0.12)",   color: "var(--danger)" },
  medium: { background: "rgba(255,159,10,0.15)",  color: "var(--warning)" },
  low:    { background: "rgba(142,142,147,0.15)", color: "var(--text-secondary)" },
};

export function TaskTable({
  tasks, params, selectedIds, activeTaskId,
  onSortChange, onRowClick, onToggleSelect, onToggleAll,
  onEdit, onDelete, loading,
}: Props) {
  const { t } = useT();
  const allSelected = tasks.length > 0 && tasks.every((r) => selectedIds.has(r.id));
  const selectAllRef = useRef<HTMLInputElement>(null);
  const [colWidths, setColWidths] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem("task-col-widths");
      return saved ? { ...DEFAULT_WIDTHS, ...JSON.parse(saved) } : DEFAULT_WIDTHS;
    } catch {
      return DEFAULT_WIDTHS;
    }
  });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = !allSelected && selectedIds.size > 0;
    }
  }, [allSelected, selectedIds]);

  // Resize handle drag logic
  const startResize = useCallback((e: React.MouseEvent, colKey: string) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = colWidths[colKey] ?? DEFAULT_WIDTHS[colKey] ?? 100;
    setDragging(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const onMove = (ev: MouseEvent) => {
      const next = Math.max(48, startW + ev.clientX - startX);
      setColWidths((prev) => ({ ...prev, [colKey]: next }));
    };
    const onUp = () => {
      setDragging(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      // Persist only resizable column widths after drag ends
      setColWidths((prev) => {
        try {
          const toSave = Object.fromEntries(
            Object.entries(prev).filter(([k]) => RESIZABLE_COLS.has(k))
          );
          localStorage.setItem("task-col-widths", JSON.stringify(toSave));
        } catch {}
        return prev;
      });
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }, [colWidths]);

  const statusLabels: Record<string, string> = {
    todo: t.statusTodo, in_progress: t.statusInProgress, done: t.statusDone,
  };
  const priorityLabels: Record<string, string> = {
    high: t.priorityHigh, medium: t.priorityMedium, low: t.priorityLow,
  };

  const sortIcon = (field: string) => {
    if (params.sort_by !== field)
      return <ArrowsDownUp size={12} style={{ color: "var(--text-tertiary)" }} />;
    return params.sort_dir === "desc"
      ? <ArrowDown size={12} weight="bold" style={{ color: "var(--accent)" }} />
      : <ArrowUp   size={12} weight="bold" style={{ color: "var(--accent)" }} />;
  };

  const thStyle: React.CSSProperties = {
    background:   "var(--bg-primary)",
    color:        "var(--text-secondary)",
    borderBottom: "1px solid var(--border)",
  };
  const tdStyle: React.CSSProperties = {
    borderBottom: "1px solid var(--border)",
    color:        "var(--text-primary)",
  };

  const columns = [
    { key: "id",          label: t.colId,          sortable: true,  resize: false },
    { key: "title",       label: t.colTitle,       sortable: true,  resize: true  },
    { key: "description", label: t.colDescription, sortable: false, resize: true  },
    { key: "status",      label: t.colStatus,      sortable: false, resize: false },
    { key: "priority",    label: t.colPriority,    sortable: true,  resize: false },
    { key: "due_date",    label: t.colDueDate,     sortable: true,  resize: false },
    { key: "tags",        label: t.colTags,        sortable: false, resize: true  },
    { key: "created_at",  label: t.colCreatedAt,   sortable: true,  resize: false },
    { key: "actions",     label: t.colActions,     sortable: false, resize: false },
  ];

  return (
    <div className="flex-1 min-w-0 overflow-auto">
      <table
        className="border-collapse"
        style={{
          background: "var(--bg-surface)",
          tableLayout: "fixed",
          // total width = checkbox(40) + sum of col widths
          width: 40 + Object.values(colWidths).reduce((a, b) => a + b, 0),
          minWidth: "100%",
        }}
      >
        {/* colgroup sets authoritative widths */}
        <colgroup>
          <col style={{ width: 40 }} />
          {columns.map((col) => (
            <col key={col.key} style={{ width: colWidths[col.key] ?? DEFAULT_WIDTHS[col.key] }} />
          ))}
        </colgroup>

        <thead className="sticky top-0 z-10">
          <tr>
            {/* Checkbox header — no resize */}
            <th className="px-3 py-2.5 align-middle text-left" style={thStyle}>
              <input
                ref={selectAllRef}
                type="checkbox"
                checked={allSelected}
                onChange={() => onToggleAll(tasks.map((t) => t.id))}
                className="cursor-pointer accent-[var(--accent)]"
              />
            </th>

            {columns.map((col) => (
              <th
                key={col.key}
                onClick={() =>
                  col.sortable && SORTABLE_COLUMNS.includes(col.key) && onSortChange(col.key)
                }
                className={`px-4 py-2 text-left text-xs font-semibold select-none ${
                  col.sortable ? "cursor-pointer hover:opacity-70" : ""
                }`}
                style={{ ...thStyle, position: "relative", overflow: "hidden" }}
              >
                <span className="flex items-center gap-1 truncate">
                  {col.label}
                  {col.sortable && sortIcon(col.key)}
                </span>

                {/* Resize handle */}
                {col.resize && (
                  <div
                    onMouseDown={(e) => startResize(e, col.key)}
                    className="group absolute right-0 inset-y-0 flex items-center"
                    style={{ width: 8, cursor: "col-resize", zIndex: 1 }}
                  >
                    <div
                      style={{
                        width: 1,
                        height: "60%",
                        background: dragging ? "var(--accent)" : "var(--border)",
                        transition: "background 120ms",
                      }}
                    />
                  </div>
                )}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {loading ? (
            <tr>
              <td colSpan={columns.length + 1} className="py-12 text-center" style={{ color: "var(--text-tertiary)" }}>
                <div className="flex flex-col items-center gap-2">
                  <CircleNotch size={24} className="animate-spin" />
                  <span className="text-sm">{t.loading}</span>
                </div>
              </td>
            </tr>
          ) : tasks.length === 0 ? (
            <tr>
              <td colSpan={columns.length + 1} className="py-16 text-center" style={{ color: "var(--text-tertiary)" }}>
                <div className="flex flex-col items-center gap-2">
                  <ClipboardText size={36} weight="thin" />
                  <span className="text-sm">{t.noTasks}</span>
                </div>
              </td>
            </tr>
          ) : (
            tasks.map((task) => {
              const selected = selectedIds.has(task.id);
              const active   = task.id === activeTaskId;
              const rowBg    = active   ? "rgba(10,132,255,0.10)"
                             : selected ? "rgba(10,132,255,0.06)"
                             : "var(--bg-surface)";
              return (
                <tr
                  key={task.id}
                  onClick={() => onRowClick(task)}
                  style={{ background: rowBg }}
                  className="cursor-pointer transition-colors hover:opacity-90"
                >
                  {/* Checkbox */}
                  <td
                    className="px-3 py-2.5 align-middle"
                    style={tdStyle}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => onToggleSelect(task.id)}
                      className="cursor-pointer accent-[var(--accent)]"
                    />
                  </td>

                  {/* ID */}
                  <td
                    className="px-4 py-2.5 align-top text-xs tabular-nums truncate"
                    style={{ ...tdStyle, color: "var(--text-tertiary)" }}
                  >
                    {task.id}
                  </td>

                  {/* Title */}
                  <td className="px-4 py-2.5 align-top truncate font-medium text-sm" style={tdStyle}>
                    {task.title}
                  </td>

                  {/* Description — 2-line clamp, wraps within column width */}
                  <td
                    className="px-4 py-2.5 align-top text-sm"
                    style={{ ...tdStyle, color: "var(--text-secondary)" }}
                  >
                    <span className="line-clamp-2 break-words">
                      {task.description || "—"}
                    </span>
                  </td>

                  {/* Status */}
                  <td className="px-4 py-2.5 align-top" style={tdStyle}>
                    <span
                      className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium"
                      style={STATUS_STYLE[task.status] ?? { background: "transparent", color: "var(--text-secondary)" }}
                    >
                      {statusLabels[task.status] ?? task.status}
                    </span>
                  </td>

                  {/* Priority */}
                  <td className="px-4 py-2.5 align-top" style={tdStyle}>
                    <span
                      className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium"
                      style={PRIORITY_STYLE[task.priority] ?? { background: "transparent", color: "var(--text-secondary)" }}
                    >
                      {priorityLabels[task.priority] ?? task.priority}
                    </span>
                  </td>

                  {/* Due date */}
                  <td
                    className="px-4 py-2.5 align-top text-sm whitespace-nowrap"
                    style={{ ...tdStyle, color: "var(--text-secondary)" }}
                  >
                    {task.due_date ?? t.noDueDate}
                  </td>

                  {/* Tags */}
                  <td className="px-4 py-2.5 align-top" style={tdStyle}>
                    <div className="flex flex-wrap gap-1 overflow-hidden">
                      {task.tags.map((tag, i) => (
                        <span
                          key={`${i}-${tag}`}
                          className="inline-flex px-1.5 py-0.5 rounded text-xs whitespace-nowrap"
                          style={{ background: "rgba(10,132,255,0.10)", color: "var(--accent)" }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>

                  {/* Created at */}
                  <td
                    className="px-4 py-2.5 align-top text-xs whitespace-nowrap truncate"
                    style={{ ...tdStyle, color: "var(--text-tertiary)" }}
                  >
                    {task.created_at.slice(0, 10)}
                  </td>

                  {/* Actions */}
                  <td
                    className="px-4 py-2.5 align-top"
                    style={tdStyle}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex gap-1">
                      <button
                        onClick={() => onEdit(task)}
                        title={t.edit}
                        className="p-1.5 rounded-md transition-colors hover:opacity-80"
                        style={{ color: "var(--accent)", background: "rgba(10,132,255,0.08)" }}
                      >
                        <PencilSimple size={13} weight="bold" />
                      </button>
                      <button
                        onClick={() => onDelete(task)}
                        title={t.delete}
                        className="p-1.5 rounded-md transition-colors hover:opacity-80"
                        style={{ color: "var(--danger)", background: "rgba(255,69,58,0.08)" }}
                      >
                        <Trash size={13} weight="bold" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
