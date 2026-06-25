use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
    Emitter, Manager,
};

/// Global cursor position relative to the top-left corner of the desktop,
/// in physical pixels. Emitted to the frontend so it can decide whether the
/// cursor is over the fidget ball (capture input) or over empty space
/// (let clicks pass through).
#[derive(Clone, Serialize)]
struct CursorPos {
    x: f64,
    y: f64,
}

/// Persisted user preferences.
#[derive(Clone, Serialize, Deserialize)]
struct Settings {
    /// "floating" (movable anchor point) or "taskbar" (anchored to bottom edge).
    anchor_mode: String,
    /// Floating-mode anchor position, in CSS pixels.
    anchor_x: f64,
    anchor_y: f64,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            anchor_mode: "floating".into(),
            anchor_x: -1.0, // -1 => let the frontend center it on first run
            anchor_y: 56.0,
        }
    }
}

fn settings_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).ok();
    Ok(dir.join("settings.json"))
}

#[tauri::command]
fn load_settings(app: tauri::AppHandle) -> Settings {
    match settings_path(&app).and_then(|p| std::fs::read_to_string(p).map_err(|e| e.to_string())) {
        Ok(contents) => serde_json::from_str(&contents).unwrap_or_default(),
        Err(_) => Settings::default(),
    }
}

#[tauri::command]
fn save_settings(app: tauri::AppHandle, settings: Settings) -> Result<(), String> {
    let path = settings_path(&app)?;
    let json = serde_json::to_string_pretty(&settings).map_err(|e| e.to_string())?;
    std::fs::write(path, json).map_err(|e| e.to_string())
}

fn toggle_visibility(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        if window.is_visible().unwrap_or(true) {
            let _ = window.hide();
        } else {
            let _ = window.show();
            let _ = window.set_focus();
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![load_settings, save_settings])
        .setup(|app| {
            let handle = app.handle().clone();

            // --- System tray ---
            let toggle = MenuItem::with_id(app, "toggle", "Mostrar / Ocultar", true, None::<&str>)?;
            let mode_floating =
                MenuItem::with_id(app, "mode_floating", "Modo anclaje: Flotante", true, None::<&str>)?;
            let mode_taskbar =
                MenuItem::with_id(app, "mode_taskbar", "Modo anclaje: Taskbar", true, None::<&str>)?;
            let reset = MenuItem::with_id(app, "reset", "Resetear posición", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Salir", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[
                    &toggle,
                    &PredefinedMenuItem::separator(app)?,
                    &mode_floating,
                    &mode_taskbar,
                    &PredefinedMenuItem::separator(app)?,
                    &reset,
                    &PredefinedMenuItem::separator(app)?,
                    &quit,
                ],
            )?;

            let _tray = TrayIconBuilder::with_id("main-tray")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("WinFidget")
                .menu(&menu)
                .show_menu_on_left_click(true)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "toggle" => toggle_visibility(app),
                    "mode_floating" => {
                        let _ = app.emit("set-anchor-mode", "floating");
                    }
                    "mode_taskbar" => {
                        let _ = app.emit("set-anchor-mode", "taskbar");
                    }
                    "reset" => {
                        let _ = app.emit("reset", ());
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .build(app)?;

            // --- Click-through cursor polling (see frontend main.js) ---
            std::thread::spawn(move || loop {
                if let Ok(pos) = handle.cursor_position() {
                    let _ = handle.emit("cursor-pos", CursorPos { x: pos.x, y: pos.y });
                }
                std::thread::sleep(Duration::from_millis(16));
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running WinFidget");
}
