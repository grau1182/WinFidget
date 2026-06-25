import { World } from "./physics/engine.js";
import { Ball } from "./physics/ball.js";
import { Rope } from "./physics/rope.js";
import { getSkin, drawCustomSkin } from "./renderer/skins.js";

// ---------------------------------------------------------------------------
// Canvas setup
// ---------------------------------------------------------------------------
const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const hint = document.getElementById("hint");

let dpr = window.devicePixelRatio || 1;
let viewW = window.innerWidth;
let viewH = window.innerHeight;

// ---------------------------------------------------------------------------
// Configuration (mirrors the Rust Settings struct)
// ---------------------------------------------------------------------------
const config = {
  anchor_mode: "floating",
  anchor_x: -1,
  anchor_y: 56,
  gravity: 2600,
  bounce: 0.55,
  drag: 0.992,
  rope_length: 264,
  rope_stiffness: 0.9,
  skin: "classic",
  custom_skin: null,
  shortcuts: {
    toggle: "CmdOrCtrl+Shift+F",
    toggle_cut: "CmdOrCtrl+Shift+X",
    reset: "CmdOrCtrl+Shift+R",
    zero_gravity: "CmdOrCtrl+Shift+G",
  },
};

let zeroGravity = false;
let customImage = null;
let customImageSrc = null;

// ---------------------------------------------------------------------------
// World, ball and rope
// ---------------------------------------------------------------------------
const world = new World({
  bounds: { w: viewW, h: viewH },
  gravity: config.gravity,
  bounce: config.bounce,
  drag: config.drag,
});

const ball = new Ball(viewW / 2, 320, 36);
world.addPoint(ball.point);

const rope = new Rope(world, anchorTarget(), ball.point, {
  segments: 16,
  stiffness: config.rope_stiffness,
  length: config.rope_length,
});

function anchorTarget() {
  if (config.anchor_mode === "taskbar") {
    return { x: viewW / 2, y: viewH - 8 };
  }
  const x = config.anchor_x < 0 ? viewW / 2 : config.anchor_x;
  return { x, y: config.anchor_y };
}

function applyAnchor() {
  const t = anchorTarget();
  rope.setAnchor(t.x, t.y);
}

function resize() {
  dpr = window.devicePixelRatio || 1;
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = viewW + "px";
  canvas.style.height = viewH + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  world.setBounds(viewW, viewH);
  applyAnchor();
}

window.addEventListener("resize", resize);
resize();

// ---------------------------------------------------------------------------
// Apply / persist configuration
// ---------------------------------------------------------------------------
function applyConfig(partial) {
  Object.assign(config, partial);
  if (partial.shortcuts) {
    config.shortcuts = { ...config.shortcuts, ...partial.shortcuts };
  }

  world.gravity = zeroGravity ? 0 : config.gravity;
  world.bounce = config.bounce;
  world.drag = config.drag;
  rope.setLength(config.rope_length);
  rope.setStiffness(config.rope_stiffness);

  if (config.skin === "custom" && config.custom_skin) {
    if (customImageSrc !== config.custom_skin) {
      customImageSrc = config.custom_skin;
      customImage = new Image();
      customImage.src = config.custom_skin;
    }
  }

  applyAnchor();
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function drawRope() {
  const chain = rope.chain();
  if (!chain) return;

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(chain[0].x, chain[0].y);
  for (let i = 1; i < chain.length; i++) ctx.lineTo(chain[i].x, chain[i].y);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.25)";
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.strokeStyle = "rgba(210, 214, 226, 0.95)";
  ctx.lineWidth = 3;
  ctx.stroke();

  drawAnchor(chain[0]);
}

function drawAnchor(a) {
  ctx.beginPath();
  ctx.arc(a.x, a.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(150, 156, 170, 0.95)";
  ctx.fill();
  if (config.anchor_mode === "floating") {
    ctx.beginPath();
    ctx.arc(a.x, a.y, 11, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawBall() {
  const { x, y } = ball;
  const r = ball.radius;

  // Shared drop shadow.
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.92, r * 0.85, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.fill();

  if (config.skin === "custom") {
    drawCustomSkin(ctx, customImage, x, y, r);
  } else {
    getSkin(config.skin).draw(ctx, x, y, r);
  }
}

function render() {
  ctx.clearRect(0, 0, viewW, viewH);
  drawRope();
  drawBall();
}

// ---------------------------------------------------------------------------
// Fixed-timestep loop
// ---------------------------------------------------------------------------
const FIXED_DT = 1 / 120;
let accumulator = 0;
let last = performance.now();

function loop(now) {
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.1) elapsed = 0.1;
  accumulator += elapsed;

  while (accumulator >= FIXED_DT) {
    if (draggingBall) followPointer();
    world.step(FIXED_DT);
    accumulator -= FIXED_DT;
  }

  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ---------------------------------------------------------------------------
// Pointer interaction
// ---------------------------------------------------------------------------
let draggingBall = false;
let draggingAnchor = false;
let dragOffset = { x: 0, y: 0 };
let pointerTarget = { x: 0, y: 0 };

function nearAnchor(px, py, pad = 12) {
  const a = rope.anchor;
  return Math.hypot(px - a.x, py - a.y) <= 7 + pad;
}

function followPointer() {
  const nx = pointerTarget.x + dragOffset.x;
  const ny = pointerTarget.y + dragOffset.y;
  ball.point.ox = ball.point.x;
  ball.point.oy = ball.point.y;
  ball.point.x = nx;
  ball.point.y = ny;
}

canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  if (config.anchor_mode === "floating" && nearAnchor(e.clientX, e.clientY)) {
    draggingAnchor = true;
    canvas.setPointerCapture(e.pointerId);
    hideHint();
    return;
  }
  if (ball.contains(e.clientX, e.clientY)) {
    draggingBall = true;
    ball.point.pinned = true;
    dragOffset.x = ball.point.x - e.clientX;
    dragOffset.y = ball.point.y - e.clientY;
    pointerTarget.x = e.clientX;
    pointerTarget.y = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    hideHint();
  }
});

canvas.addEventListener("pointermove", (e) => {
  if (draggingAnchor) {
    config.anchor_x = Math.max(12, Math.min(viewW - 12, e.clientX));
    config.anchor_y = Math.max(12, Math.min(viewH - 12, e.clientY));
    applyAnchor();
    return;
  }
  if (draggingBall) {
    pointerTarget.x = e.clientX;
    pointerTarget.y = e.clientY;
  }
});

function endDrag(e) {
  if (draggingAnchor) {
    draggingAnchor = false;
    saveSettings();
  }
  if (draggingBall) {
    draggingBall = false;
    ball.point.pinned = false;
  }
  if (e && e.pointerId !== undefined) {
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch (_) {}
  }
}

canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

window.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  rope.cut();
  hideHint();
});

