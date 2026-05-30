use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            // Position the pet window at the bottom-right of the screen
            if let Some(window) = app.get_webview_window("pet") {
                if let Ok(Some(monitor)) = window.primary_monitor() {
                    let monitor_size = monitor.size();
                    let window_size = window.outer_size().unwrap();
                    let x = (monitor_size.width as i32).saturating_sub(window_size.width as i32 + 20);
                    let y = (monitor_size.height as i32).saturating_sub(window_size.height as i32 + 80);
                    let _ = window.set_position(tauri::PhysicalPosition::new(x.max(0), y.max(0)));
                }
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
