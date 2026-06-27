import { useState, useEffect, useCallback } from "react";
import { useT } from "./i18n";
import { TaskToolbar } from "./components/TaskToolbar";
import { TaskTable } from "./components/TaskTable";
import { TaskFormModal } from "./components/TaskFormModal";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Pagination } from "./components/Pagination";
import * as api from "./api";
import type { Task, TaskPayload, ListParams, TaskPage } from "./types";

const DEFAULT_PARAMS: ListParams = { page: 1, page_size: 20 };

export default function App() {
  const { t } = useT();
  const [page, setPage] = useState<TaskPage>({ items: [], total: 0, page: 1, page_size: 20 });
  const [params, setParams] = useState<ListParams>(DEFAULT_PARAMS);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.listTasks(params);
      // Correct out-of-range page (e.g., after deleting last item on last page)
      const totalPages = Math.max(1, Math.ceil(result.total / (params.page_size ?? 20)));
      if (result.items.length === 0 && result.page > 1 && result.total > 0) {
        setParams((prev) => ({ ...prev, page: totalPages }));
        return;
      }
      setPage(result);
      // Deselect rows that are no longer in the current page
      setSelectedIds((prev) => {
        const visible = new Set(result.items.map((t) => t.id));
        return new Set([...prev].filter((id) => visible.has(id)));
      });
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
        // Cycle: asc → desc → remove sort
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

  return (
    <div
      className="flex flex-col h-screen"
      style={{ background: "var(--bg-primary)" }}
    >
      {/* Window title bar */}
      <header
        className="px-5 py-3 flex items-center border-b"
        style={{
          background: "var(--bg-surface)",
          borderColor: "var(--border)",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        <h1 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {t.appTitle}
        </h1>
        <span className="ml-3 text-xs" style={{ color: "var(--text-tertiary)" }}>
          {page.total} items
        </span>
      </header>

      {/* Toolbar */}
      <TaskToolbar
        params={params}
        onChange={handleParamsChange}
        selectedCount={selectedIds.size}
        onBulkDelete={() => setBulkDeleteOpen(true)}
        onAdd={handleAdd}
      />

      {/* Table */}
      <TaskTable
        tasks={page.items}
        params={params}
        selectedIds={selectedIds}
        onSortChange={handleSortChange}
        onToggleSelect={handleToggleSelect}
        onToggleAll={handleToggleAll}
        onEdit={handleEdit}
        onDelete={setDeletingTask}
        loading={loading}
      />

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
