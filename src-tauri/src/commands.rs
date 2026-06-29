use crate::models::{AppError, CountRow, ListParams, Status, Task, TaskCounts, TaskPage, TaskPayload, TaskRow};
use chrono::Utc;
use sqlx::SqlitePool;
use tauri::State;

const SORT_WHITELIST: &[&str] = &["id", "title", "priority", "due_date", "created_at"];

fn escape_like(s: &str) -> String {
    s.replace('\\', "\\\\")
     .replace('%', "\\%")
     .replace('_', "\\_")
}

#[tauri::command]
pub async fn list_tasks(
    pool: State<'_, SqlitePool>,
    params: ListParams,
) -> Result<TaskPage, AppError> {
    let page = params.page.unwrap_or(1).max(1);
    let page_size = params.page_size.unwrap_or(20).clamp(1, 200);
    let offset = (page - 1) * page_size;

    // Build WHERE clause
    let mut conds: Vec<String> = Vec::new();
    let mut bind_values: Vec<String> = Vec::new();

    if let Some(ref s) = params.search {
        conds.push("(title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\' OR tags LIKE ? ESCAPE '\\')".to_string());
        let pattern = format!("%{}%", escape_like(s));
        bind_values.push(pattern.clone());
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

    if let Some(ref tags) = params.tags {
        if !tags.is_empty() {
            // Exact match via json_each — works with JSON array storage
            let tag_conds: Vec<String> = tags
                .iter()
                .map(|_| "EXISTS (SELECT 1 FROM json_each(tags) WHERE value = ?)".to_string())
                .collect();
            conds.push(format!("({})", tag_conds.join(" OR ")));
            bind_values.extend(tags.iter().cloned());
        }
    }

    // Exclude archived tasks unless show_archived is true
    if !params.show_archived.unwrap_or(false) {
        conds.push("archived = 0".to_string());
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
        (Some("priority"), Some(dir)) => {
            let direction = if dir == "desc" { "DESC" } else { "ASC" };
            format!(
                "ORDER BY CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END {}",
                direction
            )
        }
        (Some(col), Some(dir)) if SORT_WHITELIST.contains(&col) => {
            let direction = if dir == "desc" { "DESC" } else { "ASC" };
            format!("ORDER BY {} {} NULLS LAST, created_at DESC", col, direction)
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
        .map_err(AppError::db)?;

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
        .map_err(AppError::db)?;

    Ok(TaskPage {
        items: rows.into_iter().map(Task::from).collect(),
        total,
        page,
        page_size,
    })
}

#[tauri::command]
pub async fn get_task_counts(
    pool: State<'_, SqlitePool>,
    search: Option<String>,
) -> Result<TaskCounts, AppError> {
    // Build optional search WHERE clause — same pattern as list_tasks
    let (where_clause, binds): (String, Vec<String>) = match &search {
        Some(s) if !s.is_empty() => {
            let pattern = format!("%{}%", escape_like(s));
            (
                "WHERE (title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\' OR tags LIKE ? ESCAPE '\\') AND archived = 0".to_string(),
                vec![pattern.clone(), pattern.clone(), pattern],
            )
        }
        _ => ("WHERE archived = 0".to_string(), vec![]),
    };

    let count_by = |col: &str| -> String {
        format!(
            "SELECT {} AS key, COUNT(*) AS cnt FROM tasks {} GROUP BY {}",
            col, where_clause, col
        )
    };

    // Status counts
    let status_sql = count_by("status");
    let mut status_q = sqlx::query_as::<_, CountRow>(&status_sql);
    for v in &binds {
        status_q = status_q.bind(v.as_str());
    }
    let status_rows = status_q
        .fetch_all(pool.inner())
        .await
        .map_err(AppError::db)?;

    // Priority counts
    let prio_sql = count_by("priority");
    let mut prio_q = sqlx::query_as::<_, CountRow>(&prio_sql);
    for v in &binds {
        prio_q = prio_q.bind(v.as_str());
    }
    let prio_rows = prio_q
        .fetch_all(pool.inner())
        .await
        .map_err(AppError::db)?;

    let archived_total: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM tasks WHERE archived = 1")
        .fetch_one(pool.inner())
        .await
        .map_err(AppError::db)?;

    Ok(TaskCounts {
        status: status_rows.into_iter().map(|r| (r.key, r.cnt)).collect(),
        priority: prio_rows.into_iter().map(|r| (r.key, r.cnt)).collect(),
        archived_total,
    })
}

#[tauri::command]
pub async fn create_task(
    pool: State<'_, SqlitePool>,
    payload: TaskPayload,
) -> Result<Task, AppError> {
    let tags = serde_json::to_string(&payload.tags).unwrap_or_else(|_| "[]".to_string());
    let created_at = Utc::now().to_rfc3339();

    let id = sqlx::query(
        "INSERT INTO tasks (title, description, status, priority, due_date, tags, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&payload.title)
    .bind(&payload.description)
    .bind(payload.status.as_str())
    .bind(payload.priority.as_str())
    .bind(&payload.due_date)
    .bind(&tags)
    .bind(&created_at)
    .execute(pool.inner())
    .await
    .map_err(AppError::db)?
    .last_insert_rowid();

    let row = sqlx::query_as::<_, TaskRow>("SELECT * FROM tasks WHERE id = ?")
        .bind(id)
        .fetch_one(pool.inner())
        .await
        .map_err(AppError::db)?;

    Ok(Task::from(row))
}

#[tauri::command]
pub async fn update_task(
    pool: State<'_, SqlitePool>,
    id: i64,
    payload: TaskPayload,
) -> Result<Task, AppError> {
    let tags = serde_json::to_string(&payload.tags).unwrap_or_else(|_| "[]".to_string());

    sqlx::query(
        "UPDATE tasks
         SET title=?, description=?, status=?, priority=?, due_date=?, tags=?
         WHERE id=?",
    )
    .bind(&payload.title)
    .bind(&payload.description)
    .bind(payload.status.as_str())
    .bind(payload.priority.as_str())
    .bind(&payload.due_date)
    .bind(&tags)
    .bind(id)
    .execute(pool.inner())
    .await
    .map_err(AppError::db)?;

    let row = sqlx::query_as::<_, TaskRow>("SELECT * FROM tasks WHERE id = ?")
        .bind(id)
        .fetch_one(pool.inner())
        .await
        .map_err(AppError::db)?;

    Ok(Task::from(row))
}

#[tauri::command]
pub async fn delete_task(pool: State<'_, SqlitePool>, id: i64) -> Result<(), AppError> {
    sqlx::query("DELETE FROM tasks WHERE id=?")
        .bind(id)
        .execute(pool.inner())
        .await
        .map_err(AppError::db)?;
    Ok(())
}

#[tauri::command]
pub async fn bulk_delete_tasks(
    pool: State<'_, SqlitePool>,
    ids: Vec<i64>,
) -> Result<(), AppError> {
    if ids.is_empty() {
        return Ok(());
    }
    let placeholders = ids.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
    let sql = format!("DELETE FROM tasks WHERE id IN ({})", placeholders);
    let mut q = sqlx::query(&sql);
    for id in &ids {
        q = q.bind(id);
    }
    q.execute(pool.inner()).await.map_err(AppError::db)?;
    Ok(())
}

#[tauri::command]
pub async fn bulk_update_status(
    pool: State<'_, SqlitePool>,
    ids: Vec<i64>,
    status: Status,
) -> Result<(), AppError> {
    if ids.is_empty() {
        return Ok(());
    }
    let placeholders = ids.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
    let sql = format!("UPDATE tasks SET status = ? WHERE id IN ({})", placeholders);
    let mut q = sqlx::query(&sql).bind(status.as_str());
    for id in &ids {
        q = q.bind(id);
    }
    q.execute(pool.inner()).await.map_err(AppError::db)?;
    Ok(())
}

#[tauri::command]
pub async fn bulk_archive_tasks(
    pool: State<'_, SqlitePool>,
    ids: Vec<i64>,
) -> Result<(), AppError> {
    if ids.is_empty() {
        return Ok(());
    }
    let placeholders = ids.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
    let sql = format!("UPDATE tasks SET archived = 1 WHERE id IN ({})", placeholders);
    let mut q = sqlx::query(&sql);
    for id in &ids {
        q = q.bind(id);
    }
    q.execute(pool.inner()).await.map_err(AppError::db)?;
    Ok(())
}

#[tauri::command]
pub async fn bulk_unarchive_tasks(
    pool: State<'_, SqlitePool>,
    ids: Vec<i64>,
) -> Result<(), AppError> {
    if ids.is_empty() {
        return Ok(());
    }
    let placeholders = ids.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
    let sql = format!("UPDATE tasks SET archived = 0 WHERE id IN ({})", placeholders);
    let mut q = sqlx::query(&sql);
    for id in &ids {
        q = q.bind(id);
    }
    q.execute(pool.inner()).await.map_err(AppError::db)?;
    Ok(())
}

#[tauri::command]
pub async fn archive_task(pool: State<'_, SqlitePool>, id: i64) -> Result<(), AppError> {
    sqlx::query("UPDATE tasks SET archived = 1 WHERE id = ?")
        .bind(id)
        .execute(pool.inner())
        .await
        .map_err(AppError::db)?;
    Ok(())
}

#[tauri::command]
pub async fn unarchive_task(pool: State<'_, SqlitePool>, id: i64) -> Result<(), AppError> {
    sqlx::query("UPDATE tasks SET archived = 0 WHERE id = ?")
        .bind(id)
        .execute(pool.inner())
        .await
        .map_err(AppError::db)?;
    Ok(())
}

#[tauri::command]
pub async fn sync_tray(
    pool: State<'_, SqlitePool>,
    app: tauri::AppHandle,
) -> Result<(), AppError> {
    crate::tray::refresh(&app, pool.inner()).await
}

#[tauri::command]
pub async fn send_due_notifications(
    pool: State<'_, SqlitePool>,
    app: tauri::AppHandle,
    days_ahead: Option<u32>,
) -> Result<(), AppError> {
    crate::notifications::send_due_notifications(&app, pool.inner(), days_ahead.unwrap_or(1)).await;
    Ok(())
}

#[tauri::command]
pub async fn open_settings_window(app: tauri::AppHandle) -> Result<(), AppError> {
    crate::menu::open_settings_window(&app);
    Ok(())
}
