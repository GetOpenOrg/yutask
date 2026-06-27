import { useState, useEffect, useCallback } from "react";
import { Sun, Moon, Monitor, Plus } from "@phosphor-icons/react";
import { useT } from "./i18n";
import { useTheme } from "./contexts/ThemeContext";
import { TaskToolbar } from "./components/TaskToolbar";
import { TaskTable } from "./components/TaskTable";
import { TaskDetailPanel } from "./components/TaskDetailPanel";
import { TaskFormModal } from "./components/TaskFormModal";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Pagination } from "./components/Pagination";
import * as api from "./api";
import type { Task, TaskPayload, ListParams, TaskPage } from "./types";

const DEFAULT_PARAMS: ListParams = { page: 1, page_size: 20 };

export default function App() {
  const { t, lang, setLang } = useT();
  const { theme, setTheme } = useTheme();
  const [page, setPage] = useState<TaskPage>({ items: [], total: 0, page: 1, page_size: 20 });
  const [params, setParams] = useState<ListParams>(DEFAULT_PARAMS);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.listTasks(params);
      const totalPages = Math.max(1, Math.ceil(result.total / (params.page_size ?? 20)));
      if (result.items.length === 0 && result.page > 1 && result.total > 0) {
        setParams((prev) => ({ ...prev, page: totalPages }));
        return;
      }
      setPage(result);
      setSelectedIds((prev) => {
        const visible = new Set(result.items.map((task) => task.id));
        return new Set([...prev].filter((id) => visible.has(id)));
      });
      // Keep detail panel in sync — refresh or close if task no longer visible
      setActiveTask((prev) =>
        prev ? (result.items.find((t) => t.id === prev.id) ?? null) : null
      );
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  const handleParamsChange = (p: ListParams) => {
    setParams(p);
    setSelectedIds(new Set());
  };

  const handleSortChange = (field: string) => {
    setParams((prev) => {
      if (prev.sort_by === field) {
        if (prev.sort_dir === "asc") return { ...prev, sort_dir: "desc", page: 1 };
        return { ...prev, sort_by: undefined, sort_dir: undefined, page: 1 };
      }
      return { ...prev, sort_by: field, sort_dir: "asc", page: 1 };
    });
  };

  const handleToggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleToggleAll = (ids: number[]) => {
    const allSelected = ids.every((id) => selectedIds.has(id));
    setSelectedIds(allSelected ? new Set() : new Set(ids));
  };

  // Toggle detail panel: click same row again to close
  const handleRowClick = (task: Task) => {
    setActiveTask((prev) => (prev?.id === task.id ? null : task));
  };

  const handleAdd = () => { setEditingTask(null); setModalOpen(true); };
  const handleEdit = (task: Task) => { setEditingTask(task); setModalOpen(true); };

  const handleFormSubmit = async (payload: TaskPayload) => {
    try {
      if (editingTask) {
        await api.updateTask(editingTask.id, payload);
      } else {
        await api.createTask(payload);
      }
      setModalOpen(false);
      fetchTasks();
    } catch (err) {
      console.error("Failed to save task:", err);
      alert(String(err));
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTask) return;
    try {
      await api.deleteTask(deletingTask.id);
      setDeletingTask(null);
      fetchTasks();
    } catch (err) {
      console.error("Failed to delete task:", err);
      alert(String(err));
    }
  };

  const handleBulkDeleteConfirm = async () => {
    try {
      await api.bulkDeleteTasks([...selectedIds]);
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
      fetchTasks();
    } catch (err) {
      console.error("Failed to bulk delete:", err);
      alert(String(err));
    }
  };

  const handlePageChange = (newPage: number, newPageSize: number) => {
    setParams((prev) => ({ ...prev, page: newPage, page_size: newPageSize }));
    setSelectedIds(new Set());
  };

  const THEME_ICONS = { light: Sun, dark: Moon, system: Monitor } as const;

  const themeSegment = (["light", "dark", "system"] as const).map((th) => {
    const Icon = THEME_ICONS[th];
    return (
      <button
        key={th}
        onClick={() => setTheme(th)}
        title={{ light: t.themeLight, dark: t.themeDark, system: t.themeSystem }[th]}
        className="px-2 py-1.5 transition-colors"
        style={{
          background: theme === th ? "var(--accent)" : "transparent",
          color: theme === th ? "var(--text-on-accent)" : "var(--text-secondary)",
        }}
      >
        <Icon size={15} weight={theme === th ? "fill" : "regular"} />
      </button>
    );
  });

  return (
    <div
      className="flex flex-col h-screen"
      style={{ background: "var(--bg-primary)" }}
    >
      {/* Header / title bar */}
      <header
        className="px-4 flex items-center gap-3 border-b"
        style={{
          height: "48px",
          background: "var(--bg-surface)",
          borderColor: "var(--border)",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        <h1 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {t.appTitle}
        </h1>
        <span className="text-xs" style={{ color: "var(--text-tertiary)" }}>
          {page.total}
        </span>

        <div className="ml-auto flex items-center gap-2">
          <div
            className="flex rounded-lg overflow-hidden"
            style={{ border: "1px solid var(--border)" }}
          >
            {themeSegment}
          </div>

          <button
            onClick={() => setLang(lang === "zh" ? "en" : "zh")}
            className="px-3 py-1 rounded-lg text-xs font-medium transition-colors"
            style={{
              background: "var(--bg-hover)",
              border: "1px solid var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            {lang === "zh" ? "EN" : "中文"}
          </button>

          <button
            onClick={handleAdd}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap"
            style={{ background: "var(--accent)", color: "var(--text-on-accent)" }}
          >
            <Plus size={14} weight="bold" />
            {t.addTask}
          </button>
        </div>
      </header>

      {/* Toolbar */}
      <TaskToolbar
        params={params}
        onChange={handleParamsChange}
        selectedCount={selectedIds.size}
        onBulkDelete={() => setBulkDeleteOpen(true)}
      />

      {/* Table + Detail panel side by side */}
      <div className="flex flex-1 min-h-0">
        <TaskTable
          tasks={page.items}
          params={params}
          selectedIds={selectedIds}
          activeTaskId={activeTask?.id}
          onSortChange={handleSortChange}
          onRowClick={handleRowClick}
          onToggleSelect={handleToggleSelect}
          onToggleAll={handleToggleAll}
          onEdit={handleEdit}
          onDelete={setDeletingTask}
          loading={loading}
        />
        <TaskDetailPanel
          task={activeTask}
          onClose={() => setActiveTask(null)}
          onEdit={handleEdit}
          onDelete={setDeletingTask}
        />
      </div>

      {/* Pagination */}
      <Pagination
        total={page.total}
        page={page.page}
        pageSize={page.page_size}
        onChange={handlePageChange}
      />

      {/* Modals */}
      <TaskFormModal
        open={modalOpen}
        task={editingTask}
        onSubmit={handleFormSubmit}
        onClose={() => setModalOpen(false)}
      />
      <ConfirmDialog
        open={!!deletingTask}
        title={t.deleteConfirmTitle}
        message={deletingTask ? t.deleteConfirmMsg(deletingTask.title) : ""}
        confirmLabel={t.deleteTask}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingTask(null)}
      />
      <ConfirmDialog
        open={bulkDeleteOpen}
        title={t.deleteConfirmTitle}
        message={t.bulkDeleteConfirmMsg(selectedIds.size)}
        confirmLabel={t.bulkDeleteBtn(selectedIds.size)}
        onConfirm={handleBulkDeleteConfirm}
        onCancel={() => setBulkDeleteOpen(false)}
      />
    </div>
  );
}
