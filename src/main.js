import { World } from "./physics/engine.js";
import { Ball } from "./physics/ball.js";
import { Rope } from "./physics/rope.js";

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
// State
// ---------------------------------------------------------------------------
// Anchor mode: "floating" (movable point) | "taskbar" (pinned to bottom edge).
let anchorMode = "floating";
// Floating-mode anchor position in CSS pixels. x<0 means "center on first run".
let floatingAnchor = { x: -1, y: 56 };

const world = new World({ bounds: { w: viewW, h: viewH } });

const ball = new Ball(viewW / 2, 320, 36);
world.addPoint(ball.point);

const rope = new Rope(world, anchorTarget(), ball.point, {
  segments: 16,
  stiffness: 0.9,
});

function anchorTarget() {
  if (anchorMode === "taskbar") {
    return { x: viewW / 2, y: viewH - 8 };
  }
  const x = floatingAnchor.x < 0 ? viewW / 2 : floatingAnchor.x;
  return { x, y: floatingAnchor.y };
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
  // In floating mode, draw a subtle ring to hint that the anchor is movable.
  if (anchorMode === "floating") {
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

  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.92, r * 0.85, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.fill();

  const grad = ctx.createRadialGradient(
    x - r * 0.35,
    y - r * 0.4,
    r * 0.15,
    x,
    y,
    r
  );
  grad.addColorStop(0, "#ff8a5b");
  grad.addColorStop(0.55, "#ff5a4d");
  grad.addColorStop(1, "#c0282d");

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, r - 1, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.36, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
  ctx.fill();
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
// Pointer interaction: drag ball, throw, cut, reconnect, move anchor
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
  // Anchor drag takes priority in floating mode.
  if (anchorMode === "floating" && nearAnchor(e.clientX, e.clientY)) {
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
    floatingAnchor.x = Math.max(12, Math.min(viewW - 12, e.clientX));
    floatingAnchor.y = Math.max(12, Math.min(viewH - 12, e.clientY));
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
// Actions shared with the tray menu
// ---------------------------------------------------------------------------
function setAnchorMode(mode) {
  if (mode !== "floating" && mode !== "taskbar") return;
  anchorMode = mode;
  if (!rope.attached) rope.reconnect();
  applyAnchor();
  saveSettings();
}

function resetPosition() {
  floatingAnchor = { x: viewW / 2, y: 56 };
  if (!rope.attached) rope.reconnect();
  applyAnchor();
  const t = anchorTarget();
  ball.point.place(t.x, t.y + 264);
  saveSettings();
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
// Tauri integration: settings persistence, tray events, click-through.
// ---------------------------------------------------------------------------
const TAURI = window.__TAURI__;

let saveTimer = null;
function saveSettings() {
  if (!TAURI) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    TAURI.core
      .invoke("save_settings", {
        settings: {
          anchor_mode: anchorMode,
          anchor_x: floatingAnchor.x,
          anchor_y: floatingAnchor.y,
        },
      })
      .catch(() => {});
  }, 250);
}

async function loadSettings() {
  if (!TAURI) return;
  try {
    const s = await TAURI.core.invoke("load_settings");
    if (s && (s.anchor_mode === "floating" || s.anchor_mode === "taskbar")) {
      anchorMode = s.anchor_mode;
      floatingAnchor = { x: s.anchor_x ?? -1, y: s.anchor_y ?? 56 };
      applyAnchor();
    }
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
    if (anchorMode === "floating" && nearAnchor(cx, cy, 12)) return true;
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

  loadSettings();
} else {
  console.info("[WinFidget] Tauri runtime not detected - running in browser preview mode.");
}
