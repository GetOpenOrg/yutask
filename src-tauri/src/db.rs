use sqlx::{
    sqlite::{SqliteConnectOptions, SqlitePoolOptions},
    SqlitePool,
};
use std::{fs, path::Path, str::FromStr};
use serde_json;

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

    sqlx::query("PRAGMA journal_mode=WAL").execute(&pool).await?;
    sqlx::query("PRAGMA synchronous=NORMAL").execute(&pool).await?;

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
            tags        TEXT    NOT NULL DEFAULT '[]',
            created_at  TEXT    NOT NULL
        )",
    )
    .execute(pool)
    .await?;
    sqlx::query("CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status)")
        .execute(pool)
        .await?;
    sqlx::query("CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority)")
        .execute(pool)
        .await?;
    sqlx::query("CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date)")
        .execute(pool)
        .await?;
    sqlx::query("CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at)")
        .execute(pool)
        .await?;

    // Migrate tags from comma-separated to JSON array for any existing rows
    let rows: Vec<(i64, String)> = sqlx::query_as::<_, (i64, String)>(
        "SELECT id, tags FROM tasks WHERE tags NOT LIKE '[%]'",
    )
    .fetch_all(pool)
    .await?;

    for (id, tags_str) in rows {
        let tags: Vec<String> = if tags_str.is_empty() {
            vec![]
        } else {
            tags_str.split(',').filter(|s| !s.is_empty()).map(String::from).collect()
        };
        let json = serde_json::to_string(&tags).unwrap_or_else(|_| "[]".to_string());
        sqlx::query("UPDATE tasks SET tags = ? WHERE id = ?")
            .bind(&json)
            .bind(id)
            .execute(pool)
            .await?;
    }

    // Add archived column if it doesn't exist yet (safe for SQLite < 3.37)
    let has_archived: bool = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM pragma_table_info('tasks') WHERE name='archived'"
    )
    .fetch_one(pool)
    .await
    .unwrap_or(0) > 0;

    if !has_archived {
        sqlx::query("ALTER TABLE tasks ADD COLUMN archived INTEGER NOT NULL DEFAULT 0")
            .execute(pool)
            .await?;
    }

    Ok(())
}
