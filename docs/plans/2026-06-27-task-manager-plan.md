# Task Manager Desktop App — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a macOS-style desktop task management app with Tauri v2 + Rust/sqlx + React 19 + Tailwind CSS v4 — full CRUD, real-time filters, 3-state column sort, row multi-select, pagination, window state persistence, light/dark/system theme, and Chinese/English i18n.

**Architecture:** Rust backend exposes four async Tauri commands backed by an sqlx SQLitePool injected as managed state; list_tasks accepts paginated, filtered, sorted params and returns a TaskPage with total count. The React frontend manages all UI state locally in App.tsx and calls commands via a typed api.ts wrapper.

**Tech Stack:** Tauri v2, Rust 2021, sqlx 0.8 (sqlite + runtime-tokio + chrono), tauri-plugin-window-state 2, React 19, TypeScript 5.8, Vite 7, Tailwind CSS v4 (@tailwindcss/vite)

## Global Constraints

- Rust identifiers and code in English; Chinese/English UI text served via the i18n system only
- All Tauri commands return `Result<T, String>` — map sqlx errors with `.map_err(|e| e.to_string())`
- sqlx: use runtime queries (`sqlx::query_as::<_, Row>(&sql)`) — no compile-time macros to avoid offline DB requirement
- sort_by column names MUST pass a whitelist check before string-interpolation into SQL
- Window default: 1200 × 750, min: 900 × 580
- Page size options: 20 / 50 / 100; default 20
- Sort cycle per column: none → asc → desc → none; clicking a new column resets to asc
- Theme options: "light" | "dark" | "system"; persisted in localStorage key `theme`
- Language options: "zh" | "en"; persisted in localStorage key `lang`

---

## File Map

```
src-tauri/
  Cargo.toml                      modify: add sqlx, chrono, window-state
  tauri.conf.json                 modify: window size, title
  capabilities/default.json       modify: add window-state:default
  src/
    main.rs                       unchanged
    lib.rs                        modify: setup pool + plugins + commands
    models.rs                     create: TaskRow, Task, TaskPayload, ListParams, TaskPage
    db.rs                         create: create_pool(), migrate()
    commands.rs                   create: list_tasks, create_task, update_task, delete_task

src/
  App.css                         replace: Tailwind import + CSS vars (light/dark tokens)
  main.tsx                        unchanged (already imports App.css via App.tsx)
  App.tsx                         full rewrite: root component with all state
  types.ts                        create: TypeScript mirrors of Rust types
  api.ts                          create: invoke() wrappers
  i18n/
    en.ts                         create: English strings
    zh.ts                         create: Chinese strings
    index.ts                      create: useT() hook + LangContext
  contexts/
    ThemeContext.tsx               create: useTheme() hook, applies .dark class to <html>
  components/
    TaskToolbar.tsx               create: search + multi-select filters + bulk-delete bar
    TaskTable.tsx                 create: sortable table with row checkboxes + ops column
    TaskFormModal.tsx             create: create/edit form modal
    ConfirmDialog.tsx             create: generic yes/no dialog
    Pagination.tsx                create: page selector + page size selector
```

---

## Task 1: Add dependencies

**Files:**
- Modify: `src-tauri/Cargo.toml`
- Modify: `src-tauri/tauri.conf.json`
- Modify: `src-tauri/capabilities/default.json`

**Interfaces:**
- Produces: compiled Rust crate that can import sqlx, chrono, tauri_plugin_window_state

- [ ] **Step 1: Update Cargo.toml**

Replace the `[dependencies]` section:

```toml
[dependencies]
tauri = { version = "2", features = [] }
tauri-plugin-opener = "2"
tauri-plugin-window-state = "2"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
sqlx = { version = "0.8", features = ["sqlite", "runtime-tokio", "chrono"] }
chrono = { version = "0.4", features = ["serde"] }
```

- [ ] **Step 2: Update tauri.conf.json — window size and title**

Replace the `"windows"` array inside `"app"`:

```json
"windows": [
  {
    "title": "Task Manager",
    "width": 1200,
    "height": 750,
    "minWidth": 900,
    "minHeight": 580,
    "center": true
  }
]
```

- [ ] **Step 3: Add window-state capability**

In `src-tauri/capabilities/default.json`, add `"window-state:default"` to the permissions array:

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "Capability for the main window",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "opener:default",
    "window-state:default"
  ]
}
```

- [ ] **Step 4: Verify Rust dependency resolution**

```bash
cd src-tauri && cargo check 2>&1 | tail -5
```

Expected: finishes with `Finished` or only warnings, no errors. (First run will download crates — can take 1–2 min.)

---

## Task 2: Rust data models

**Files:**
- Create: `src-tauri/src/models.rs`

**Interfaces:**
- Produces: `TaskRow`, `Task`, `TaskPayload`, `ListParams`, `TaskPage` — used by db.rs and commands.rs

- [ ] **Step 1: Create models.rs**

```rust
use serde::{Deserialize, Serialize};

/// Raw SQLite row — never leaves the backend
#[derive(Debug, sqlx::FromRow)]
pub struct TaskRow {
    pub id: i64,
    pub title: String,
    pub description: String,
    pub status: String,
    pub priority: String,
    pub due_date: Option<String>,
    pub tags: String, // comma-separated "work,urgent"
    pub created_at: String,
}

/// Serialized to frontend — tags as Vec
#[derive(Debug, Serialize, Clone)]
pub struct Task {
    pub id: i64,
    pub title: String,
    pub description: String,
    pub status: String,
    pub priority: String,
    pub due_date: Option<String>,
    pub tags: Vec<String>,
    pub created_at: String,
}

impl From<TaskRow> for Task {
    fn from(row: TaskRow) -> Self {
        Task {
            id: row.id,
            title: row.title,
            description: row.description,
            status: row.status,
            priority: row.priority,
            due_date: row.due_date,
            tags: row
                .tags
                .split(',')
                .filter(|s| !s.is_empty())
                .map(String::from)
                .collect(),
            created_at: row.created_at,
        }
    }
}

