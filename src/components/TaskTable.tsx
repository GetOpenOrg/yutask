import React, { useRef, useEffect } from "react";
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
  tasks,
  params,
  selectedIds,
  activeTaskId,
  onSortChange,
  onRowClick,
  onToggleSelect,
  onToggleAll,
  onEdit,
  onDelete,
  loading,
}: Props) {
  const { t } = useT();
  const allSelected = tasks.length > 0 && tasks.every((r) => selectedIds.has(r.id));
  const selectAllRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = !allSelected && selectedIds.size > 0;
    }
  }, [allSelected, selectedIds]);

  const statusLabels: Record<string, string> = {
    todo:        t.statusTodo,
    in_progress: t.statusInProgress,
    done:        t.statusDone,
  };

  const priorityLabels: Record<string, string> = {
    high:   t.priorityHigh,
    medium: t.priorityMedium,
    low:    t.priorityLow,
  };

  const sortIcon = (field: string) => {
    if (params.sort_by !== field) {
      return <ArrowsDownUp size={12} style={{ color: "var(--text-tertiary)" }} />;
    }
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
    { key: "id",          label: t.colId,          sortable: true  },
    { key: "title",       label: t.colTitle,       sortable: true  },
    { key: "description", label: t.colDescription, sortable: false },
    { key: "status",      label: t.colStatus,      sortable: false },
    { key: "priority",    label: t.colPriority,    sortable: true  },
    { key: "due_date",    label: t.colDueDate,     sortable: true  },
    { key: "tags",        label: t.colTags,        sortable: false },
    { key: "created_at",  label: t.colCreatedAt,   sortable: true  },
    { key: "actions",     label: t.colActions,     sortable: false },
  ];

  return (
    <div className="flex-1 min-w-0 overflow-auto">
      <table className="w-full border-collapse" style={{ background: "var(--bg-surface)" }}>
        <thead className="sticky top-0 z-10">
          <tr>
            <th className="px-3 py-2 w-10" style={thStyle}>
              <input
                ref={selectAllRef}
                type="checkbox"
                checked={allSelected}
                onChange={() => onToggleAll(tasks.map((task) => task.id))}
                className="cursor-pointer accent-[var(--accent)]"
              />
            </th>
            {columns.map((col) => (
              <th
                key={col.key}
                onClick={() =>
                  col.sortable && SORTABLE_COLUMNS.includes(col.key) && onSortChange(col.key)
                }
                className={`px-4 py-2 text-left text-xs font-semibold whitespace-nowrap select-none ${
                  col.sortable ? "cursor-pointer hover:opacity-70" : ""
                }`}
                style={thStyle}
              >
                <span className="flex items-center gap-1">
                  {col.label}
                  {col.sortable && sortIcon(col.key)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td
                colSpan={columns.length + 1}
                className="py-12 text-center"
                style={{ color: "var(--text-tertiary)" }}
              >
                <div className="flex flex-col items-center gap-2">
                  <CircleNotch size={24} className="animate-spin" />
                  <span className="text-sm">{t.loading}</span>
                </div>
              </td>
            </tr>
          ) : tasks.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length + 1}
                className="py-16 text-center"
                style={{ color: "var(--text-tertiary)" }}
              >
                <div className="flex flex-col items-center gap-2">
                  <ClipboardText size={36} weight="thin" />
                  <span className="text-sm">{t.noTasks}</span>
                </div>
              </td>
            </tr>
          ) : (
            tasks.map((task) => {
              const selected = selectedIds.has(task.id);
              const active = task.id === activeTaskId;
              const rowBg = active
                ? "rgba(10,132,255,0.10)"
                : selected
                ? "rgba(10,132,255,0.06)"
                : "var(--bg-surface)";
              return (
                <tr
                  key={task.id}
                  onClick={() => onRowClick(task)}
                  style={{ background: rowBg }}
                  className="cursor-pointer transition-colors hover:opacity-90"
                >
                  <td
                    className="px-3 py-2.5"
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
                  <td
                    className="px-4 py-2.5 w-12 text-xs tabular-nums whitespace-nowrap"
                    style={{ ...tdStyle, color: "var(--text-tertiary)" }}
                  >
                    {task.id}
                  </td>
                  <td
                    className="px-4 py-2.5 max-w-[180px] truncate font-medium text-sm"
                    style={tdStyle}
                  >
                    {task.title}
                  </td>
                  <td
                    className="px-4 py-2.5 max-w-[360px] truncate text-sm"
                    style={{ ...tdStyle, color: "var(--text-secondary)" }}
                  >
                    {task.description || "—"}
                  </td>
                  <td className="px-4 py-2.5" style={tdStyle}>
                    <span
                      className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium"
                      style={
                        STATUS_STYLE[task.status] ?? {
                          background: "transparent",
                          color: "var(--text-secondary)",
                        }
                      }
                    >
                      {statusLabels[task.status] ?? task.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5" style={tdStyle}>
                    <span
                      className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium"
                      style={
                        PRIORITY_STYLE[task.priority] ?? {
                          background: "transparent",
                          color: "var(--text-secondary)",
                        }
                      }
                    >
                      {priorityLabels[task.priority] ?? task.priority}
                    </span>
                  </td>
                  <td
                    className="px-4 py-2.5 text-sm whitespace-nowrap"
                    style={{ ...tdStyle, color: "var(--text-secondary)" }}
                  >
                    {task.due_date ?? t.noDueDate}
                  </td>
                  <td className="px-4 py-2.5" style={tdStyle}>
                    <div className="flex flex-wrap gap-1">
                      {task.tags.map((tag, index) => (
                        <span
                          key={`${index}-${tag}`}
                          className="inline-flex px-1.5 py-0.5 rounded text-xs"
                          style={{ background: "rgba(10,132,255,0.10)", color: "var(--accent)" }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td
                    className="px-4 py-2.5 text-xs whitespace-nowrap"
                    style={{ ...tdStyle, color: "var(--text-tertiary)" }}
                  >
                    {task.created_at.slice(0, 10)}
                  </td>
                  <td
                    className="px-4 py-2.5"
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
