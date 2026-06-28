import { invoke } from "@tauri-apps/api/core";
import type { Task, TaskCounts, TaskPayload, ListParams, TaskPage } from "./types";

export function getErrorMessage(err: unknown): string {
  if (err !== null && typeof err === "object" && "message" in err) {
    return (err as { message: string }).message;
  }
  return String(err);
}

export const listTasks = (params: ListParams): Promise<TaskPage> =>
  invoke("list_tasks", { params });

export const createTask = (payload: TaskPayload): Promise<Task> =>
  invoke("create_task", { payload });

export const updateTask = (id: number, payload: TaskPayload): Promise<Task> =>
  invoke("update_task", { id, payload });

export const deleteTask = (id: number): Promise<void> =>
  invoke("delete_task", { id });

export const bulkDeleteTasks = (ids: number[]): Promise<void> =>
  invoke("bulk_delete_tasks", { ids });

export const getTaskCounts = (search?: string): Promise<TaskCounts> =>
  invoke("get_task_counts", { search: search ?? null });

export const bulkUpdateStatus = (ids: number[], status: string): Promise<void> =>
  invoke("bulk_update_status", { ids, status });

export const bulkArchiveTasks = (ids: number[]): Promise<void> =>
  invoke("bulk_archive_tasks", { ids });

export const bulkUnarchiveTasks = (ids: number[]): Promise<void> =>
  invoke("bulk_unarchive_tasks", { ids });

export const archiveTask = (id: number): Promise<void> =>
  invoke("archive_task", { id });

export const unarchiveTask = (id: number): Promise<void> =>
  invoke("unarchive_task", { id });

export const syncTray = (): Promise<void> =>
  invoke("sync_tray");

export const sendDueNotifications = (daysAhead?: number): Promise<void> =>
  invoke("send_due_notifications", { daysAhead: daysAhead ?? 1 });

export const openSettingsWindow = (): Promise<void> =>
  invoke("open_settings_window");
