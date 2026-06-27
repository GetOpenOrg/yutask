import { useState, useEffect, FormEvent } from "react";
import { useT } from "../i18n";
import type { Task, TaskPayload } from "../types";

interface Props {
  open: boolean;
  task: Task | null;
  onSubmit: (payload: TaskPayload) => Promise<void>;
  onClose: () => void;
}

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
        <h2 className="text-base font-semibold mb-5" style={{ color: "var(--text-primary)" }}>
          {task ? t.editTask : t.addTask}
        </h2>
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
              <select
                className={inputClass}
                style={inputStyle}
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TaskPayload["status"] })}
              >
                <option value="todo">{t.statusTodo}</option>
                <option value="in_progress">{t.statusInProgress}</option>
                <option value="done">{t.statusDone}</option>
              </select>
            </div>
            <div>
              <label className={labelClass} style={labelStyle}>{t.fieldPriority}</label>
              <select
                className={inputClass}
                style={inputStyle}
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPayload["priority"] })}
              >
                <option value="high">{t.priorityHigh}</option>
                <option value="medium">{t.priorityMedium}</option>
                <option value="low">{t.priorityLow}</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass} style={labelStyle}>{t.fieldDueDate}</label>
            <input
              type="date"
              className={inputClass}
              style={inputStyle}
              value={form.due_date ?? ""}
              onChange={(e) => setForm({ ...form, due_date: e.target.value || null })}
            />
          </div>
          <div>
            <label className={labelClass} style={labelStyle}>{t.fieldTags}</label>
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
