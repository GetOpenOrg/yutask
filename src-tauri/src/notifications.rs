use chrono::Local;
use sqlx::SqlitePool;
use tauri::AppHandle;
use tauri_plugin_notification::NotificationExt;

pub fn send_due_notifications(app: &AppHandle, pool: &SqlitePool) {
    let today = Local::now().format("%Y-%m-%d").to_string();
    let tomorrow = (Local::now() + chrono::Duration::days(1))
        .format("%Y-%m-%d")
        .to_string();

    let rows: Vec<(String, String)> = tauri::async_runtime::block_on(async {
        sqlx::query_as::<_, (String, String)>(
            "SELECT title, due_date FROM tasks
             WHERE archived = 0 AND status != 'done'
               AND due_date IS NOT NULL
               AND due_date BETWEEN ? AND ?
             ORDER BY due_date ASC
             LIMIT 10",
        )
        .bind(&today)
        .bind(&tomorrow)
        .fetch_all(pool)
        .await
        .unwrap_or_default()
    });

    for (title, due_date) in rows {
        let body = if due_date == today {
            "今天到期".to_string()
        } else {
            "明天到期".to_string()
        };
        app.notification()
            .builder()
            .title(&title)
            .body(&body)
            .show()
            .ok();
    }
}
