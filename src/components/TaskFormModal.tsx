import { useState, useEffect, FormEvent } from "react";
import { X, Calendar, Tag } from "@phosphor-icons/react";
import { useT } from "../i18n";
import type { Task, TaskPayload } from "../types";

interface Props {
  open: boolean;
  task: Task | null;
  onSubmit: (payload: TaskPayload) => Promise<void>;
  onClose: () => void;
}

const STATUS_COLOR: Record<string, { background: string; color: string }> = {
  todo:        { background: "rgba(142,142,147,0.18)", color: "var(--text-secondary)" },
  in_progress: { background: "rgba(10,132,255,0.15)",  color: "var(--accent)" },
  done:        { background: "rgba(48,209,88,0.18)",   color: "var(--success)" },
};

const PRIORITY_COLOR: Record<string, { background: string; color: string }> = {
  high:   { background: "rgba(255,69,58,0.15)",   color: "var(--danger)" },
  medium: { background: "rgba(255,159,10,0.18)",  color: "var(--warning)" },
  low:    { background: "rgba(142,142,147,0.18)", color: "var(--text-secondary)" },
};

const blank: TaskPayload = {
  title: "",
  description: "",
  status: "todo",
  priority: "medium",
  due_date: null,
  tags: [],
};

export function TaskFormModal({ open, task, onSubmit, onClose }: Props) {
  const { t } = useT();
  const [form, setForm] = useState<TaskPayload>(blank);
  const [tagsInput, setTagsInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [titleError, setTitleError] = useState(false);

  useEffect(() => {
    if (!open) return;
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
  }, [task, open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) { setTitleError(true); return; }
    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        title: form.title.trim(),
        tags: tagsInput.split(",").map((s) => s.trim()).filter(Boolean),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    "w-full px-3 py-2 rounded-lg text-sm outline-none transition-colors";
  const inputStyle = {
    background: "var(--bg-primary)",
    border: "1px solid var(--border)",
    color: "var(--text-primary)",
  };
  const labelClass = "block text-xs font-medium mb-1";
  const labelStyle = { color: "var(--text-secondary)" };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.35)" }}
    >
      <div
        className="rounded-2xl w-full max-w-lg p-6 shadow-xl"
        style={{
          background: "var(--bg-elevated)",
          border: "1px solid var(--border)",
          boxShadow: "var(--shadow-md)",
        }}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
            {task ? t.editTask : t.addTask}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md transition-colors hover:opacity-70"
            style={{ color: "var(--text-tertiary)", background: "var(--bg-hover)" }}
          >
            <X size={16} weight="bold" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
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
          <div className="grid grid-cols-2 gap-3">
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
                        ? STATUS_COLOR[s]
                        : { background: "var(--bg-primary)", color: "var(--text-tertiary)" }),
                      borderRight: i < arr.length - 1 ? "1px solid var(--border)" : "none",
                    }}
                  >
                    {{ todo: t.statusTodo, in_progress: t.statusInProgress, done: t.statusDone }[s]}
                  </button>
                ))}
              </div>
            </div>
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
                        ? PRIORITY_COLOR[p]
                        : { background: "var(--bg-primary)", color: "var(--text-tertiary)" }),
                      borderRight: i < arr.length - 1 ? "1px solid var(--border)" : "none",
                    }}
                  >
                    {{ high: t.priorityHigh, medium: t.priorityMedium, low: t.priorityLow }[p]}
                  </button>
                ))}
              </div>
            </div>
          </div>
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
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg text-sm font-medium"
              style={{ background: "var(--bg-hover)", color: "var(--text-primary)" }}
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded-lg text-sm font-medium disabled:opacity-50"
              style={{ background: "var(--accent)", color: "var(--text-on-accent)" }}
            >
              {submitting ? t.saving : t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
