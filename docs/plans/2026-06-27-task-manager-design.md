# Task Manager Desktop App — Design Spec

**Date:** 2026-06-27  
**Stack:** Tauri v2 + Rust + sqlx + SQLite + React 19 + TypeScript + Tailwind CSS

---

## 1. Overview

A desktop task management app built with Tauri v2. The Rust backend handles all database operations via sqlx (async, compile-time checked SQL), exposing four Tauri commands to the React frontend. The frontend renders a sortable, filterable table of tasks with full CRUD support via modal forms.

---

## 2. Architecture

```
┌─────────────────────────────────────────┐
│              React 前端 (Vite)           │
│                                         │
│  ┌──────────┐  ┌────────────────────┐   │
│  │TaskTable │  │TaskFormModal       │   │
│  │排序/筛选 │  │新建/编辑 Modal 弹窗 │   │
│  └──────────┘  └────────────────────┘   │
│         ↕ invoke()                      │
└─────────────────────────────────────────┘
              Tauri IPC Bridge
┌─────────────────────────────────────────┐
│              Rust 后端                  │
│                                         │
│  commands.rs  ←→  db.rs (sqlx Pool)     │
│  · list_tasks        · 初始化/迁移       │
│  · create_task       · 连接池管理        │
│  · update_task                           │
│  · delete_task                           │
│         ↕                               │
│       SQLite 文件（app data 目录）        │
└─────────────────────────────────────────┘
```

**Key decisions:**
- sqlx `SqlitePool` is injected as Tauri managed state via `app.manage()`
- Sorting, filtering, and search are handled in SQL (`WHERE` + `ORDER BY`), not in the frontend
- Tags are stored as a comma-separated string in SQLite; Rust serializes/deserializes to `Vec<String>`
- The SQLite file lives in the OS app data directory resolved at runtime

---

## 3. Data Model

### SQLite Schema

```sql
CREATE TABLE IF NOT EXISTS tasks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT    NOT NULL,
    description TEXT    NOT NULL DEFAULT '',
    status      TEXT    NOT NULL DEFAULT 'todo',     -- 'todo' | 'in_progress' | 'done'
    priority    TEXT    NOT NULL DEFAULT 'medium',   -- 'low' | 'medium' | 'high'
    due_date    TEXT,                                -- ISO 8601 date string, nullable
    tags        TEXT    NOT NULL DEFAULT '',         -- comma-separated, e.g. "work,urgent"
    created_at  TEXT    NOT NULL                     -- ISO 8601 timestamp
);
```

### Rust Structs

```rust
// DB row — derives sqlx::FromRow, tags as raw comma string
#[derive(Debug, sqlx::FromRow)]
pub struct TaskRow {
    pub id: i64,
    pub title: String,
    pub description: String,
    pub status: String,
    pub priority: String,
    pub due_date: Option<String>,
    pub tags: String,        // raw: "work,urgent"
    pub created_at: String,
}

// Serialized to frontend — tags converted to array
#[derive(Debug, Serialize)]
pub struct Task {
    pub id: i64,
    pub title: String,
    pub description: String,
    pub status: String,
    pub priority: String,
    pub due_date: Option<String>,
    pub tags: Vec<String>,   // ["work", "urgent"]
    pub created_at: String,
}

impl From<TaskRow> for Task {
    fn from(row: TaskRow) -> Self {
        Task {
            tags: row.tags.split(',').filter(|s| !s.is_empty())
                         .map(String::from).collect(),
            // ... other fields
        }
    }
}

// Frontend write payload
#[derive(Debug, Deserialize)]
pub struct TaskPayload {
    pub title: String,
    pub description: String,
    pub status: String,
    pub priority: String,
    pub due_date: Option<String>,
    pub tags: Vec<String>,   // joined to comma string before insert
}

// Query parameters for list_tasks
#[derive(Debug, Deserialize)]
pub struct ListParams {
    pub search: Option<String>,    // LIKE match on title + description
    pub status: Option<String>,
    pub priority: Option<String>,
    pub sort_by: Option<String>,   // "title" | "priority" | "due_date" | "created_at"
    pub sort_dir: Option<String>,  // "asc" | "desc"
}
```