/// Deserialized from frontend for create/update
#[derive(Debug, Deserialize)]
pub struct TaskPayload {
    pub title: String,
    pub description: String,
    pub status: String,   // "todo" | "in_progress" | "done"
    pub priority: String, // "low" | "medium" | "high"
    pub due_date: Option<String>,
    pub tags: Vec<String>,
}

/// Query parameters for list_tasks
#[derive(Debug, Deserialize)]
pub struct ListParams {
    pub search: Option<String>,
    pub statuses: Option<Vec<String>>,   // multi-select
    pub priorities: Option<Vec<String>>, // multi-select
    pub sort_by: Option<String>,         // "title"|"priority"|"due_date"|"created_at"
    pub sort_dir: Option<String>,        // "asc"|"desc"; None = no explicit sort
    pub page: Option<i64>,               // 1-based; default 1
    pub page_size: Option<i64>,          // default 20
}

/// Paginated response sent to frontend
#[derive(Debug, Serialize)]
pub struct TaskPage {
    pub items: Vec<Task>,
    pub total: i64,
    pub page: i64,
    pub page_size: i64,
}
```

- [ ] **Step 2: Declare module in lib.rs**

Add `mod models;` as the first line of `src-tauri/src/lib.rs` (keep the rest unchanged for now):

```rust
mod models;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- [ ] **Step 3: Verify**

```bash
cd src-tauri && cargo check 2>&1 | grep -E "^error"
```

Expected: no output (no errors).

---

## Task 3: Rust database layer

**Files:**
- Create: `src-tauri/src/db.rs`
- Modify: `src-tauri/src/lib.rs` (add `mod db;`)

**Interfaces:**
- Consumes: nothing (standalone)
- Produces: `pub async fn create_pool(path: &str) -> Result<sqlx::SqlitePool, sqlx::Error>`

- [ ] **Step 1: Create db.rs**

```rust
use sqlx::{
    sqlite::{SqliteConnectOptions, SqlitePoolOptions},
    SqlitePool,
};
use std::{fs, path::Path, str::FromStr};

pub async fn create_pool(db_path: &str) -> Result<SqlitePool, sqlx::Error> {
    if let Some(parent) = Path::new(db_path).parent() {
        fs::create_dir_all(parent).ok();
    }

    let opts = SqliteConnectOptions::from_str(&format!("sqlite://{}", db_path))?
        .create_if_missing(true);

    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .connect_with(opts)
        .await?;

    migrate(&pool).await?;
    Ok(pool)
}

async fn migrate(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    sqlx::query(
        "CREATE TABLE IF NOT EXISTS tasks (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            title       TEXT    NOT NULL,
            description TEXT    NOT NULL DEFAULT '',
            status      TEXT    NOT NULL DEFAULT 'todo',
            priority    TEXT    NOT NULL DEFAULT 'medium',
            due_date    TEXT,
            tags        TEXT    NOT NULL DEFAULT '',
            created_at  TEXT    NOT NULL
        )",
    )
    .execute(pool)
    .await?;
    Ok(())
}
```

- [ ] **Step 2: Add `mod db;` to lib.rs**

```rust
mod db;
mod models;
// ... rest unchanged
```

- [ ] **Step 3: Verify**

```bash
cd src-tauri && cargo check 2>&1 | grep -E "^error"
```

Expected: no output.

---

## Task 4: Rust commands

**Files:**
- Create: `src-tauri/src/commands.rs`
- Modify: `src-tauri/src/lib.rs` (add `mod commands;`)

**Interfaces:**
- Consumes: `models::{Task, TaskRow, TaskPayload, ListParams, TaskPage}`, `sqlx::SqlitePool`
- Produces: four public async fns registered as Tauri commands

- [ ] **Step 1: Create commands.rs**

