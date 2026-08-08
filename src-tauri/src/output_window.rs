use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

#[tauri::command]
pub fn open_output_window(
    app: tauri::AppHandle,
    monitor_x: i32,
    monitor_y: i32,
    monitor_width: u32,
    monitor_height: u32,
) -> Result<(), String> {
    if let Some(existing) = app.get_webview_window("output") {
        existing.set_focus().map_err(|e| e.to_string())?;
        return Ok(());
    }

    let window = WebviewWindowBuilder::new(&app, "output", WebviewUrl::App("index.html#/output".into()))
        .title("Output")
        .decorations(false)
        .skip_taskbar(true)
        .position(monitor_x as f64, monitor_y as f64)
        .inner_size(monitor_width as f64, monitor_height as f64)
        .build()
        .map_err(|e| e.to_string())?;

    window.set_fullscreen(true).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn close_output_window(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("output") {
        w.close().map_err(|e| e.to_string())?;
    }
    Ok(())
}