---

## 4. Rust Backend

### File Structure

```
src-tauri/src/
├── main.rs       # entry point, unchanged
├── lib.rs        # Tauri Builder: register pool + commands
├── db.rs         # pool creation, schema migration
├── models.rs     # Task, TaskPayload, ListParams
└── commands.rs   # 4 async Tauri commands
```

### Cargo.toml Dependencies (additions)

```toml
sqlx = { version = "0.8", features = ["sqlite", "runtime-tokio", "chrono"] }
tokio = { version = "1", features = ["rt-multi-thread"] }
chrono = { version = "0.4", features = ["serde"] }
```

### Command Signatures

```rust
#[tauri::command]
async fn list_tasks(pool: State<'_, SqlitePool>, params: ListParams) -> Result<Vec<Task>, String>

#[tauri::command]
async fn create_task(pool: State<'_, SqlitePool>, payload: TaskPayload) -> Result<Task, String>

#[tauri::command]
async fn update_task(pool: State<'_, SqlitePool>, id: i64, payload: TaskPayload) -> Result<Task, String>

#[tauri::command]
async fn delete_task(pool: State<'_, SqlitePool>, id: i64) -> Result<(), String>
```

### Dynamic SQL Strategy (list_tasks)

- Use `sqlx::QueryBuilder` to build the WHERE clause conditionally
- `search` → `(title LIKE ? OR description LIKE ?)` with `%keyword%`
- `status` / `priority` → exact match conditions appended with `AND`
- `sort_by` is validated against a whitelist `["title", "priority", "due_date", "created_at"]` before being interpolated into `ORDER BY` (prevents SQL injection)
- `sort_dir` defaults to `"asc"` if absent or invalid

---

## 5. Frontend

### File Structure

```
src/
├── main.tsx
├── App.tsx                 # root, holds all state
├── types.ts                # Task, TaskPayload, ListParams TypeScript types
├── api.ts                  # wraps all invoke() calls
└── components/
    ├── TaskTable.tsx       # table with clickable sort headers
    ├── TaskToolbar.tsx     # search input + status/priority dropdowns
    ├── TaskFormModal.tsx   # controlled form for create/edit
    └── ConfirmDialog.tsx   # delete confirmation dialog
```

### State (in App.tsx)

| State | Type | Purpose |
|---|---|---|
| `tasks` | `Task[]` | current table data |
| `listParams` | `ListParams` | search/filter/sort state |
| `editingTask` | `Task \| null` | null = new, Task = edit |
| `modalOpen` | `boolean` | form modal visibility |
| `loading` | `boolean` | loading indicator |

### Data Flow

1. Any `listParams` change → `useEffect` fires → `api.listTasks(listParams)` → update `tasks`
2. Column header click → toggle `sort_by` / flip `sort_dir` → triggers step 1
3. Toolbar input change → update `search`, `status`, or `priority` in `listParams` → triggers step 1
4. Create/Edit submit → `api.createTask` or `api.updateTask` → close modal → refresh list
5. Delete → `ConfirmDialog` → `api.deleteTask` → refresh list

### Table Columns

| Column | Sortable | Notes |
|---|---|---|
| 标题 | ✓ | |
| 描述 | — | truncated to 1 line |
| 状态 | — | colored badge: todo/in_progress/done |
| 优先级 | ✓ | colored tag: low/medium/high |
| 截止日期 | ✓ | formatted date, empty if null |
| 标签 | — | pill chips |
| 创建时间 | ✓ | formatted datetime |
| 操作 | — | Edit + Delete buttons |

---

## 6. Error Handling

- All Tauri commands return `Result<T, String>`; errors are mapped to human-readable strings in Rust
- Frontend `api.ts` wraps `invoke()` in try/catch and surfaces errors via a toast or inline error message
- Invalid `sort_by` values are silently defaulted to `created_at` in the backend whitelist check

---

## 7. Out of Scope

- Authentication / multi-user
- Task subtasks or dependencies
- File attachments
- Data export/import
- Undo/redo