canvas.addEventListener("dblclick", (e) => {
  if (e.button !== 0) return;
  rope.reconnect();
  hideHint();
});

// ---------------------------------------------------------------------------
// Shared actions (tray / shortcuts / settings)
// ---------------------------------------------------------------------------
function setAnchorMode(mode) {
  if (mode !== "floating" && mode !== "taskbar") return;
  config.anchor_mode = mode;
  if (!rope.attached) rope.reconnect();
  applyAnchor();
  saveSettings();
}

function resetPosition() {
  config.anchor_x = viewW / 2;
  config.anchor_y = 56;
  if (!rope.attached) rope.reconnect();
  applyAnchor();
  const t = anchorTarget();
  ball.point.place(t.x, t.y + config.rope_length);
  saveSettings();
}

function toggleCut() {
  if (rope.attached) rope.cut();
  else rope.reconnect();
}

function toggleZeroGravity() {
  zeroGravity = !zeroGravity;
  world.gravity = zeroGravity ? 0 : config.gravity;
}

// ---------------------------------------------------------------------------
// Onboarding hint
// ---------------------------------------------------------------------------
let hintTimer = setTimeout(hideHint, 6000);
function hideHint() {
  if (!hint) return;
  hint.classList.add("hidden");
  clearTimeout(hintTimer);
}

// ---------------------------------------------------------------------------
// Tauri integration
// ---------------------------------------------------------------------------
const TAURI = window.__TAURI__;

let saveTimer = null;
function saveSettings() {
  if (!TAURI) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    TAURI.core.invoke("save_settings", { settings: config }).catch(() => {});
  }, 250);
}

async function loadSettings() {
  if (!TAURI) return;
  try {
    const s = await TAURI.core.invoke("load_settings");
    if (s) applyConfig(s);
  } catch (_) {}
}

if (TAURI) {
  const appWindow = TAURI.window.getCurrentWindow();
  let ignoring = null;
  let winOffset = { x: 0, y: 0 };
  let scale = window.devicePixelRatio || 1;

  async function setIgnore(value) {
    if (ignoring === value) return;
    ignoring = value;
    try {
      await appWindow.setIgnoreCursorEvents(value);
    } catch (_) {}
  }

  async function refreshWindowMetrics() {
    try {
      scale = await appWindow.scaleFactor();
      const pos = await appWindow.outerPosition();
      winOffset = { x: pos.x, y: pos.y };
    } catch (_) {}
  }

  function isInteractive(cx, cy) {
    if (draggingBall || draggingAnchor) return true;
    if (ball.contains(cx, cy, 8)) return true;
    if (config.anchor_mode === "floating" && nearAnchor(cx, cy, 12)) return true;
    return false;
  }

  refreshWindowMetrics();
  appWindow.onMoved(refreshWindowMetrics);
  appWindow.onResized(refreshWindowMetrics);

  setIgnore(true);

  TAURI.event.listen("cursor-pos", (event) => {
    const cx = (event.payload.x - winOffset.x) / scale;
    const cy = (event.payload.y - winOffset.y) / scale;
    setIgnore(!isInteractive(cx, cy));
  });

  TAURI.event.listen("set-anchor-mode", (event) => setAnchorMode(event.payload));
  TAURI.event.listen("reset", () => resetPosition());
  TAURI.event.listen("shortcut-toggle-cut", () => toggleCut());
  TAURI.event.listen("shortcut-zero-gravity", () => toggleZeroGravity());

  // Live updates coming from the settings window.
  TAURI.event.listen("apply-config", (event) => {
    applyConfig(event.payload || {});
    saveSettings();
  });

  loadSettings();
} else {
  console.info("[WinFidget] Tauri runtime not detected - running in browser preview mode.");
}
