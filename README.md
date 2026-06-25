# WinFidget

A lightweight desktop **fidget ball** for Windows, inspired by O™ (ofidget.com).
A ball on a string lives on top of your desktop with realistic physics: drag it,
fling it, cut the string and watch it drop, then reconnect it.

Built with **Tauri v2** (Rust backend + HTML/Canvas frontend). The installer is
tiny (~a few MB) because it uses the OS-native WebView instead of bundling a
browser.

> Status: **MVP (Phases 1-2)** — transparent always-on-top overlay, Verlet
> physics for the ball and rope, and mouse interactions (drag / throw / cut /
> reconnect). System tray, taskbar anchoring, skins, settings and extras are
> planned for later phases.

## Features in this MVP

- Transparent, borderless, always-on-top overlay window.
- Selective click-through: clicks pass through empty areas; only the ball
  captures the cursor.
- Verlet-integration physics engine (gravity, air drag, edge bounce).
- Multi-segment rope with pendulum behavior, anchored near the top center.
- Mouse interactions:
  - **Drag**: hold left button on the ball and move it.
  - **Throw**: release while moving to fling it with inertia.
  - **Cut**: right click to detach the ball (it falls with gravity).
  - **Reconnect**: double click to re-tie the rope.

## Documentation

PDF + HTML docs live under `docs/`:

- **Feature & controls guide** (short):
  [HTML](docs/guia/winfidget-guia.html) ·
  [PDF](docs/guia/WinFidget-Guia.pdf)
- **User manual** — every quality with diagrams of what each setting does:
  [HTML](docs/manuales/winfidget-manual.html) ·
  [PDF](docs/manuales/WinFidget-Manual.pdf)
- **Windows build/run guide** — make the `.exe` / `.msi`:
  [HTML](docs/windows/winfidget-windows.html) ·
  [PDF](docs/windows/WinFidget-Windows.pdf)

Regenerate any PDF from its HTML with the helper script (macOS, needs Chrome):

```bash
bash scripts/gen-pdf.sh docs/manuales/winfidget-manual.html docs/manuales/WinFidget-Manual.pdf
```

## Requirements

- [Node.js](https://nodejs.org/) 18+
- [Rust](https://www.rust-lang.org/tools/install) (stable)
- Platform WebView:
  - Windows 10/11: WebView2 (preinstalled on current Windows)
  - macOS: WKWebView (built in) — used for local preview/development

## Develop / preview locally

```bash
npm install
npm run dev      # = tauri dev
```

This launches the overlay. On macOS it runs as a development preview using
WKWebView; Windows-specific behavior (taskbar anchoring, WebView2 specifics) is
validated on Windows via CI/installer.

### Icons

App icons are generated from a script (no external deps):

```bash
node scripts/gen-icon.cjs   # creates app-icon.png
npm run icon                # = tauri icon app-icon.png -> src-tauri/icons/*
```

## Build the Windows installer

The `.msi` / `.exe` cannot be produced reliably from macOS. Use **GitHub
Actions**: the workflow at `.github/workflows/build-windows.yml` builds on a
`windows-latest` runner and uploads the installers as artifacts.

1. Push this repository to GitHub.
2. The workflow runs on push, or trigger it manually from the **Actions** tab
   (`Build Windows Installer` → *Run workflow*).
3. Download the `winfidget-windows-installers` artifact.

To build on an actual Windows machine instead:

```bash
npm install
npm run build    # = tauri build  -> src-tauri/target/release/bundle/
```

## Project structure

```
WinFidget/
├── package.json
├── scripts/
│   ├── gen-icon.cjs              # dependency-free icon generator
│   └── gen-pdf.sh                # HTML -> PDF (headless Chrome)
├── docs/                         # guia/ + manuales/ + windows/ (HTML + PDF)
├── .github/workflows/build-windows.yml
├── src-tauri/                    # Rust backend (Tauri v2)
│   ├── Cargo.toml
│   ├── build.rs
│   ├── tauri.conf.json           # transparent / always-on-top / skipTaskbar
│   ├── capabilities/default.json # permissions (ACL)
│   └── src/{main.rs, lib.rs}     # cursor polling for click-through
└── src/                          # frontend (WebView)
    ├── index.html
    ├── style.css
    ├── main.js                   # loop, render, input, click-through wiring
    └── physics/
        ├── constraints.js        # Verlet point + distance constraint + bounds
        ├── engine.js             # the world (gravity, integration, solver)
        ├── ball.js
        └── rope.js
```

## License

MIT — free to use and share with the community.
