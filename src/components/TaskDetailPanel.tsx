import React from "react";
import {
  X, PencilSimple, Trash,
  CalendarBlank, Tag, Clock, Warning,
} from "@phosphor-icons/react";
import { useT } from "../i18n";
import type { Task } from "../types";
import { STATUS_STYLE, PRIORITY_STYLE } from "../styles/semantic";

interface Props {
  task: Task | null;
  onClose: () => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onTagClick?: (tag: string) => void;
  onArchive?: (task: Task) => void;
  onUnarchive?: (task: Task) => void;
}


export function TaskDetailPanel({ task, onClose, onEdit, onDelete, onTagClick, onArchive, onUnarchive }: Props) {
  const { t } = useT();

  const today = new Date().toISOString().slice(0, 10);
  const isOverdue  = !!task?.due_date && task.due_date < today && task.status !== "done";
  const isDueToday = !!task?.due_date && task.due_date === today && task.status !== "done";

  const statusLabels: Record<string, string> = {
    todo: t.statusTodo, in_progress: t.statusInProgress, done: t.statusDone,
  };
  const priorityLabels: Record<string, string> = {
    high: t.priorityHigh, medium: t.priorityMedium, low: t.priorityLow,
  };

  const sectionLabel = (text: string) => (
    <div className="text-xs font-medium mb-1" style={{ color: "var(--text-tertiary)" }}>
      {text}
    </div>
  );

  const sectionLabelWithIcon = (icon: React.ReactNode, text: string) => (
    <div className="flex items-center gap-1 text-xs font-medium mb-1" style={{ color: "var(--text-tertiary)" }}>
      {icon}
      {text}
    </div>
  );

  return (
    <div
      className="flex flex-col border-l overflow-hidden"
      style={{
        width: task ? "300px" : "0px",
        minWidth: task ? "300px" : "0px",
        transition: "width 200ms ease, min-width 200ms ease",
        background: "var(--bg-surface)",
        borderColor: "var(--border)",
      }}
    >
      {task && (
        <>
          {/* Header */}
          <div
            className="flex items-start gap-2 px-4 pt-4 pb-3 border-b"
            style={{ borderColor: "var(--border)" }}
          >
            <div className="flex-1 flex flex-col gap-1">
              <h2
                className="text-sm font-semibold leading-snug"
                style={{ color: "var(--text-primary)" }}
              >
                {task.title}
              </h2>
              {task.archived && (
                <span
                  className="inline-flex px-2 py-0.5 rounded text-xs font-medium"
                  style={{ background: "var(--fill-gray)", color: "var(--text-tertiary)" }}
                >
                  已归档
                </span>
              )}
            </div>
            <button
              onClick={onClose}
              className="shrink-0 p-1 rounded-md transition-opacity hover:opacity-60"
              style={{ color: "var(--text-tertiary)", background: "var(--bg-hover)" }}
            >
              <X size={14} weight="bold" />
            </button>
          </div>

          {/* Body — scrollable */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 text-sm">

            {/* Description */}
            <div>
              {sectionLabel(t.fieldDescription)}
              <p
                className="leading-relaxed whitespace-pre-wrap"
                style={{ color: task.description ? "var(--text-primary)" : "var(--text-tertiary)" }}
              >
                {task.description || t.noDescription}
              </p>
            </div>

            {/* Status + Priority */}
            <div className="flex gap-3">
              <div className="flex-1">
                {sectionLabel(t.fieldStatus)}
                <span
                  className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium"
                  style={STATUS_STYLE[task.status]}
                >
                  {statusLabels[task.status] ?? task.status}
                </span>
              </div>
              <div className="flex-1">
                {sectionLabel(t.fieldPriority)}
                <span
                  className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium"
                  style={PRIORITY_STYLE[task.priority]}
                >
                  {priorityLabels[task.priority] ?? task.priority}
                </span>
              </div>
            </div>

            {/* Due date */}
            <div>
              {sectionLabelWithIcon(<CalendarBlank size={11} />, t.fieldDueDate)}
              {task.due_date ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span style={{
                    color: isOverdue ? "var(--danger)" : isDueToday ? "var(--warning)" : "var(--text-primary)",
                  }}>
                    {task.due_date}
                  </span>
                  {isOverdue && (
                    <span
                      className="inline-flex items-center gap-0.5 text-xs px-1.5 py-0.5 rounded-full"
                      style={{ background: "var(--fill-red)", color: "var(--danger)" }}
                    >
                      <Warning size={10} weight="fill" />
                      {t.overdue}
                    </span>
                  )}
                  {isDueToday && (
                    <span
                      className="inline-flex items-center gap-0.5 text-xs px-1.5 py-0.5 rounded-full"
                      style={{ background: "var(--fill-orange)", color: "var(--warning)" }}
                    >
                      <Warning size={10} weight="fill" />
                      {t.dueToday}
                    </span>
                  )}
                </div>
              ) : (
                <span style={{ color: "var(--text-tertiary)" }}>{t.noDueDate}</span>
              )}
            </div>

            {/* Tags */}
            {task.tags.length > 0 && (
              <div>
                {sectionLabelWithIcon(<Tag size={11} />, t.fieldTags)}
                <div className="flex flex-wrap gap-1">
                  {task.tags.map((tag, i) => (
                    <span
                      key={`${i}-${tag}`}
                      onClick={() => onTagClick?.(tag)}
                      className="inline-flex px-2 py-0.5 rounded text-xs"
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
              </div>
            )}

            {/* Created at */}
            <div>
              {sectionLabelWithIcon(<Clock size={11} />, t.colCreatedAt)}
              <span style={{ color: "var(--text-secondary)" }}>
                {task.created_at.slice(0, 10)}
              </span>
            </div>
          </div>

          {/* Footer actions */}
          <div
            className="flex gap-2 px-4 py-3 border-t"
            style={{ borderColor: "var(--border)" }}
          >
            <button
              onClick={() => onEdit(task)}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-sm font-medium transition-opacity hover:opacity-80"
              style={{ background: "var(--fill-accent)", color: "var(--accent)" }}
            >
              <PencilSimple size={14} weight="bold" />
              {t.edit}
            </button>
            <button
              onClick={() => onDelete(task)}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-sm font-medium transition-opacity hover:opacity-80"
              style={{ background: "var(--fill-danger)", color: "var(--danger)" }}
            >
              <Trash size={14} weight="bold" />
              {t.delete}
            </button>
            {task.archived ? (
              <button
                onClick={() => onUnarchive?.(task)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                style={{ background: "var(--fill-gray)", color: "var(--text-secondary)", border: "1px solid var(--border)" }}
              >
                取消归档
              </button>
            ) : (
              <button
                onClick={() => onArchive?.(task)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                style={{ background: "var(--fill-gray)", color: "var(--text-secondary)", border: "1px solid var(--border)" }}
              >
                归档
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
