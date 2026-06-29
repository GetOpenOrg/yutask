mod commands;
mod db;
mod menu;
mod models;
mod notifications;
mod tray;

use commands::{archive_task, bulk_archive_tasks, bulk_delete_tasks, bulk_unarchive_tasks, bulk_update_status, create_task, delete_task, get_task_counts, list_tasks, open_settings_window, send_due_notifications, sync_tray, unarchive_task, update_task};
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_window_state::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_store::Builder::default().build());

    // updater 仅在 release 构建中启用（开发模式下无需也无法配置签名端点）
    #[cfg(not(debug_assertions))]
    let builder = builder.plugin(tauri_plugin_updater::Builder::new().build());

    builder.setup(|app| {
            // setup 在 tokio worker 上执行，所有同步阻塞的异步调用必须通过 block_in_place 包裹
            tokio::task::block_in_place(|| {
                let app_dir = app
                    .path()
                    .app_data_dir()
                    .expect("failed to resolve app data dir");
                let db_path = app_dir.join("tasks.db");

                let pool =
                    tauri::async_runtime::block_on(db::create_pool(db_path.to_str().unwrap()))
                        .expect("failed to initialise database");

                let pool_ref = pool.clone();
                app.manage(pool);
                menu::setup_menu(&app.handle()).ok();
                tray::setup_tray(&app.handle(), &pool_ref).ok();
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_tasks,
            get_task_counts,
            create_task,
            update_task,
            delete_task,
            bulk_delete_tasks,
            bulk_update_status,
            bulk_archive_tasks,
            bulk_unarchive_tasks,
            archive_task,
            unarchive_task,
            sync_tray,
            send_due_notifications,
            open_settings_window,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
