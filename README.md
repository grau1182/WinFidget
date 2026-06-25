# WinFidget

A lightweight desktop **fidget ball** for Windows, inspired by O™ (ofidget.com).
A ball on a string lives on top of your desktop with realistic physics: drag it,
fling it, tap it like a keepie-uppie, cut the string and watch it drop, then
reconnect it.

Built with **Tauri v2** (Rust backend + HTML/Canvas frontend). The installer is
tiny (~a few MB) because it uses the OS-native WebView instead of bundling a
browser.

> **Status: v0.2** — full feature set through Phase 5 plus tap/throw tuning and
> Windows overlay fixes. macOS is supported for development/preview; the Windows
> installer is built via GitHub Actions.

**Repository:** [github.com/grau1182/WinFidget](https://github.com/grau1182/WinFidget)

## Features

- Transparent, borderless, always-on-top overlay with selective click-through.
- Verlet physics: gravity, air drag, edge bounce, multi-segment rope, ball-to-ball collisions.
- **1–3 balls**, each with its own rope and skin.
- Mouse interactions:
  - **Drag & throw** — hold left button, move and release to launch with inertia.
  - **Tap** — quick left click on a free ball to bump it upward (keepie-uppie).
  - **Cut / reconnect** — right click toggles the rope.
  - **Move anchor** — in floating mode, drag the knot at the top.
- **10 procedural skins** + custom PNG upload.
- **Settings panel** — physics, anchor mode, throw/tap power, skins, shortcuts.
- **System tray** — show/hide, settings, Zen mode, GIF recording, anchor modes.
- **Global keyboard shortcuts** (configurable).
- **Particles**, synthesized **sound**, **Zen mode**, **usage stats**, **GIF export**.

## Download for Windows (no build required)

You do **not** need Node.js or Rust on Windows just to **use** the app. GitHub
compiles the installers in the cloud:

1. Open **[Actions](https://github.com/grau1182/WinFidget/actions)** on the repo.
2. Select **Build Windows Installer** → open the latest green run (or click
   **Run workflow** on branch `main` to trigger a new build).
3. When finished, scroll to **Artifacts** and download
   **`winfidget-windows-installers`**.
4. Unzip and run the `.msi` or `-setup.exe` inside.

The workflow also runs automatically on every push to `main`. For a public
release page, tag a version and push:

```bash
git tag v0.2.0
git push origin v0.2.0
```

Then check **Releases** on GitHub after the workflow completes.

> **SmartScreen:** unsigned builds may show a warning — choose *More info* →
> *Run anyway*. This is normal without a code-signing certificate.

See the full step-by-step guide: [docs/windows/winfidget-windows.html](docs/windows/winfidget-windows.html)

## Documentation

PDF + HTML docs live under `docs/`:

| Doc | HTML | PDF |
|-----|------|-----|
| Feature & controls guide (short) | [guia](docs/guia/winfidget-guia.html) | [PDF](docs/guia/WinFidget-Guia.pdf) |
| User manual (every setting + diagrams) | [manual](docs/manuales/winfidget-manual.html) | [PDF](docs/manuales/WinFidget-Manual.pdf) |
| Windows build & download guide | [windows](docs/windows/winfidget-windows.html) | [PDF](docs/windows/WinFidget-Windows.pdf) |

Regenerate any PDF from its HTML (macOS, needs Chrome):

```bash
bash scripts/gen-pdf.sh docs/manuales/winfidget-manual.html docs/manuales/WinFidget-Manual.pdf
```

## Requirements (development only)

- [Node.js](https://nodejs.org/) 18+
- [Rust](https://www.rust-lang.org/tools/install) (stable)
- Platform WebView:
  - **Windows 10/11:** WebView2 (preinstalled on current Windows)
  - **macOS:** WKWebView — used for local preview/development

## Develop / preview locally

```bash
git clone https://github.com/grau1182/WinFidget.git
cd WinFidget
npm install
npm run dev      # = tauri dev
```

On macOS this runs as a development preview. Windows-specific behavior (WebView2,
click-through, taskbar anchoring) is validated on Windows or via CI.

### Icons

```bash
node scripts/gen-icon.cjs   # creates app-icon.png
npm run icon                # = tauri icon app-icon.png -> src-tauri/icons/*
```

## Build the Windows installer

### Option A — GitHub Actions (recommended from macOS)

Push to `main` or trigger **Build Windows Installer** manually in the
[Actions](https://github.com/grau1182/WinFidget/actions) tab. Download the
`winfidget-windows-installers` artifact.

Workflow file: `.github/workflows/build-windows.yml`

### Option B — Build on a Windows machine

```bash
npm install
npm run build    # = tauri build  -> src-tauri/target/release/bundle/
```

Output:

```
src-tauri/target/release/WinFidget.exe          # portable
src-tauri/target/release/bundle/msi/*.msi       # WiX installer
src-tauri/target/release/bundle/nsis/*-setup.exe  # NSIS installer
```

## Project structure

```
WinFidget/
├── package.json
├── scripts/
│   ├── gen-icon.cjs              # dependency-free icon generator
│   └── gen-pdf.sh                # HTML -> PDF (headless Chrome)
├── docs/
│   ├── guia/                     # short feature guide (HTML + PDF)
│   ├── manuales/                 # full user manual (HTML + PDF)
│   └── windows/                  # Windows build/download guide (HTML + PDF)
├── .github/workflows/build-windows.yml
├── src-tauri/                    # Rust backend (Tauri v2)
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   ├── capabilities/default.json
│   └── src/{main.rs, lib.rs}
└── src/                          # frontend (WebView)
    ├── index.html, style.css, main.js
    ├── settings.html, settings.js, settings.css
    ├── physics/                  # Verlet engine, ball, rope
    ├── renderer/                 # skins, particles, GIF encoder
    └── audio/                    # synthesized sound effects
```

## License

MIT — free to use and share with the community.
