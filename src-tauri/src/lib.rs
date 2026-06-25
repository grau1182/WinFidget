use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
    Emitter, Manager, WindowEvent,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

#[derive(Clone, Serialize)]
struct CursorPos {
    x: f64,
    y: f64,
}

/// User-configurable keyboard shortcuts (accelerator strings).
#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
struct Shortcuts {
    toggle: String,
    toggle_cut: String,
    reset: String,
    zero_gravity: String,
}

impl Default for Shortcuts {
    fn default() -> Self {
        Shortcuts {
            toggle: "CmdOrCtrl+Shift+F".into(),
            toggle_cut: "CmdOrCtrl+Shift+X".into(),
            reset: "CmdOrCtrl+Shift+R".into(),
            zero_gravity: "CmdOrCtrl+Shift+G".into(),
        }
    }
}

/// Persisted user preferences.
#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
struct Settings {
    anchor_mode: String,
    anchor_x: f64,
    anchor_y: f64,
    gravity: f64,
    bounce: f64,
    drag: f64,
    rope_length: f64,
    rope_stiffness: f64,
    throw_power: f64,
    tap_power: f64,
    skin: String,
    custom_skin: Option<String>,
    shortcuts: Shortcuts,
    ball_count: u32,
    sound_volume: f64,
    sound_muted: bool,
    particles: bool,
    zen: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            anchor_mode: "floating".into(),
            anchor_x: -1.0,
            anchor_y: 56.0,
            gravity: 2600.0,
            bounce: 0.55,
            drag: 0.992,
            rope_length: 264.0,
            rope_stiffness: 0.9,
            throw_power: 1.0,
            tap_power: 1.0,
            skin: "classic".into(),
            custom_skin: None,
            shortcuts: Shortcuts::default(),
            ball_count: 1,
            sound_volume: 0.5,
            sound_muted: false,
            particles: true,
            zen: false,
        }
    }
}

/// Usage statistics.
#[derive(Clone, Serialize, Deserialize, Default)]
#[serde(default)]
struct Stats {
    time_seconds: f64,
    throws: u64,
    taps: u64,
    bounces: u64,
    cuts: u64,
    max_speed: f64,
}

fn config_file(app: &tauri::AppHandle, name: &str) -> Result<std::path::PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).ok();
    Ok(dir.join(name))
}

#[tauri::command]
fn load_settings(app: tauri::AppHandle) -> Settings {
    match config_file(&app, "settings.json")
        .and_then(|p| std::fs::read_to_string(p).map_err(|e| e.to_string()))
    {
        Ok(contents) => serde_json::from_str(&contents).unwrap_or_default(),
        Err(_) => Settings::default(),
    }
}

#[tauri::command]
fn save_settings(app: tauri::AppHandle, settings: Settings) -> Result<(), String> {
    let path = config_file(&app, "settings.json")?;
    let json = serde_json::to_string_pretty(&settings).map_err(|e| e.to_string())?;
    std::fs::write(path, json).map_err(|e| e.to_string())
}

#[tauri::command]
fn load_stats(app: tauri::AppHandle) -> Stats {
    match config_file(&app, "stats.json")
        .and_then(|p| std::fs::read_to_string(p).map_err(|e| e.to_string()))
    {
        Ok(contents) => serde_json::from_str(&contents).unwrap_or_default(),
        Err(_) => Stats::default(),
    }
}

#[tauri::command]
fn save_stats(app: tauri::AppHandle, stats: Stats) -> Result<(), String> {
    let path = config_file(&app, "stats.json")?;
    let json = serde_json::to_string_pretty(&stats).map_err(|e| e.to_string())?;
    std::fs::write(path, json).map_err(|e| e.to_string())
}

