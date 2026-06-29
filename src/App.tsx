import { useState, useEffect, useCallback } from "react";
import { check } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Sun, Moon, Monitor } from "@phosphor-icons/react";
import { load } from "@tauri-apps/plugin-store";
import { useT } from "./i18n";
import { useTheme } from "./contexts/ThemeContext";
import { useToast } from "./components/Toast";
import { TaskToolbar } from "./components/TaskToolbar";
import { TaskTable } from "./components/TaskTable";
import { TaskDetailPanel } from "./components/TaskDetailPanel";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Pagination } from "./components/Pagination";
import * as api from "./api";
import type { Task, TaskCounts, TaskPayload, ListParams, TaskPage } from "./types";

const DEFAULT_PARAMS: ListParams = { page: 1, page_size: 20 };

const THEME_CYCLE = ["light", "dark", "system"] as const;
const THEME_ICONS = { light: Sun, dark: Moon, system: Monitor } as const;
const THEME_NEXT_LABEL = { light: "dark", dark: "system", system: "light" } as const;

export default function App() {
  const { t, lang, setLang } = useT();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const [page, setPage] = useState<TaskPage>({ items: [], total: 0, page: 1, page_size: 20 });
  const [params, setParams] = useState<ListParams>(DEFAULT_PARAMS);
  const [loading, setLoading] = useState(false);
  const [counts, setCounts] = useState<TaskCounts>({ status: {}, priority: {}, archived_total: 0 });
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [panelMode, setPanelMode] = useState<"view" | "edit">("view");
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<Set<number>>(new Set());
  const [showArchived, setShowArchived] = useState(false);
  const [closeToTray, setCloseToTray] = useState(true);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const [result, taskCounts] = await Promise.all([
        api.listTasks(params),
        api.getTaskCounts(params.search),
      ]);
      setCounts(taskCounts);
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
      setActiveTask((prev) =>
        prev ? (result.items.find((t) => t.id === prev.id) ?? null) : null
      );
      api.syncTray().catch(() => {});
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  useEffect(() => {
    const initSettings = async () => {
      const store = await load("settings.json", { defaults: {}, autoSave: true });
      const closeTray = (await store.get<boolean>("close_to_tray")) ?? true;
      const notifyEnabled = (await store.get<boolean>("notifications_enabled")) ?? true;
      const daysAhead = (await store.get<number>("notifications_days_ahead")) ?? 1;
      setCloseToTray(closeTray);
      if (notifyEnabled) {
        api.sendDueNotifications(daysAhead).catch(() => {});
      }
    };
    initSettings().catch(() => {});
  }, []);

  // On mount, restore sort/page_size preferences from ui.json store
  useEffect(() => {
    const initUiParams = async () => {
      try {
        const store = await load("ui.json", { defaults: {}, autoSave: true });
        const sortBy = (await store.get<string>("sort_by")) ?? undefined;
        const sortDir = (await store.get<string>("sort_dir")) ?? undefined;
        const pageSize = (await store.get<number>("page_size")) ?? undefined;
        if (sortBy !== undefined || sortDir !== undefined || pageSize !== undefined) {
          setParams((prev) => ({
            ...prev,
            sort_by: sortBy ?? prev.sort_by,
            sort_dir: (sortDir ?? prev.sort_dir) as "asc" | "desc" | undefined,
            page_size: pageSize ?? prev.page_size,
          }));
        }
      } catch {}
    };
    initUiParams().catch(() => {});
  }, []);

  // 启动时检查更新（网络错误静默忽略）
  useEffect(() => {
    check().then(async (update) => {
      if (!update) return;
      const yes = confirm(`发现新版本 ${update.version}，是否立即更新？`);
      if (yes) {
        await update.downloadAndInstall();
        await relaunch();
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const unlisten = listen("tray-new-task", () => {
      setActiveTask(null);
      setPanelMode("edit");
    });
    return () => { unlisten.then(f => f()); };
  }, []);

  useEffect(() => {
    const unlisten = listen<{ close_to_tray: boolean }>("settings-changed", (e) => {
      setCloseToTray(e.payload.close_to_tray);
    });
    return () => { unlisten.then((f) => f()); };
  }, []);

  useEffect(() => {
    if (!closeToTray) return;
    const win = getCurrentWindow();
    let cleanup: (() => void) | undefined;
    win.onCloseRequested(async (event) => {
      event.preventDefault();
      await win.hide();
    }).then((f) => { cleanup = f; });
    return () => { cleanup?.(); };
  }, [closeToTray]);

  const handleParamsChange = (p: ListParams) => {
    setParams(p);
    setSelectedIds(new Set());
  };

  const handleSortChange = (field: string) => {
    setParams((prev) => {
      let next: ListParams;
      if (prev.sort_by === field) {
        if (prev.sort_dir === "asc") {
          next = { ...prev, sort_dir: "desc", page: 1 };
        } else {
          next = { ...prev, sort_by: undefined, sort_dir: undefined, page: 1 };
        }
      } else {
        next = { ...prev, sort_by: field, sort_dir: "asc", page: 1 };
      }
      load("ui.json", { defaults: {}, autoSave: true })
        .then(async (store) => {
          if (next.sort_by !== undefined) await store.set("sort_by", next.sort_by);
          else await store.delete("sort_by");
          if (next.sort_dir !== undefined) await store.set("sort_dir", next.sort_dir);
          else await store.delete("sort_dir");
        })
        .catch(() => {});
      return next;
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

  const handleRowClick = (task: Task) => {
    setActiveTask((prev) => (prev?.id === task.id ? null : task));
    setPanelMode("view");
  };

  const handleTagClick = (tag: string) => {
    setParams((prev) => {
      const current = prev.tags ?? [];
      const next = current.includes(tag)
        ? current.filter((t) => t !== tag)
        : [...current, tag];
      return { ...prev, tags: next.length ? next : undefined, page: 1 };
    });
    setSelectedIds(new Set());
  };

  const handleTagRemove = (tag: string) => handleTagClick(tag);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;

      if (e.key === "Escape") {
        if (panelMode === "edit") {
          if (activeTask) {
            // editing existing task — go back to view
            setPanelMode("view");
          } else {
            // creating new task — close panel
            setPanelMode("view");
          }
          return;
        }
        if (activeTask) { setActiveTask(null); return; }
        return;
      }
      if (inInput) return;
      if ((e.key === "n" || e.key === "N") && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setActiveTask(null);
        setPanelMode("edit");
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        document.querySelector<HTMLInputElement>("input[type='search']")?.focus();
        return;
      }
      if ((e.key === "," || e.key === "，") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        api.openSettingsWindow().catch(() => {});
        return;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelMode, activeTask]);

  const handleAdd = () => { setActiveTask(null); setPanelMode("edit"); };
  const handleEdit = (task: Task) => { setActiveTask(task); setPanelMode("edit"); };

  const handlePanelSave = async (payload: TaskPayload) => {
    try {
      if (activeTask) {
        await api.updateTask(activeTask.id, payload);
      } else {
        await api.createTask(payload);
      }
      showToast(t.save + " ✓", "success");
      fetchTasks();
      setPanelMode("view");
      // if new task: activeTask stays null → panelOpen becomes false → panel closes
    } catch (err) {
      console.error("Failed to save task:", err);
      showToast(api.getErrorMessage(err), "error");
    }
  };

  const handleDeleteConfirm = () => {
    if (!deletingTask) return;
    const task = deletingTask;
    setDeletingTask(null);

    // Optimistically hide the task from the list
    setPendingDeleteIds(prev => new Set([...prev, task.id]));
    if (activeTask?.id === task.id) setActiveTask(null);

    let cancelled = false;
    const timeoutId = setTimeout(async () => {
      if (cancelled) return;
      setPendingDeleteIds(prev => { const next = new Set(prev); next.delete(task.id); return next; });
      try {
        await api.deleteTask(task.id);
        fetchTasks();
      } catch (err) {
        showToast(api.getErrorMessage(err), "error");
      }
    }, 10000);

    showToast(
      `「${task.title}」已删除`,
      "success",
      {
        duration: 10000,
        action: {
          label: "撤销",
          onClick: () => {
            cancelled = true;
            clearTimeout(timeoutId);
            setPendingDeleteIds(prev => { const next = new Set(prev); next.delete(task.id); return next; });
          },
        },
      }
    );
  };

  const handleBulkDeleteConfirm = async () => {
    try {
      await api.bulkDeleteTasks([...selectedIds]);
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
      showToast(t.deleteTask + " ✓", "success");
      fetchTasks();
    } catch (err) {
      console.error("Failed to bulk delete:", err);
      showToast(api.getErrorMessage(err), "error");
    }
  };

  const handleArchive = async (task: Task) => {
    try {
      await api.archiveTask(task.id);
      if (activeTask?.id === task.id) setActiveTask(null);
      showToast(`「${task.title}」已归档`, "success");
      fetchTasks();
    } catch (err) {
      showToast(api.getErrorMessage(err), "error");
    }
  };

  const handleUnarchive = async (task: Task) => {
    try {
      await api.unarchiveTask(task.id);
      showToast(`「${task.title}」已取消归档`, "success");
      fetchTasks();
    } catch (err) {
      showToast(api.getErrorMessage(err), "error");
    }
  };

  const handleToggleArchived = () => {
    setShowArchived(prev => {
      const next = !prev;
      setParams(p => ({ ...p, show_archived: next || undefined, page: 1 }));
      return next;
    });
  };

  const handleBulkArchive = async () => {
    if (selectedIds.size === 0) return;
    try {
      await api.bulkArchiveTasks([...selectedIds]);
      showToast(`已批量归档 ${selectedIds.size} 条任务`, "success");
      setSelectedIds(new Set());
      fetchTasks();
    } catch (err) {
      showToast(api.getErrorMessage(err), "error");
    }
  };

  const handleBulkUnarchive = async () => {
    if (selectedIds.size === 0) return;
    try {
      await api.bulkUnarchiveTasks([...selectedIds]);
      showToast(`已取消归档 ${selectedIds.size} 条任务`, "success");
      setSelectedIds(new Set());
      fetchTasks();
    } catch (err) {
      showToast(api.getErrorMessage(err), "error");
    }
  };

  const handleBulkStatusChange = async (status: string) => {
    if (selectedIds.size === 0) return;
    try {
      await api.bulkUpdateStatus([...selectedIds], status);
      showToast(`已批量更新状态 ✓`, "success");
      setSelectedIds(new Set());
      fetchTasks();
    } catch (err) {
      showToast(api.getErrorMessage(err), "error");
    }
  };

  const handlePageChange = (newPage: number, newPageSize: number) => {
    load("ui.json", { defaults: {}, autoSave: true })
      .then((store) => store.set("page_size", newPageSize))
      .catch(() => {});
    setParams((prev) => ({ ...prev, page: newPage, page_size: newPageSize }));
    setSelectedIds(new Set());
  };

  const handleThemeCycle = () => {
    const idx = THEME_CYCLE.indexOf(theme);
    setTheme(THEME_CYCLE[(idx + 1) % THEME_CYCLE.length]);
  };

  const ThemeIcon = THEME_ICONS[theme];
  const themeLabels = { light: t.themeLight, dark: t.themeDark, system: t.themeSystem };

  return (
    <div className="flex flex-col h-screen" style={{ background: "var(--bg-primary)" }}>

      {/* Custom title bar — draggable, overlays macOS traffic lights */}
      <header
        data-tauri-drag-region
        className="relative border-b shrink-0"
        style={{
          height: "36px",
          background: "var(--bg-surface)",
          borderColor: "var(--border)",
          boxShadow: "var(--shadow-sm)",
          userSelect: "none",
        }}
      >
        {/* 居中标题 */}
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          style={{ zIndex: 0 }}
        >
          <span style={{ fontSize: "13px", fontWeight: 500, color: "var(--text-secondary)" }}>
            Yu Task
          </span>
        </div>

        {/* Right controls — compact */}
        <div
          className="absolute right-2 inset-y-0 flex items-center gap-1"
          style={{ zIndex: 1 }}
        >
          <button
            onClick={handleThemeCycle}
            title={`${themeLabels[theme]} → ${themeLabels[THEME_NEXT_LABEL[theme]]}`}
            className="flex items-center justify-center rounded transition-colors"
            style={{
              width: "24px",
              height: "22px",
              background: "var(--bg-hover)",
              border: "1px solid var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            <ThemeIcon size={12} weight="fill" />
          </button>

          <button
            onClick={() => setLang(lang === "zh" ? "en" : "zh")}
            className="flex items-center justify-center rounded text-xs font-medium transition-colors"
            style={{
              height: "22px",
              padding: "0 6px",
              background: "var(--bg-hover)",
              border: "1px solid var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            {lang === "zh" ? "EN" : "中文"}
          </button>
        </div>
      </header>

      {/* Toolbar: search + filter chips + new task, all in one row */}
      <TaskToolbar
        params={params}
        onChange={handleParamsChange}
        selectedCount={selectedIds.size}
        counts={counts}
        onBulkDelete={() => setBulkDeleteOpen(true)}
        onBulkStatusChange={handleBulkStatusChange}
        onBulkArchive={handleBulkArchive}
        onBulkUnarchive={handleBulkUnarchive}
        onAdd={handleAdd}
        selectedTags={params.tags}
        onTagRemove={handleTagRemove}
        showArchived={showArchived}
        onToggleArchived={handleToggleArchived}
      />

      {/* Table + Detail panel side by side */}
      <div className="flex flex-1 min-h-0">
        <TaskTable
          tasks={page.items.filter(t => !pendingDeleteIds.has(t.id))}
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
          onTagClick={handleTagClick}
          onNewTask={handleAdd}
        />
        <TaskDetailPanel
          task={activeTask}
          mode={panelMode}
          open={activeTask !== null || panelMode === "edit"}
          onClose={() => { setActiveTask(null); setPanelMode("view"); }}
          onSave={handlePanelSave}
          onModeChange={setPanelMode}
          onDelete={setDeletingTask}
          onTagClick={handleTagClick}
          onArchive={handleArchive}
          onUnarchive={handleUnarchive}
        />
      </div>

      {/* Pagination — left side shows total count */}
      <Pagination
        total={page.total}
        page={page.page}
        pageSize={page.page_size}
        onChange={handlePageChange}
      />

      {/* Dialogs */}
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
