export interface Task {
  id: number;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "done";
  priority: "low" | "medium" | "high";
  due_date: string | null;
  tags: string[];
  created_at: string;
  archived: boolean;
}

export interface TaskPayload {
  title: string;
  description: string;
  status: "todo" | "in_progress" | "done";
  priority: "low" | "medium" | "high";
  due_date: string | null;
  tags: string[];
}

export interface ListParams {
  search?: string;
  statuses?: string[];
  priorities?: string[];
  tags?: string[];
  sort_by?: string;
  sort_dir?: "asc" | "desc";
  page?: number;
  page_size?: number;
  show_archived?: boolean;
}

export interface TaskPage {
  items: Task[];
  total: number;
  page: number;
  page_size: number;
}

export interface TaskCounts {
  status: Record<string, number>;
  priority: Record<string, number>;
  archived_total: number;
}

export interface AppError {
  code: string;
  message: string;
}
