import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  ArrowsDownUp, ArrowUp, ArrowDown,
  PencilSimple, Trash,
  CircleNotch, ClipboardText,
} from "@phosphor-icons/react";
import { load } from "@tauri-apps/plugin-store";
import { useT } from "../i18n";
import type { Task, ListParams } from "../types";
import { STATUS_STYLE, PRIORITY_STYLE } from "../styles/semantic";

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
  onTagClick?: (tag: string) => void;
  onNewTask?: () => void;
}

const SORTABLE_COLUMNS = ["id", "title", "priority", "due_date", "created_at"];

function todayStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function dueDateStyle(due: string | null | undefined): React.CSSProperties {
  if (!due) return { color: "var(--text-secondary)" };
  const today = todayStr();
  if (due < today) return { color: "var(--danger)", fontWeight: 500 };
  if (due === today) return { color: "var(--warning)", fontWeight: 500 };
  return { color: "var(--text-secondary)" };
}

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


function highlight(text: string, query: string | undefined): React.ReactNode {
  if (!query || !query.trim()) return text;
  try {
    const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escaped})`, "gi");
    const parts = text.split(regex);
    if (parts.length === 1) return text;
    return parts.map((part, i) =>
      regex.test(part) ? (
        <mark
          key={i}
          style={{
            background: "var(--fill-orange)",
            color: "inherit",
            borderRadius: 2,
            padding: "0 1px",
            fontWeight: 600,
          }}
        >
          {part}
        </mark>
      ) : (
        part
      )
    );
  } catch {
    return text;
  }
}

export function TaskTable({
  tasks, params, selectedIds, activeTaskId,
  onSortChange, onRowClick, onToggleSelect, onToggleAll,
  onEdit, onDelete, loading, onTagClick, onNewTask,
}: Props) {
  const { t } = useT();
  const allSelected = tasks.length > 0 && tasks.every((r) => selectedIds.has(r.id));
  const selectAllRef = useRef<HTMLInputElement>(null);
  const [colWidths, setColWidths] = useState<Record<string, number>>(DEFAULT_WIDTHS);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = !allSelected && selectedIds.size > 0;
    }
  }, [allSelected, selectedIds]);

  // On mount, restore saved column widths from store
  useEffect(() => {
    const init = async () => {
      try {
        const store = await load("ui.json", { defaults: {}, autoSave: true });
        const saved = await store.get<Record<string, number>>("col_widths");
        if (saved) {
          setColWidths((prev) => ({ ...prev, ...saved }));
        }
      } catch {}
    };
    init();
  }, []);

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
        const toSave = Object.fromEntries(
          Object.entries(prev).filter(([k]) => RESIZABLE_COLS.has(k))
        );
        load("ui.json", { defaults: {}, autoSave: true })
          .then((store) => store.set("col_widths", toSave))
          .catch(() => {});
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
              <td colSpan={columns.length + 1} style={{ padding: "48px 0", textAlign: "center" }}>
                {(() => {
                  const hasFilter = !!(
                    params.search ||
                    params.statuses?.length ||
                    params.priorities?.length ||
                    params.tags?.length ||
                    params.show_archived
                  );
                  return hasFilter ? (
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", color: "var(--text-tertiary)" }}>
                      <ClipboardText size={36} weight="thin" />
                      <span style={{ fontSize: "13px" }}>{t.noTasks}</span>
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
                      <ClipboardText size={48} weight="thin" style={{ color: "var(--text-tertiary)", opacity: 0.6 }} />
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px" }}>
                        <span style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)" }}>
                          还没有任务
                        </span>
                        <span style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
                          创建你的第一个任务，开始管理工作
                        </span>
                      </div>
                      {onNewTask && (
                        <button
                          onClick={onNewTask}
                          style={{
                            marginTop: "4px",
                            padding: "7px 20px",
                            fontSize: "13px",
                            fontWeight: 500,
                            color: "#fff",
                            background: "var(--accent)",
                            border: "none",
                            borderRadius: "8px",
                            cursor: "pointer",
                          }}
                        >
                          新建任务
                        </button>
                      )}
                    </div>
                  );
                })()}
              </td>
            </tr>
          ) : (
            tasks.map((task) => {
              const selected = selectedIds.has(task.id);
              const active   = task.id === activeTaskId;
              const rowBg    = active   ? "var(--fill-row-active)"
                             : selected ? "var(--fill-row-selected)"
                             : "var(--bg-surface)";
              return (
                <tr
                  key={task.id}
                  onClick={() => onRowClick(task)}
                  style={{ background: rowBg, opacity: task.archived ? 0.5 : 1 }}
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
                    className="px-4 py-2.5 align-middle text-xs tabular-nums truncate"
                    style={{ ...tdStyle, color: "var(--text-tertiary)" }}
                  >
                    {task.id}
                  </td>

                  {/* Title */}
                  <td className="px-4 py-2.5 align-middle truncate font-medium text-sm" style={tdStyle}>
                    <span style={task.archived ? { fontStyle: "italic" } : undefined}>
                      {highlight(task.title, params.search)}
                    </span>
                    {task.archived && (
                      <span
                        className="ml-1.5 px-1 py-0 rounded text-[10px] font-normal align-middle"
                        style={{ background: "var(--fill-gray)", color: "var(--text-tertiary)" }}
                      >
                        已归档
                      </span>
                    )}
                  </td>

                  {/* Description — 2-line clamp, wraps within column width */}
                  <td
                    className="px-4 py-2.5 align-middle text-sm"
                    style={{ ...tdStyle, color: "var(--text-secondary)" }}
                  >
                    <span className="line-clamp-2 break-words">
                      {highlight(task.description || "—", params.search)}
                    </span>
                  </td>

                  {/* Status */}
                  <td className="px-4 py-2.5 align-middle" style={tdStyle}>
                    <span
                      className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium"
                      style={STATUS_STYLE[task.status] ?? { background: "transparent", color: "var(--text-secondary)" }}
                    >
                      {statusLabels[task.status] ?? task.status}
                    </span>
                  </td>

                  {/* Priority */}
                  <td className="px-4 py-2.5 align-middle" style={tdStyle}>
                    <span
                      className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium"
                      style={PRIORITY_STYLE[task.priority] ?? { background: "transparent", color: "var(--text-secondary)" }}
                    >
                      {priorityLabels[task.priority] ?? task.priority}
                    </span>
                  </td>

                  {/* Due date */}
                  <td
                    className="px-4 py-2.5 align-middle text-sm whitespace-nowrap"
                    style={{ ...tdStyle, ...dueDateStyle(task.due_date) }}
                  >
                    {task.due_date ?? t.noDueDate}
                  </td>

                  {/* Tags */}
                  <td className="px-4 py-2.5 align-middle" style={tdStyle}>
                    <div className="flex flex-wrap gap-1 overflow-hidden">
                      {task.tags.map((tag, i) => (
                        <span
                          key={`${i}-${tag}`}
                          onClick={(e) => { e.stopPropagation(); onTagClick?.(tag); }}
                          className="inline-flex px-1.5 py-0.5 rounded text-xs whitespace-nowrap"
                          style={{
                            background: "var(--fill-accent)",
                            color: "var(--accent)",
                            cursor: onTagClick ? "pointer" : "default",
                          }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>

                  {/* Created at */}
                  <td
                    className="px-4 py-2.5 align-middle text-xs whitespace-nowrap truncate"
                    style={{ ...tdStyle, color: "var(--text-tertiary)" }}
                  >
                    {task.created_at.slice(0, 10)}
                  </td>

                  {/* Actions */}
                  <td
                    className="px-4 py-2.5 align-middle"
                    style={tdStyle}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex gap-1">
                      <button
                        onClick={() => onEdit(task)}
                        title={t.edit}
                        className="p-1.5 rounded-md transition-colors hover:opacity-80"
                        style={{ color: "var(--accent)", background: "var(--fill-accent)" }}
                      >
                        <PencilSimple size={13} weight="bold" />
                      </button>
                      <button
                        onClick={() => onDelete(task)}
                        title={t.delete}
                        className="p-1.5 rounded-md transition-colors hover:opacity-80"
                        style={{ color: "var(--danger)", background: "var(--fill-danger)" }}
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
