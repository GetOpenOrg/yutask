use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Status {
    Todo,
    InProgress,
    Done,
}

impl Status {
    pub fn as_str(&self) -> &'static str {
        match self {
            Status::Todo => "todo",
            Status::InProgress => "in_progress",
            Status::Done => "done",
        }
    }
}

impl std::fmt::Display for Status {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}", self.as_str())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Priority {
    Low,
    Medium,
    High,
}

impl Priority {
    pub fn as_str(&self) -> &'static str {
        match self {
            Priority::Low => "low",
            Priority::Medium => "medium",
            Priority::High => "high",
        }
    }
}

impl std::fmt::Display for Priority {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}", self.as_str())
    }
}

#[derive(Debug, Serialize)]
pub struct AppError {
    pub code: &'static str,
    pub message: String,
}

impl AppError {
    pub fn db(e: impl std::fmt::Display) -> Self {
        AppError { code: "DB_ERROR", message: e.to_string() }
    }
}

impl std::fmt::Display for AppError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "[{}] {}", self.code, self.message)
    }
}

/// Raw SQLite row — never leaves the backend
#[derive(Debug, sqlx::FromRow)]
pub struct TaskRow {
    pub id: i64,
    pub title: String,
    pub description: String,
    pub status: String,
    pub priority: String,
    pub due_date: Option<String>,
    pub tags: String, // JSON array ["work","urgent"]
    pub created_at: String,
    pub archived: i64,
}

/// Serialized to frontend — tags as Vec
#[derive(Debug, Serialize, Clone)]
pub struct Task {
    pub id: i64,
    pub title: String,
    pub description: String,
    pub status: Status,
    pub priority: Priority,
    pub due_date: Option<String>,
    pub tags: Vec<String>,
    pub created_at: String,
    pub archived: bool,
}

impl From<TaskRow> for Task {
    fn from(row: TaskRow) -> Self {
        Task {
            id: row.id,
            title: row.title,
            description: row.description,
            status: serde_json::from_value(serde_json::Value::String(row.status))
                .unwrap_or(Status::Todo),
            priority: serde_json::from_value(serde_json::Value::String(row.priority))
                .unwrap_or(Priority::Medium),
            due_date: row.due_date,
            tags: serde_json::from_str::<Vec<String>>(&row.tags).unwrap_or_else(|_| {
                // Fallback for any unconverted legacy rows
                row.tags.split(',').filter(|s| !s.is_empty()).map(String::from).collect()
            }),
            created_at: row.created_at,
            archived: row.archived != 0,
        }
    }
}

/// Deserialized from frontend for create/update
#[derive(Debug, Deserialize)]
pub struct TaskPayload {
    pub title: String,
    pub description: String,
    pub status: Status,
    pub priority: Priority,
    pub due_date: Option<String>,
    pub tags: Vec<String>,
}

/// Query parameters for list_tasks
#[derive(Debug, Deserialize)]
pub struct ListParams {
    pub search: Option<String>,
    pub statuses: Option<Vec<String>>,   // multi-select
    pub priorities: Option<Vec<String>>, // multi-select
    pub tags: Option<Vec<String>>,       // multi-select tag filter
    pub sort_by: Option<String>,         // "title"|"priority"|"due_date"|"created_at"
    pub sort_dir: Option<String>,        // "asc"|"desc"; None = no explicit sort
    pub page: Option<i64>,               // 1-based; default 1
    pub page_size: Option<i64>,          // default 20
    pub show_archived: Option<bool>,
}

/// Paginated response sent to frontend
#[derive(Debug, Serialize)]
pub struct TaskPage {
    pub items: Vec<Task>,
    pub total: i64,
    pub page: i64,
    pub page_size: i64,
}

/// Per-status and per-priority counts, optionally filtered by search term
#[derive(Debug, Serialize)]
pub struct TaskCounts {
    pub status: HashMap<String, i64>,
    pub priority: HashMap<String, i64>,
    pub archived_total: i64,
}

/// Helper row for GROUP BY count queries
#[derive(Debug, sqlx::FromRow)]
pub struct CountRow {
    pub key: String,
    pub cnt: i64,
}