```rust
use crate::models::{ListParams, Task, TaskPage, TaskPayload, TaskRow};
use chrono::Utc;
use sqlx::SqlitePool;
use tauri::State;

const SORT_WHITELIST: &[&str] = &["title", "priority", "due_date", "created_at"];

#[tauri::command]
pub async fn list_tasks(
    pool: State<'_, SqlitePool>,
    params: ListParams,
) -> Result<TaskPage, String> {
    let page = params.page.unwrap_or(1).max(1);
    let page_size = params.page_size.unwrap_or(20).clamp(1, 200);
    let offset = (page - 1) * page_size;

    // Build WHERE clause
    let mut conds: Vec<String> = Vec::new();
    let mut bind_values: Vec<String> = Vec::new();

    if let Some(ref s) = params.search {
        conds.push("(title LIKE ? OR description LIKE ?)".to_string());
        let pattern = format!("%{}%", s);
        bind_values.push(pattern.clone());
        bind_values.push(pattern);
    }

    if let Some(ref statuses) = params.statuses {
        if !statuses.is_empty() {
            let placeholders = statuses.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
            conds.push(format!("status IN ({})", placeholders));
            bind_values.extend(statuses.iter().cloned());
        }
    }

    if let Some(ref priorities) = params.priorities {
        if !priorities.is_empty() {
            let placeholders = priorities.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
            conds.push(format!("priority IN ({})", placeholders));
            bind_values.extend(priorities.iter().cloned());
        }
    }

    let where_clause = if conds.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", conds.join(" AND "))
    };

    // ORDER BY — whitelist guards against injection
    let order_clause = match (
        params.sort_by.as_deref(),
        params.sort_dir.as_deref(),
    ) {
        (Some(col), Some(dir)) if SORT_WHITELIST.contains(&col) => {
            let direction = if dir == "desc" { "DESC" } else { "ASC" };
            format!("ORDER BY {} {}", col, direction)
        }
        _ => "ORDER BY created_at DESC".to_string(),
    };

    // Count total
    let count_sql = format!("SELECT COUNT(*) FROM tasks {}", where_clause);
    let mut count_q = sqlx::query_scalar::<_, i64>(&count_sql);
    for v in &bind_values {
        count_q = count_q.bind(v.as_str());
    }
    let total: i64 = count_q
        .fetch_one(pool.inner())
        .await
        .map_err(|e| e.to_string())?;

    // Fetch page
    let data_sql = format!(
        "SELECT * FROM tasks {} {} LIMIT ? OFFSET ?",
        where_clause, order_clause
    );
    let mut data_q = sqlx::query_as::<_, TaskRow>(&data_sql);
    for v in &bind_values {
        data_q = data_q.bind(v.as_str());
    }
    data_q = data_q.bind(page_size).bind(offset);

    let rows = data_q
        .fetch_all(pool.inner())
        .await
        .map_err(|e| e.to_string())?;

    Ok(TaskPage {
        items: rows.into_iter().map(Task::from).collect(),
        total,
        page,
        page_size,
    })
}

#[tauri::command]
pub async fn create_task(
    pool: State<'_, SqlitePool>,
    payload: TaskPayload,
) -> Result<Task, String> {
    let tags = payload.tags.join(",");
    let created_at = Utc::now().to_rfc3339();

    let id = sqlx::query(
        "INSERT INTO tasks (title, description, status, priority, due_date, tags, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&payload.title)
    .bind(&payload.description)
    .bind(&payload.status)
    .bind(&payload.priority)
    .bind(&payload.due_date)
    .bind(&tags)
    .bind(&created_at)
    .execute(pool.inner())
    .await
    .map_err(|e| e.to_string())?
    .last_insert_rowid();

    let row = sqlx::query_as::<_, TaskRow>("SELECT * FROM tasks WHERE id = ?")
        .bind(id)
        .fetch_one(pool.inner())
        .await
        .map_err(|e| e.to_string())?;

    Ok(Task::from(row))
}

#[tauri::command]
pub async fn update_task(
    pool: State<'_, SqlitePool>,
    id: i64,
    payload: TaskPayload,
) -> Result<Task, String> {
    let tags = payload.tags.join(",");

    sqlx::query(
        "UPDATE tasks
         SET title=?, description=?, status=?, priority=?, due_date=?, tags=?
         WHERE id=?",
    )
    .bind(&payload.title)
    .bind(&payload.description)
    .bind(&payload.status)
    .bind(&payload.priority)
    .bind(&payload.due_date)
    .bind(&tags)
    .bind(id)
    .execute(pool.inner())
    .await
    .map_err(|e| e.to_string())?;

    let row = sqlx::query_as::<_, TaskRow>("SELECT * FROM tasks WHERE id = ?")
        .bind(id)
        .fetch_one(pool.inner())
        .await
        .map_err(|e| e.to_string())?;

    Ok(Task::from(row))
}

#[tauri::command]
pub async fn delete_task(pool: State<'_, SqlitePool>, id: i64) -> Result<(), String> {
    sqlx::query("DELETE FROM tasks WHERE id=?")
        .bind(id)
        .execute(pool.inner())
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn bulk_delete_tasks(
    pool: State<'_, SqlitePool>,
    ids: Vec<i64>,
) -> Result<(), String> {
    if ids.is_empty() {
        return Ok(());
    }
    let placeholders = ids.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
    let sql = format!("DELETE FROM tasks WHERE id IN ({})", placeholders);
    let mut q = sqlx::query(&sql);
    for id in &ids {
        q = q.bind(id);
    }
    q.execute(pool.inner()).await.map_err(|e| e.to_string())?;
    Ok(())
}
```

- [ ] **Step 2: Add `mod commands;` to lib.rs**

```rust
mod commands;
mod db;
mod models;
// ... rest unchanged
```

- [ ] **Step 3: Verify**

```bash
cd src-tauri && cargo check 2>&1 | grep -E "^error"
```

Expected: no output.

---

## Task 5: Wire Rust backend (lib.rs final)

**Files:**
- Modify: `src-tauri/src/lib.rs` (complete rewrite)

**Interfaces:**
- Consumes: `db::create_pool`, `commands::*`, `tauri_plugin_window_state`, `tauri_plugin_opener`
- Produces: running Tauri app with pool injected + all 5 commands registered

- [ ] **Step 1: Rewrite lib.rs completely**

```rust
mod commands;
mod db;
mod models;

use commands::{bulk_delete_tasks, create_task, delete_task, list_tasks, update_task};
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_window_state::Builder::new().build())
        .setup(|app| {
            let app_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data dir");
            let db_path = app_dir.join("tasks.db");

            let pool =
                tauri::async_runtime::block_on(db::create_pool(db_path.to_str().unwrap()))
                    .expect("failed to initialise database");

            app.manage(pool);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_tasks,
            create_task,
            update_task,
            delete_task,
            bulk_delete_tasks,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- [ ] **Step 2: Full cargo check**

```bash
cd src-tauri && cargo check 2>&1 | grep -E "^error"
```

Expected: no output.

---

## Task 6: Tailwind CSS v4 setup

**Files:**
- Modify: `vite.config.ts`
- Modify: `src/App.css` (full replace)

**Interfaces:**
- Produces: Tailwind v4 available in all components, dark-mode via `.dark` on `<html>`, Apple HIG design tokens as CSS custom properties

- [ ] **Step 1: Install Tailwind v4 packages**

```bash
cd /Users/yuwei/dev/workspace/tauri-sqlite-table
pnpm add -D tailwindcss @tailwindcss/vite
```

Expected: both packages appear in `node_modules`.

- [ ] **Step 2: Update vite.config.ts**

```typescript
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

export default defineConfig(async () => ({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? { protocol: "ws", host, port: 1421 }
      : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
}));
```

- [ ] **Step 3: Replace src/App.css with Tailwind import + design tokens**

```css
@import "tailwindcss";

/* Enable .dark class-based dark mode */
@variant dark (&:where(.dark, .dark *));

/* ── Apple HIG Design Tokens ─────────────────────────── */
:root {
  /* Backgrounds */
  --bg-primary:    #F5F5F7;
  --bg-surface:    #FFFFFF;
  --bg-elevated:   #FFFFFF;
  --bg-hover:      rgba(0, 0, 0, 0.04);

  /* Borders */
  --border:        #D1D1D6;
  --border-strong: #AEAEB2;

  /* Text */
  --text-primary:    #1D1D1F;
  --text-secondary:  #6E6E73;
  --text-tertiary:   #AEAEB2;
  --text-on-accent:  #FFFFFF;

  /* Accent */
  --accent:         #007AFF;
  --accent-hover:   #0066DD;

  /* Semantic */
  --danger:         #FF3B30;
  --danger-hover:   #E0352B;
  --success:        #34C759;
  --warning:        #FF9500;

  /* Shadows */
  --shadow-sm: 0 1px 3px rgba(0,0,0,0.08);
  --shadow-md: 0 4px 12px rgba(0,0,0,0.10);
}

