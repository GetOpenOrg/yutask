use tauri::{
    menu::{MenuBuilder, MenuItem, PredefinedMenuItem, SubmenuBuilder},
    AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder,
};

pub fn setup_menu(app: &AppHandle) -> tauri::Result<()> {
    // ── Yu Task menu ──────────────────────────────────────────
    let about_item   = MenuItem::with_id(app, "app_about",       "关于 Yu Task",  true, None::<&str>)?;
    let prefs_item   = MenuItem::with_id(app, "app_preferences", "偏好设置…",    true, Some("CmdOrCtrl+,"))?;
    let sep_a1       = PredefinedMenuItem::separator(app)?;
    let sep_a2       = PredefinedMenuItem::separator(app)?;
    let quit_item    = PredefinedMenuItem::quit(app, Some("退出 Yu Task"))?;

    let yutask_menu = SubmenuBuilder::new(app, "Yu Task")
        .item(&about_item)
        .item(&sep_a1)
        .item(&prefs_item)
        .item(&sep_a2)
        .item(&quit_item)
        .build()?;

    // ── 文件 menu ────────────────────────────────────────────
    let new_task_item  = MenuItem::with_id(app, "app_new_task",     "新建任务",   true, Some("CmdOrCtrl+N"))?;
    let close_item     = MenuItem::with_id(app, "app_close_window", "关闭窗口",   true, Some("CmdOrCtrl+W"))?;
    let sep_f1         = PredefinedMenuItem::separator(app)?;

    let file_menu = SubmenuBuilder::new(app, "文件")
        .item(&new_task_item)
        .item(&sep_f1)
        .item(&close_item)
        .build()?;

    // ── 窗口 menu ────────────────────────────────────────────
    let show_item   = MenuItem::with_id(app, "app_show_window", "显示 Yu Task", true, None::<&str>)?;
    let sep_w1      = PredefinedMenuItem::separator(app)?;
    let minimize    = PredefinedMenuItem::minimize(app, Some("最小化"))?;

    let window_menu = SubmenuBuilder::new(app, "窗口")
        .item(&show_item)
        .item(&sep_w1)
        .item(&minimize)
        .build()?;

    // ── Assemble ─────────────────────────────────────────────
    let menu = MenuBuilder::new(app)
        .item(&yutask_menu)
        .item(&file_menu)
        .item(&window_menu)
        .build()?;

    app.set_menu(menu)?;

    app.on_menu_event(|app, event| match event.id().as_ref() {
        "app_about" => open_about_window(app),
        "app_preferences" => open_settings_window(app),
        "app_new_task" => {
            show_main_window(app);
            app.emit("tray-new-task", ()).ok();
        }
        "app_close_window" => {
            if let Some(win) = app.get_webview_window("main") {
                win.hide().ok();
            }
        }
        "app_show_window" => show_main_window(app),
        _ => {}
    });

    Ok(())
}

pub fn open_about_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("about") {
        win.show().ok();
        win.set_focus().ok();
        return;
    }
    WebviewWindowBuilder::new(
        app,
        "about",
        WebviewUrl::App("index.html?window=about".into()),
    )
    .title("关于 Yu Task")
    .inner_size(400.0, 380.0)
    .resizable(false)
    .center()
    .build()
    .ok();
}

pub fn open_settings_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("settings") {
        win.show().ok();
        win.set_focus().ok();
        return;
    }
    WebviewWindowBuilder::new(
        app,
        "settings",
        WebviewUrl::App("index.html?window=settings".into()),
    )
    .title("偏好设置")
    .inner_size(420.0, 320.0)
    .resizable(false)
    .center()
    .build()
    .ok();
}

fn show_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        win.show().ok();
        win.set_focus().ok();
    }
}
