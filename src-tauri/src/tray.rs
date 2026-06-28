use chrono::Local;
use sqlx::SqlitePool;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager,
};

use crate::models::AppError;

struct Counts {
    todo: i64,
    in_progress: i64,
    overdue: i64,
}

async fn query_counts(pool: &SqlitePool) -> Counts {
    let today = Local::now().format("%Y-%m-%d").to_string();
    let todo = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM tasks WHERE status='todo' AND archived=0",
    )
    .fetch_one(pool)
    .await
    .unwrap_or(0);
    let in_progress = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM tasks WHERE status='in_progress' AND archived=0",
    )
    .fetch_one(pool)
    .await
    .unwrap_or(0);
    let overdue = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM tasks \
         WHERE status != 'done' AND archived=0 \
           AND due_date IS NOT NULL AND due_date < ?",
    )
    .bind(&today)
    .fetch_one(pool)
    .await
    .unwrap_or(0);
    Counts { todo, in_progress, overdue }
}

fn build_menu(app: &AppHandle, counts: &Counts) -> tauri::Result<Menu<tauri::Wry>> {
    let status_label = if counts.overdue > 0 {
        format!("⚠ 逾期 {}  待办 {}  进行中 {}", counts.overdue, counts.todo, counts.in_progress)
    } else {
        format!("待办 {}  进行中 {}", counts.todo, counts.in_progress)
    };

    let status_item = MenuItem::with_id(app, "status", &status_label, false, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let new_task_item = MenuItem::with_id(app, "new_task", "新建任务", true, None::<&str>)?;
    let show_item = MenuItem::with_id(app, "show_window", "显示主窗口", true, None::<&str>)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let quit_item = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;

    Menu::with_items(app, &[&status_item, &sep1, &new_task_item, &show_item, &sep2, &quit_item])
}

fn toggle_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        if win.is_visible().unwrap_or(false) {
            win.hide().ok();
        } else {
            win.show().ok();
            win.set_focus().ok();
        }
    }
}

fn show_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        win.show().ok();
        win.set_focus().ok();
    }
}

pub fn setup_tray(app: &AppHandle, pool: &SqlitePool) -> Result<(), Box<dyn std::error::Error>> {
    let counts = tauri::async_runtime::block_on(query_counts(pool));
    let menu = build_menu(app, &counts)?;

    let icon = app.default_window_icon().unwrap().clone();
    let builder = TrayIconBuilder::with_id("main-tray")
        .icon(icon)
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "new_task" => {
                show_window(app);
                app.emit("tray-new-task", ()).ok();
            }
            "show_window" => {
                show_window(app);
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                toggle_window(tray.app_handle());
            }
        });

    let tray = builder.build(app)?;

    // Set badge title if there are overdue tasks
    if counts.overdue > 0 {
        tray.set_title(Some(&format!("({})", counts.overdue))).ok();
    }

    Ok(())
}

pub async fn refresh(app: &AppHandle, pool: &SqlitePool) -> Result<(), AppError> {
    let counts = query_counts(pool).await;

    if let Some(tray) = app.tray_by_id("main-tray") {
        if let Ok(menu) = build_menu(app, &counts) {
            tray.set_menu(Some(menu)).ok();
        }
        if counts.overdue > 0 {
            tray.set_title(Some(&format!("({})", counts.overdue))).ok();
        } else {
            tray.set_title::<&str>(None).ok();
        }
    }
    Ok(())
}