.dark {
  --bg-primary:    #1C1C1E;
  --bg-surface:    #2C2C2E;
  --bg-elevated:   #3A3A3C;
  --bg-hover:      rgba(255, 255, 255, 0.06);

  --border:        #3A3A3C;
  --border-strong: #48484A;

  --text-primary:    #F5F5F7;
  --text-secondary:  #98989D;
  --text-tertiary:   #636366;
  --text-on-accent:  #FFFFFF;

  --accent:         #0A84FF;
  --accent-hover:   #409CFF;

  --danger:         #FF453A;
  --danger-hover:   #FF6961;
  --success:        #30D158;
  --warning:        #FFD60A;

  --shadow-sm: 0 1px 3px rgba(0,0,0,0.3);
  --shadow-md: 0 4px 12px rgba(0,0,0,0.4);
}

/* ── Base reset ─────────────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; }

html, body, #root {
  height: 100%;
  margin: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif;
  font-size: 13px;
  line-height: 1.5;
  background: var(--bg-primary);
  color: var(--text-primary);
  -webkit-font-smoothing: antialiased;
}

/* Scrollbar */
::-webkit-scrollbar { width: 8px; height: 8px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 4px; }
```

- [ ] **Step 4: Verify TypeScript**

```bash
pnpm tsc --noEmit 2>&1 | grep -E "^src"
```

Expected: no output (or only pre-existing errors unrelated to vite.config.ts).

---

## Task 7: i18n system

**Files:**
- Create: `src/i18n/en.ts`
- Create: `src/i18n/zh.ts`
- Create: `src/i18n/index.ts`

**Interfaces:**
- Produces: `useT()` hook returning typed translation strings; `LangProvider` wrapping App

- [ ] **Step 1: Create src/i18n/en.ts**

```typescript
export const en = {
  appTitle: "Task Manager",
  addTask: "New Task",
  editTask: "Edit Task",
  deleteTask: "Delete",
  save: "Save",
  cancel: "Cancel",
  confirm: "Confirm",
  search: "Search title or description…",
  filterStatus: "Status",
  filterPriority: "Priority",
  allStatuses: "All Statuses",
  allPriorities: "All Priorities",
  statusTodo: "To Do",
  statusInProgress: "In Progress",
  statusDone: "Done",
  priorityHigh: "High",
  priorityMedium: "Medium",
  priorityLow: "Low",
  colTitle: "Title",
  colDescription: "Description",
  colStatus: "Status",
  colPriority: "Priority",
  colDueDate: "Due Date",
  colTags: "Tags",
  colCreatedAt: "Created",
  colActions: "Actions",
  edit: "Edit",
  delete: "Delete",
  noDueDate: "—",
  noTasks: "No tasks found",
  loading: "Loading…",
  deleteConfirmTitle: "Delete Task",
  deleteConfirmMsg: (title: string) => `Delete "${title}"? This cannot be undone.`,
  bulkDeleteConfirmMsg: (n: number) => `Delete ${n} selected tasks? This cannot be undone.`,
  bulkDeleteBtn: (n: number) => `Delete ${n} selected`,
  fieldTitle: "Title",
  fieldDescription: "Description",
  fieldStatus: "Status",
  fieldPriority: "Priority",
  fieldDueDate: "Due Date",
  fieldTags: "Tags",
  fieldTagsHint: "Comma-separated: work, urgent",
  titleRequired: "Title is required",
  saving: "Saving…",
  pageOf: (page: number, total: number) => `Page ${page} of ${total}`,
  pageSize: "per page",
  theme: "Theme",
  themeLight: "Light",
  themeDark: "Dark",
  themeSystem: "System",
  language: "Language",
} as const;

export type Strings = typeof en;
```

- [ ] **Step 2: Create src/i18n/zh.ts**

```typescript
import type { Strings } from "./en";

export const zh: Strings = {
  appTitle: "任务管理",
  addTask: "新建任务",
  editTask: "编辑任务",
  deleteTask: "删除",
  save: "保存",
  cancel: "取消",
  confirm: "确认",
  search: "搜索标题或描述…",
  filterStatus: "状态",
  filterPriority: "优先级",
  allStatuses: "全部状态",
  allPriorities: "全部优先级",
  statusTodo: "待办",
  statusInProgress: "进行中",
  statusDone: "已完成",
  priorityHigh: "高",
  priorityMedium: "中",
  priorityLow: "低",
  colTitle: "标题",
  colDescription: "描述",
  colStatus: "状态",
  colPriority: "优先级",
  colDueDate: "截止日期",
  colTags: "标签",
  colCreatedAt: "创建时间",
  colActions: "操作",
  edit: "编辑",
  delete: "删除",
  noDueDate: "—",
  noTasks: "暂无任务",
  loading: "加载中…",
  deleteConfirmTitle: "删除任务",
  deleteConfirmMsg: (title) => `确认删除「${title}」？此操作不可撤销。`,
  bulkDeleteConfirmMsg: (n) => `确认删除 ${n} 个已选任务？此操作不可撤销。`,
  bulkDeleteBtn: (n) => `删除 ${n} 个已选`,
  fieldTitle: "标题",
  fieldDescription: "描述",
  fieldStatus: "状态",
  fieldPriority: "优先级",
  fieldDueDate: "截止日期",
  fieldTags: "标签",
  fieldTagsHint: "逗号分隔，如：工作, 紧急",
  titleRequired: "标题不能为空",
  saving: "保存中…",
  pageOf: (page, total) => `第 ${page} 页，共 ${total} 页`,
  pageSize: "条/页",
  theme: "主题",
  themeLight: "浅色",
  themeDark: "深色",
  themeSystem: "跟随系统",
  language: "语言",
};
```

- [ ] **Step 3: Create src/i18n/index.ts**

```typescript
import { createContext, useContext, useState, ReactNode, createElement } from "react";
import { en, type Strings } from "./en";
import { zh } from "./zh";

