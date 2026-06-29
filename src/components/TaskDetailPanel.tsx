import React, { useState, useEffect, FormEvent } from "react";
import {
  X, PencilSimple, Trash,
  CalendarBlank, Tag, Clock, Warning, Calendar,
} from "@phosphor-icons/react";
import { useT } from "../i18n";
import type { Task, TaskPayload } from "../types";
import { STATUS_STYLE, PRIORITY_STYLE, STATUS_ACTIVE, PRIORITY_ACTIVE } from "../styles/semantic";

interface Props {
  task: Task | null;
  mode: "view" | "edit";
  open: boolean;
  onClose: () => void;
  onSave: (payload: TaskPayload) => Promise<void>;
  onModeChange: (mode: "view" | "edit") => void;
  onDelete?: (task: Task) => void;
  onTagClick?: (tag: string) => void;
  onArchive?: (task: Task) => void;
  onUnarchive?: (task: Task) => void;
}

const blank: TaskPayload = {
  title: "",
  description: "",
  status: "todo",
  priority: "medium",
  due_date: null,
  tags: [],
};

export function TaskDetailPanel({
  task, mode, open, onClose, onSave, onModeChange, onDelete, onTagClick, onArchive, onUnarchive,
}: Props) {
  const { t } = useT();

  // Edit mode form state
  const [form, setForm] = useState<TaskPayload>(blank);
  const [tagsInput, setTagsInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [titleError, setTitleError] = useState(false);

  useEffect(() => {
    if (mode !== "edit") return;
    if (task) {
      setForm({
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        due_date: task.due_date,
        tags: task.tags,
      });
      setTagsInput(task.tags.join(", "));
    } else {
      setForm(blank);
      setTagsInput("");
    }
    setTitleError(false);
  }, [task, mode]);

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

  const doSave = async () => {
    if (!form.title.trim()) { setTitleError(true); return; }
    setSubmitting(true);
    try {
      await onSave({
        ...form,
        title: form.title.trim(),
        tags: tagsInput.split(",").map((s) => s.trim()).filter(Boolean),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    doSave();
  };

  const handleCancel = () => {
    if (task) {
      // editing existing task — switch back to view mode
      onModeChange("view");
    } else {
      // creating new task — close drawer
      onClose();
    }
  };

  const inputClass = "w-full px-3 py-2 rounded-lg text-sm outline-none transition-colors";
  const inputStyle = {
    background: "var(--bg-primary)",
    border: "1px solid var(--border)",
    color: "var(--text-primary)",
  };
  const labelClass = "block text-xs font-medium mb-1";
  const labelStyle = { color: "var(--text-secondary)" };

  return (
    <div
      className="flex flex-col border-l overflow-hidden"
      style={{
        width: open ? "300px" : "0px",
        minWidth: open ? "300px" : "0px",
        transition: "width 200ms ease, min-width 200ms ease",
        background: "var(--bg-surface)",
        borderColor: "var(--border)",
      }}
    >
      {/* ── VIEW MODE ─────────────────────────────────────────── */}
      {open && mode === "view" && task !== null && (
        <>
          {/* Header */}
          <div
            className="flex items-start gap-2 px-4 pt-4 pb-3 border-b shrink-0"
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

          {/* Footer actions — macOS 规范：次要操作靠左灰色，主操作靠右蓝色，破坏性操作仅在确认对话框中显红 */}
          <div
            className="flex gap-2 px-4 py-3 border-t shrink-0"
            style={{ borderColor: "var(--border)" }}
          >
            {/* 次要操作：归档/取消归档 */}
            {task.archived ? (
              <button
                onClick={() => onUnarchive?.(task)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors hover:opacity-70"
                style={{ background: "var(--bg-surface)", color: "var(--text-secondary)", border: "1px solid var(--border)" }}
              >
                取消归档
              </button>
            ) : (
              <button
                onClick={() => onArchive?.(task)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors hover:opacity-70"
                style={{ background: "var(--bg-surface)", color: "var(--text-secondary)", border: "1px solid var(--border)" }}
              >
                归档
              </button>
            )}

            <div style={{ flex: 1 }} />

            {/* 次要操作：删除（灰色，红色仅在确认对话框中出现） */}
            <button
              onClick={() => onDelete?.(task)}
              className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors hover:opacity-70"
              style={{ background: "var(--bg-surface)", color: "var(--text-secondary)", border: "1px solid var(--border)" }}
            >
              <Trash size={14} />
              {t.delete}
            </button>

            {/* 主操作：编辑（蓝色，靠右） */}
            <button
              onClick={() => onModeChange("edit")}
              className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-opacity hover:opacity-80"
              style={{ background: "var(--accent)", color: "var(--text-on-accent)" }}
            >
              <PencilSimple size={14} weight="bold" />
              {t.edit}
            </button>
          </div>
        </>
      )}

      {/* ── EDIT MODE ─────────────────────────────────────────── */}
      {open && mode === "edit" && (
        <form
          className="flex flex-col flex-1 min-h-0"
          onSubmit={handleSubmit}
          onKeyDown={(e: React.KeyboardEvent<HTMLFormElement>) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              doSave();
            }
          }}
        >
          {/* Header */}
          <div
            className="flex items-center gap-2 px-4 pt-4 pb-3 border-b shrink-0"
            style={{ borderColor: "var(--border)" }}
          >
            <h2 className="flex-1 text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              {task ? t.editTask : t.addTask}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 p-1 rounded-md transition-opacity hover:opacity-60"
              style={{ color: "var(--text-tertiary)", background: "var(--bg-hover)" }}
            >
              <X size={14} weight="bold" />
            </button>
          </div>

          {/* Body — scrollable */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 text-sm">
            {/* Title */}
            <div>
              <label className={labelClass} style={labelStyle}>{t.fieldTitle} *</label>
              <input
                type="text"
                className={inputClass}
                style={{
                  ...inputStyle,
                  borderColor: titleError ? "var(--danger)" : "var(--border)",
                }}
                value={form.title}
                onChange={(e) => { setForm({ ...form, title: e.target.value }); setTitleError(false); }}
              />
              {titleError && (
                <p className="text-xs mt-1" style={{ color: "var(--danger)" }}>{t.titleRequired}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label className={labelClass} style={labelStyle}>{t.fieldDescription}</label>
              <textarea
                className={inputClass}
                style={inputStyle}
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            {/* Status */}
            <div>
              <label className={labelClass} style={labelStyle}>{t.fieldStatus}</label>
              <div
                className="flex rounded-lg overflow-hidden"
                style={{ border: "1px solid var(--border)" }}
              >
                {(["todo", "in_progress", "done"] as const).map((s, i, arr) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setForm({ ...form, status: s })}
                    className="flex-1 py-1.5 text-xs font-semibold transition-colors"
                    style={{
                      ...(form.status === s
                        ? STATUS_ACTIVE[s]
                        : { background: "var(--bg-primary)", color: "var(--text-tertiary)" }),
                      borderRight: i < arr.length - 1 ? "1px solid var(--border)" : "none",
                    }}
                  >
                    {{ todo: t.statusTodo, in_progress: t.statusInProgress, done: t.statusDone }[s]}
                  </button>
                ))}
              </div>
            </div>

            {/* Priority */}
            <div>
              <label className={labelClass} style={labelStyle}>{t.fieldPriority}</label>
              <div
                className="flex rounded-lg overflow-hidden"
                style={{ border: "1px solid var(--border)" }}
              >
                {(["high", "medium", "low"] as const).map((p, i, arr) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setForm({ ...form, priority: p })}
                    className="flex-1 py-1.5 text-xs font-semibold transition-colors"
                    style={{
                      ...(form.priority === p
                        ? PRIORITY_ACTIVE[p]
                        : { background: "var(--bg-primary)", color: "var(--text-tertiary)" }),
                      borderRight: i < arr.length - 1 ? "1px solid var(--border)" : "none",
                    }}
                  >
                    {{ high: t.priorityHigh, medium: t.priorityMedium, low: t.priorityLow }[p]}
                  </button>
                ))}
              </div>
            </div>

            {/* Due Date */}
            <div>
              <label className={labelClass} style={labelStyle}>
                <span className="inline-flex items-center gap-1">
                  <Calendar size={11} />
                  {t.fieldDueDate}
                </span>
              </label>
              <input
                type="date"
                className={inputClass}
                style={inputStyle}
                value={form.due_date ?? ""}
                onChange={(e) => setForm({ ...form, due_date: e.target.value || null })}
              />
            </div>

            {/* Tags */}
            <div>
              <label className={labelClass} style={labelStyle}>
                <span className="inline-flex items-center gap-1">
                  <Tag size={11} />
                  {t.fieldTags}
                </span>
              </label>
              <input
                type="text"
                className={inputClass}
                style={inputStyle}
                placeholder={t.fieldTagsHint}
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
              />
            </div>
          </div>

          {/* Footer */}
          <div
            className="flex gap-2 px-4 py-3 border-t shrink-0"
            style={{ borderColor: "var(--border)" }}
          >
            <button
              type="button"
              onClick={handleCancel}
              className="flex-1 py-1.5 rounded-lg text-sm font-medium"
              style={{ background: "var(--bg-hover)", color: "var(--text-primary)" }}
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-1.5 rounded-lg text-sm font-medium disabled:opacity-50"
              style={{ background: "var(--accent)", color: "var(--text-on-accent)" }}
            >
              {submitting ? t.saving : t.save}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