#[tauri::command]
fn save_gif(app: tauri::AppHandle, bytes: Vec<u8>) -> Result<String, String> {
    let dir = app
        .path()
        .download_dir()
        .or_else(|_| app.path().home_dir())
        .map_err(|e| e.to_string())?;
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let path = dir.join(format!("winfidget-{}.gif", stamp));
    std::fs::write(&path, &bytes).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
fn apply_shortcuts(app: tauri::AppHandle, shortcuts: Shortcuts) {
    register_shortcuts(&app, &shortcuts);
}

/// Toggle click-through without the flicker that the default
/// `set_ignore_cursor_events` causes on Windows. On Windows it flips only the
/// `WS_EX_TRANSPARENT` hit-test bit (keeping `WS_EX_LAYERED`) so the transparent
/// surface is never recomposed. Other platforms fall back to the Tauri API.
#[tauri::command]
fn set_click_through(window: tauri::WebviewWindow, ignore: bool) -> Result<(), String> {
    #[cfg(windows)]
    {
        use windows_sys::Win32::Foundation::HWND;
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_LAYERED, WS_EX_TRANSPARENT,
        };
        let hwnd: HWND = window.hwnd().map_err(|e| e.to_string())?.0 as HWND;
        unsafe {
            let mut ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            ex |= WS_EX_LAYERED as isize;
            if ignore {
                ex |= WS_EX_TRANSPARENT as isize;
            } else {
                ex &= !(WS_EX_TRANSPARENT as isize);
            }
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex);
        }
        Ok(())
    }
    #[cfg(not(windows))]
    {
        window
            .set_ignore_cursor_events(ignore)
            .map_err(|e| e.to_string())
    }
}

#[tauri::command]
fn open_settings(app: tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("settings") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn toggle_visibility(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        if window.is_visible().unwrap_or(true) {
            let _ = window.hide();
        } else {
            let _ = window.show();
        }
    }
}

fn do_action(app: &tauri::AppHandle, action: &str) {
    match action {
        "toggle" => toggle_visibility(app),
        "toggle_cut" => {
            let _ = app.emit("shortcut-toggle-cut", ());
        }
        "reset" => {
            let _ = app.emit("reset", ());
        }
        "zero_gravity" => {
            let _ = app.emit("shortcut-zero-gravity", ());
        }
        _ => {}
    }
}

fn register_shortcuts(app: &tauri::AppHandle, shortcuts: &Shortcuts) {
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();

    let pairs = [
        ("toggle", shortcuts.toggle.clone()),
        ("toggle_cut", shortcuts.toggle_cut.clone()),
        ("reset", shortcuts.reset.clone()),
        ("zero_gravity", shortcuts.zero_gravity.clone()),
    ];

    for (action, accel) in pairs {
        if accel.trim().is_empty() {
            continue;
        }
        let action = action.to_string();
        let _ = gs.on_shortcut(accel.as_str(), move |app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                do_action(app, &action);
            }
        });
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            load_settings,
            save_settings,
            load_stats,
            save_stats,
            save_gif,
            apply_shortcuts,
            set_click_through,
            open_settings
        ])
        .setup(|app| {
            let handle = app.handle().clone();

            // --- System tray ---
            let toggle = MenuItem::with_id(app, "toggle", "Mostrar / Ocultar", true, None::<&str>)?;
            let settings_item =
                MenuItem::with_id(app, "settings", "Abrir configuración", true, None::<&str>)?;
            let zen = MenuItem::with_id(app, "zen", "Modo Zen", true, None::<&str>)?;
            let record = MenuItem::with_id(app, "record", "Grabar GIF (3s)", true, None::<&str>)?;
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
                    &settings_item,
                    &PredefinedMenuItem::separator(app)?,
                    &zen,
                    &record,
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
                    "settings" => open_settings(app.clone()),
                    "zen" => {
                        let _ = app.emit("toggle-zen", ());
                    }
                    "record" => {
                        let _ = app.emit("record-gif", ());
                    }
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

            // Keep the settings window alive across closes (hide instead).
            if let Some(settings_win) = app.get_webview_window("settings") {
                let win = settings_win.clone();
                settings_win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = win.hide();
                    }
                });
            }

            let settings = load_settings(app.handle().clone());
            register_shortcuts(app.handle(), &settings.shortcuts);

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