type Lang = "en" | "zh";

const STRINGS: Record<Lang, Strings> = { en, zh };

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Strings;
}

const LangContext = createContext<LangContextValue>({
  lang: "zh",
  setLang: () => {},
  t: zh,
});

export function LangProvider({ children }: { children: ReactNode }) {
  const stored = (localStorage.getItem("lang") ?? "zh") as Lang;
  const [lang, setLangState] = useState<Lang>(stored);

  const setLang = (l: Lang) => {
    localStorage.setItem("lang", l);
    setLangState(l);
  };

  return createElement(
    LangContext.Provider,
    { value: { lang, setLang, t: STRINGS[lang] } },
    children
  );
}

export function useT() {
  return useContext(LangContext);
}
```

- [ ] **Step 4: Verify TypeScript**

```bash
pnpm tsc --noEmit 2>&1 | grep -E "^src/i18n"
```

Expected: no output.

---

## Task 8: Theme context

**Files:**
- Create: `src/contexts/ThemeContext.tsx`

**Interfaces:**
- Produces: `ThemeProvider`, `useTheme()` returning `{ theme, setTheme }`
- Side-effect: applies/removes `.dark` class on `document.documentElement`

- [ ] **Step 1: Create src/contexts/ThemeContext.tsx**

```typescript
import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  createElement,
} from "react";

type Theme = "light" | "dark" | "system";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (t: Theme) => void;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "system",
  setTheme: () => {},
  isDark: false,
});

