use chrono::Local;
use sqlx::SqlitePool;
use tauri::AppHandle;
use tauri_plugin_notification::NotificationExt;

pub fn send_due_notifications(app: &AppHandle, pool: &SqlitePool, days_ahead: u32) {
    let today = Local::now().format("%Y-%m-%d").to_string();
    let end_date = (Local::now() + chrono::Duration::days(days_ahead as i64))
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
        .bind(&end_date)
        .fetch_all(pool)
        .await
        .unwrap_or_default()
    });

    for (title, due_date) in rows {
        let body = if due_date == today {
            "今天到期".to_string()
        } else {
            let today_date = Local::now().date_naive();
            let due = chrono::NaiveDate::parse_from_str(&due_date, "%Y-%m-%d")
                .unwrap_or(today_date);
            let diff = (due - today_date).num_days();
            format!("还有 {} 天到期", diff)
        };
        app.notification()
            .builder()
            .title(&title)
            .body(&body)
            .show()
            .ok();
    }
}