function resolveIsDark(theme: Theme): boolean {
  if (theme === "light") return false;
  if (theme === "dark") return true;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyDark(isDark: boolean) {
  document.documentElement.classList.toggle("dark", isDark);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const stored = (localStorage.getItem("theme") ?? "system") as Theme;
  const [theme, setThemeState] = useState<Theme>(stored);
  const [isDark, setIsDark] = useState(() => resolveIsDark(stored));

  const setTheme = (t: Theme) => {
    localStorage.setItem("theme", t);
    setThemeState(t);
    const dark = resolveIsDark(t);
    setIsDark(dark);
    applyDark(dark);
  };

  // Sync system preference changes when theme === "system"
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      if (theme === "system") {
        const dark = mq.matches;
        setIsDark(dark);
        applyDark(dark);
      }
    };
    mq.addEventListener("change", handler);
    // Apply initial state
    applyDark(resolveIsDark(theme));
    return () => mq.removeEventListener("change", handler);
  }, [theme]);

  return createElement(
    ThemeContext.Provider,
    { value: { theme, setTheme, isDark } },
    children
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
pnpm tsc --noEmit 2>&1 | grep -E "^src/contexts"
```

Expected: no output.

---

## Task 9: TypeScript types & API client

**Files:**
- Create: `src/types.ts`
- Create: `src/api.ts`

**Interfaces:**
- Produces: `Task`, `TaskPayload`, `ListParams`, `TaskPage` types; `api.*` functions

- [ ] **Step 1: Create src/types.ts**

```typescript
export interface Task {
  id: number;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "done";
  priority: "low" | "medium" | "high";
  due_date: string | null;
  tags: string[];
  created_at: string;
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
  sort_by?: string;
  sort_dir?: "asc" | "desc";
  page?: number;
  page_size?: number;
}

export interface TaskPage {
  items: Task[];
  total: number;
  page: number;
  page_size: number;
}
```

- [ ] **Step 2: Create src/api.ts**

```typescript
import { invoke } from "@tauri-apps/api/core";
import type { Task, TaskPayload, ListParams, TaskPage } from "./types";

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
```

- [ ] **Step 3: Verify TypeScript**

```bash
pnpm tsc --noEmit 2>&1 | grep -E "^src/types|^src/api"
```

Expected: no output.

---

## Task 10: ConfirmDialog component

**Files:**
- Create: `src/components/ConfirmDialog.tsx`

**Interfaces:**
- Consumes: nothing
- Produces: `<ConfirmDialog open message confirmLabel onConfirm onCancel />`

- [ ] **Step 1: Create src/components/ConfirmDialog.tsx**

```tsx
interface Props {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel, onConfirm, onCancel }: Props) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.35)" }}
      onMouseDown={onCancel}
    >
      <div
        className="rounded-xl p-6 w-80 shadow-xl"
        style={{
          background: "var(--bg-elevated)",
          border: "1px solid var(--border)",
          boxShadow: "var(--shadow-md)",
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h3 className="font-semibold mb-2" style={{ color: "var(--text-primary)" }}>
          {title}
        </h3>
        <p className="text-sm mb-6" style={{ color: "var(--text-secondary)" }}>
          {message}
        </p>
        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
            style={{ background: "var(--bg-hover)", color: "var(--text-primary)" }}
          >
            Cancel / 取消
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
            style={{ background: "var(--danger)", color: "var(--text-on-accent)" }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
```

---

## Task 11: TaskFormModal component

**Files:**
- Create: `src/components/TaskFormModal.tsx`

**Interfaces:**
- Consumes: `Task | null` (null = create), `useT()`, `onSubmit(payload)`, `onClose()`
- Produces: `<TaskFormModal open task onSubmit onClose />`

- [ ] **Step 1: Create src/components/TaskFormModal.tsx**

```tsx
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
```

---

## Task 12: Pagination component

**Files:**
- Create: `src/components/Pagination.tsx`

**Interfaces:**
- Consumes: `total`, `page`, `pageSize`, `onChange(page, pageSize)`
- Produces: `<Pagination total page pageSize onChange />`

- [ ] **Step 1: Create src/components/Pagination.tsx**

```tsx
import { useT } from "../i18n";

interface Props {
  total: number;
  page: number;
  pageSize: number;
  onChange: (page: number, pageSize: number) => void;
}

const PAGE_SIZES = [20, 50, 100];

export function Pagination({ total, page, pageSize, onChange }: Props) {
  const { t } = useT();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const btnClass = (active: boolean, disabled?: boolean) =>
    `px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
      disabled ? "opacity-30 cursor-not-allowed" : "cursor-pointer"
    }`;

  const pages: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let i = start; i <= end; i++) pages.push(i);

  return (
    <div
      className="flex items-center justify-between px-4 py-2 border-t text-xs"
      style={{
        background: "var(--bg-surface)",
        borderColor: "var(--border)",
        color: "var(--text-secondary)",
      }}
    >
      <span>{t.pageOf(page, totalPages)}</span>

      <div className="flex items-center gap-1">
        <button
          className={btnClass(false, page <= 1)}
          disabled={page <= 1}
          onClick={() => onChange(page - 1, pageSize)}
          style={{ background: "var(--bg-hover)", color: "var(--text-primary)" }}
        >
          ‹
        </button>

        {start > 1 && (
          <>
            <button
              className={btnClass(false)}
              onClick={() => onChange(1, pageSize)}
              style={{ background: "var(--bg-hover)", color: "var(--text-primary)" }}
            >
              1
            </button>
            {start > 2 && <span className="px-1">…</span>}
          </>
        )}

        {pages.map((p) => (
          <button
            key={p}
            className={btnClass(p === page)}
            onClick={() => onChange(p, pageSize)}
            style={{
              background: p === page ? "var(--accent)" : "var(--bg-hover)",
              color: p === page ? "var(--text-on-accent)" : "var(--text-primary)",
            }}
          >
            {p}
          </button>
        ))}

        {end < totalPages && (
          <>
            {end < totalPages - 1 && <span className="px-1">…</span>}
            <button
              className={btnClass(false)}
              onClick={() => onChange(totalPages, pageSize)}
              style={{ background: "var(--bg-hover)", color: "var(--text-primary)" }}
            >
              {totalPages}
            </button>
          </>
        )}

        <button
          className={btnClass(false, page >= totalPages)}
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1, pageSize)}
          style={{ background: "var(--bg-hover)", color: "var(--text-primary)" }}
        >
          ›
        </button>
      </div>

      <div className="flex items-center gap-2">
        <select
          value={pageSize}
          onChange={(e) => onChange(1, Number(e.target.value))}
          className="px-2 py-1 rounded text-xs outline-none"
          style={{
            background: "var(--bg-primary)",
            border: "1px solid var(--border)",
            color: "var(--text-primary)",
          }}
        >
          {PAGE_SIZES.map((s) => (
            <option key={s} value={s}>
              {s} {t.pageSize}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
```

---

## Task 13: TaskToolbar component

**Files:**
- Create: `src/components/TaskToolbar.tsx`

**Interfaces:**
- Consumes: `ListParams`, `selectedCount`, `useT()`, `useTheme()`
- Produces: `<TaskToolbar params onChange selectedCount onBulkDelete onAdd />`

- [ ] **Step 1: Create src/components/TaskToolbar.tsx**

```tsx
import { useT } from "../i18n";
import { useTheme } from "../contexts/ThemeContext";
import type { ListParams } from "../types";

interface Props {
  params: ListParams;
  onChange: (p: ListParams) => void;
  selectedCount: number;
  onBulkDelete: () => void;
  onAdd: () => void;
}

const STATUSES = ["todo", "in_progress", "done"] as const;
const PRIORITIES = ["high", "medium", "low"] as const;
const THEMES = ["light", "dark", "system"] as const;

export function TaskToolbar({ params, onChange, selectedCount, onBulkDelete, onAdd }: Props) {
  const { t, lang, setLang } = useT();
  const { theme, setTheme } = useTheme();

  const toggleStatus = (s: string) => {
    const cur = params.statuses ?? [];
    const next = cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s];
    onChange({ ...params, statuses: next.length ? next : undefined, page: 1 });
  };

  const togglePriority = (p: string) => {
    const cur = params.priorities ?? [];
    const next = cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p];
    onChange({ ...params, priorities: next.length ? next : undefined, page: 1 });
  };

  const statusLabel = (s: string) =>
    ({ todo: t.statusTodo, in_progress: t.statusInProgress, done: t.statusDone }[s] ?? s);

  const priorityLabel = (p: string) =>
    ({ high: t.priorityHigh, medium: t.priorityMedium, low: t.priorityLow }[p] ?? p);

  const themeLabel = (th: string) =>
    ({ light: t.themeLight, dark: t.themeDark, system: t.themeSystem }[th] ?? th);

  const chipStyle = (active: boolean) => ({
    background: active ? "var(--accent)" : "var(--bg-hover)",
    color: active ? "var(--text-on-accent)" : "var(--text-secondary)",
    border: "1px solid " + (active ? "var(--accent)" : "var(--border)"),
  });

  return (
    <div
      className="flex flex-col gap-2 px-4 py-3 border-b"
      style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}
    >
      {/* Row 1: search + controls */}
      <div className="flex items-center gap-2">
        <input
          type="search"
          placeholder={t.search}
          value={params.search ?? ""}
          onChange={(e) =>
            onChange({ ...params, search: e.target.value || undefined, page: 1 })
          }
          className="flex-1 px-3 py-1.5 rounded-lg text-sm outline-none"
          style={{
            background: "var(--bg-primary)",
            border: "1px solid var(--border)",
            color: "var(--text-primary)",
          }}
        />

        {/* Theme selector */}
        <div className="flex rounded-lg overflow-hidden" style={{ border: "1px solid var(--border)" }}>
          {THEMES.map((th) => (
            <button
              key={th}
              onClick={() => setTheme(th)}
              className="px-2.5 py-1.5 text-xs font-medium transition-colors"
              style={chipStyle(theme === th)}
            >
              {themeLabel(th)}
            </button>
          ))}
        </div>

        {/* Language toggle */}
        <button
          onClick={() => setLang(lang === "zh" ? "en" : "zh")}
          className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
          style={{
            background: "var(--bg-hover)",
            border: "1px solid var(--border)",
            color: "var(--text-secondary)",
          }}
        >
          {lang === "zh" ? "EN" : "中文"}
        </button>

        {/* New task */}
        <button
          onClick={onAdd}
          className="px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap"
          style={{ background: "var(--accent)", color: "var(--text-on-accent)" }}
        >
          + {t.addTask}
        </button>
      </div>

      {/* Row 2: filter chips */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-xs" style={{ color: "var(--text-tertiary)" }}>
          {t.filterStatus}:
        </span>
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => toggleStatus(s)}
            className="px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors"
            style={chipStyle((params.statuses ?? []).includes(s))}
          >
            {statusLabel(s)}
          </button>
        ))}

        <span className="text-xs ml-2" style={{ color: "var(--text-tertiary)" }}>
          {t.filterPriority}:
        </span>
        {PRIORITIES.map((p) => (
          <button
            key={p}
            onClick={() => togglePriority(p)}
            className="px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors"
            style={chipStyle((params.priorities ?? []).includes(p))}
          >
            {priorityLabel(p)}
          </button>
        ))}

        {/* Bulk delete bar */}
        {selectedCount > 0 && (
          <button
            onClick={onBulkDelete}
            className="ml-auto px-3 py-1 rounded-lg text-xs font-medium transition-colors"
            style={{ background: "var(--danger)", color: "var(--text-on-accent)" }}
          >
            {t.bulkDeleteBtn(selectedCount)}
          </button>
        )}
      </div>
    </div>
  );
}
```

---

## Task 14: TaskTable component

**Files:**
- Create: `src/components/TaskTable.tsx`

**Interfaces:**
- Consumes: `Task[]`, `ListParams`, `selectedIds: Set<number>`, callbacks
- Produces: `<TaskTable tasks params selectedIds onSortChange onToggleSelect onToggleAll onEdit onDelete loading />`

- [ ] **Step 1: Create src/components/TaskTable.tsx**

```tsx
import React from "react";
import { useT } from "../i18n";
import type { Task, ListParams } from "../types";

interface Props {
  tasks: Task[];
  params: ListParams;
  selectedIds: Set<number>;
  onSortChange: (field: string) => void;
  onToggleSelect: (id: number) => void;
  onToggleAll: (ids: number[]) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  loading: boolean;
}

const SORTABLE_COLUMNS = ["title", "priority", "due_date", "created_at"];

const STATUS_STYLE: Record<string, React.CSSProperties> = {
  todo:        { background: "rgba(142,142,147,0.15)", color: "var(--text-secondary)" },
  in_progress: { background: "rgba(10,132,255,0.12)", color: "var(--accent)" },
  done:        { background: "rgba(48,209,88,0.15)",  color: "var(--success)" },
};

const PRIORITY_STYLE: Record<string, React.CSSProperties> = {
  high:   { background: "rgba(255,69,58,0.12)",  color: "var(--danger)" },
  medium: { background: "rgba(255,159,10,0.15)", color: "var(--warning)" },
  low:    { background: "rgba(142,142,147,0.15)",color: "var(--text-secondary)" },
};

export function TaskTable({
  tasks,
  params,
  selectedIds,
  onSortChange,
  onToggleSelect,
  onToggleAll,
  onEdit,
  onDelete,
  loading,
}: Props) {
  const { t } = useT();
  const allSelected = tasks.length > 0 && tasks.every((r) => selectedIds.has(r.id));

  const sortIcon = (field: string) => {
    if (params.sort_by !== field) return <span style={{ color: "var(--text-tertiary)" }}>⇅</span>;
    return <span style={{ color: "var(--accent)" }}>{params.sort_dir === "desc" ? "↓" : "↑"}</span>;
  };

  const thStyle = {
    background: "var(--bg-primary)",
    color: "var(--text-secondary)",
    borderBottom: "1px solid var(--border)",
  };

  const tdStyle = {
    borderBottom: "1px solid var(--border)",
    color: "var(--text-primary)",
  };

  const columns = [
    { key: "title",      label: t.colTitle,      sortable: true  },
    { key: "description",label: t.colDescription, sortable: false },
    { key: "status",     label: t.colStatus,      sortable: false },
    { key: "priority",   label: t.colPriority,    sortable: true  },
    { key: "due_date",   label: t.colDueDate,     sortable: true  },
    { key: "tags",       label: t.colTags,        sortable: false },
    { key: "created_at", label: t.colCreatedAt,   sortable: true  },
    { key: "actions",    label: t.colActions,     sortable: false },
  ];

  return (
    <div className="flex-1 overflow-auto">
      <table className="w-full border-collapse" style={{ background: "var(--bg-surface)" }}>
        <thead className="sticky top-0 z-10">
          <tr>
            <th className="px-3 py-2 w-10" style={thStyle}>
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => onToggleAll(tasks.map((t) => t.id))}
                className="cursor-pointer accent-[var(--accent)]"
              />
            </th>
            {columns.map((col) => (
              <th
                key={col.key}
                onClick={() => col.sortable && SORTABLE_COLUMNS.includes(col.key) && onSortChange(col.key)}
                className={`px-4 py-2 text-left text-xs font-semibold whitespace-nowrap select-none ${
                  col.sortable ? "cursor-pointer hover:opacity-70" : ""
                }`}
                style={thStyle}
              >
                <span className="flex items-center gap-1">
                  {col.label}
                  {col.sortable && sortIcon(col.key)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td colSpan={columns.length + 1} className="py-12 text-center text-sm" style={{ color: "var(--text-tertiary)" }}>
                {t.loading}
              </td>
            </tr>
          ) : tasks.length === 0 ? (
            <tr>
              <td colSpan={columns.length + 1} className="py-12 text-center text-sm" style={{ color: "var(--text-tertiary)" }}>
                {t.noTasks}
              </td>
            </tr>
          ) : (
            tasks.map((task) => {
              const selected = selectedIds.has(task.id);
              return (
                <tr
                  key={task.id}
                  style={{
                    background: selected ? "rgba(10,132,255,0.06)" : "var(--bg-surface)",
                  }}
                  className="transition-colors hover:opacity-90"
                >
                  <td className="px-3 py-2.5" style={tdStyle}>
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => onToggleSelect(task.id)}
                      className="cursor-pointer accent-[var(--accent)]"
                    />
                  </td>
                  <td className="px-4 py-2.5 max-w-[180px] truncate font-medium text-sm" style={tdStyle}>
                    {task.title}
                  </td>
                  <td className="px-4 py-2.5 max-w-[220px] truncate text-sm" style={{ ...tdStyle, color: "var(--text-secondary)" }}>
                    {task.description || "—"}
                  </td>
                  <td className="px-4 py-2.5" style={tdStyle}>
                    <span
                      className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium"
                      style={STATUS_STYLE[task.status] ?? { background: "transparent", color: "var(--text-secondary)" }}
                    >
                      {t[`status${task.status.charAt(0).toUpperCase() + task.status.slice(1).replace(/_([a-z])/g, (_, c) => c.toUpperCase())}` as keyof typeof t] as string ?? task.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5" style={tdStyle}>
                    <span
                      className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium"
                      style={PRIORITY_STYLE[task.priority]}
                    >
                      {({ high: t.priorityHigh, medium: t.priorityMedium, low: t.priorityLow })[task.priority] ?? task.priority}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-sm whitespace-nowrap" style={{ ...tdStyle, color: "var(--text-secondary)" }}>
                    {task.due_date ?? t.noDueDate}
                  </td>
                  <td className="px-4 py-2.5" style={tdStyle}>
                    <div className="flex flex-wrap gap-1">
                      {task.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex px-1.5 py-0.5 rounded text-xs"
                          style={{ background: "rgba(10,132,255,0.10)", color: "var(--accent)" }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-xs whitespace-nowrap" style={{ ...tdStyle, color: "var(--text-tertiary)" }}>
                    {task.created_at.slice(0, 10)}
                  </td>
                  <td className="px-4 py-2.5" style={tdStyle}>
                    <div className="flex gap-3">
                      <button
                        onClick={() => onEdit(task)}
                        className="text-xs font-medium transition-opacity hover:opacity-70"
                        style={{ color: "var(--accent)" }}
                      >
                        {t.edit}
                      </button>
                      <button
                        onClick={() => onDelete(task)}
                        className="text-xs font-medium transition-opacity hover:opacity-70"
                        style={{ color: "var(--danger)" }}
                      >
                        {t.delete}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
```

> **Note on status label lookup:** The expression inside the `<span>` for status is verbose. A cleaner alternative is to inline a `statusLabels` map at the top of the component and use `statusLabels[task.status]`. Either works; prefer the map for readability.

---

## Task 15: App.tsx root & main.tsx

**Files:**
- Modify: `src/App.tsx` (full rewrite)
- Modify: `src/main.tsx` (wrap with providers)

**Interfaces:**
- Consumes: all components, contexts, api
- Produces: complete running application

- [ ] **Step 1: Rewrite src/App.tsx**

```tsx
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
        if (prev.sort_dir === "asc") return { ...prev, sort_dir: "desc" };
        return { ...prev, sort_by: undefined, sort_dir: undefined };
      }
      return { ...prev, sort_by: field, sort_dir: "asc" };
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
    if (editingTask) {
      await api.updateTask(editingTask.id, payload);
    } else {
      await api.createTask(payload);
    }
    setModalOpen(false);
    fetchTasks();
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTask) return;
    await api.deleteTask(deletingTask.id);
    setDeletingTask(null);
    fetchTasks();
  };

  const handleBulkDeleteConfirm = async () => {
    await api.bulkDeleteTasks([...selectedIds]);
    setSelectedIds(new Set());
    setBulkDeleteOpen(false);
    fetchTasks();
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
```

- [ ] **Step 2: Update src/main.tsx to wrap with providers**

```tsx
import React from "react";
import ReactDOM from "react-dom/client";
import { LangProvider } from "./i18n";
import { ThemeProvider } from "./contexts/ThemeContext";
import App from "./App";
import "./App.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <LangProvider>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </LangProvider>
  </React.StrictMode>
);
```

- [ ] **Step 3: TypeScript check**

```bash
pnpm tsc --noEmit 2>&1 | head -30
```

Expected: zero errors. Fix any type mismatches before proceeding.

---

## Task 16: Final verification

**Files:** none

- [ ] **Step 1: Full Rust compile**

```bash
cd src-tauri && cargo check 2>&1 | grep -E "^error"
```

Expected: no output.

- [ ] **Step 2: TypeScript full check**

```bash
pnpm tsc --noEmit
```

Expected: exit 0, no errors.

- [ ] **Step 3: Launch the app**

```bash
pnpm tauri dev
```

Expected: window appears (1200×750), toolbar and empty table visible.

- [ ] **Step 4: Verify CRUD**

1. Click "+ 新建任务" → fill all fields → Save → row appears in table
2. Click Edit on the row → change title → Save → row updates
3. Click Delete on the row → confirm → row disappears

- [ ] **Step 5: Verify filters & sort**

1. Create 5+ tasks with different statuses/priorities
2. Click "进行中" chip → table filters to in-progress only
3. Click "高" priority chip → combined filter applies
4. Click "标题" column header → rows sort A→Z; click again → Z→A; click again → default order
5. Type in search box → results narrow in real-time

- [ ] **Step 6: Verify multi-select & bulk delete**

1. Check 3 rows → "删除 3 个已选" button appears in toolbar
2. Click it → confirm dialog → rows deleted

- [ ] **Step 7: Verify pagination**

1. Create 25 tasks → page 2 appears; navigate to it
2. Change page size to 50 → all items appear on one page

- [ ] **Step 8: Verify theme & language**

1. Click "深色" → app switches to dark theme
2. Click "跟随系统" → follows OS preference
3. Click "EN" → all UI text switches to English

- [ ] **Step 9: Verify window state persistence**

1. Resize and move the window
2. Quit and relaunch → window reopens at same position/size

---

## Known Limitations / Out of Scope

- No server-side validation (status/priority enum values) — frontend enforces via typed selects
- Tags do not support commas within a single tag value
- No due-date range filter (search covers text fields only)
- No undo/redo
- No data export/import
