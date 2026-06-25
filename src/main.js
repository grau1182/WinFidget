import { World } from "./physics/engine.js";
import { Ball } from "./physics/ball.js";
import { Rope } from "./physics/rope.js";
import { getSkin, drawCustomSkin } from "./renderer/skins.js";
import { ParticleSystem } from "./renderer/particles.js";
import { sounds } from "./audio/sounds.js";
import { encodeGIF } from "./renderer/gif.js";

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
  throw_power: 1,
  tap_power: 1,
  skin: "classic",
  custom_skin: null,
  shortcuts: {},
  ball_count: 1,
  sound_volume: 0.5,
  sound_muted: false,
  particles: true,
  zen: false,
};

const BALL_COLORS = ["#ff6f5f", "#19f0ff", "#7ad0ff"];
const BALL_SKINS = ["classic", "neon", "planet"];
const BALL_RADIUS = 36;

let zeroGravity = false;
let customImage = null;
let customImageSrc = null;

const particles = new ParticleSystem();

// Usage statistics.
const stats = {
  time_seconds: 0,
  throws: 0,
  taps: 0,
  bounces: 0,
  cuts: 0,
  max_speed: 0,
};

// ---------------------------------------------------------------------------
// World and balls
// ---------------------------------------------------------------------------
const world = new World({
  bounds: { w: viewW, h: viewH },
  gravity: config.gravity,
  bounce: config.bounce,
  drag: config.drag,
  iterations: 16,
});

let balls = [];

function anchorTarget() {
  if (config.anchor_mode === "taskbar") return { x: viewW / 2, y: viewH - 8 };
  const x = config.anchor_x < 0 ? viewW / 2 : config.anchor_x;
  return { x, y: config.anchor_y };
}

function buildBalls(count) {
  world.points.length = 0;
  world.constraints.length = 0;
  world.collidables.length = 0;
  balls = [];

  const t = anchorTarget();
  for (let i = 0; i < count; i++) {
    const offset = (i - (count - 1) / 2) * 44;
    const b = new Ball(t.x + offset, t.y + config.rope_length, BALL_RADIUS);
    world.addPoint(b.point);
    world.addCollidable(b.point);
    const rope = new Rope(world, t, b.point, {
      segments: 14,
      stiffness: config.rope_stiffness,
      length: config.rope_length,
    });
    balls.push({
      ball: b,
      rope,
      skinId: i === 0 ? config.skin : BALL_SKINS[i % BALL_SKINS.length],
      color: BALL_COLORS[i % BALL_COLORS.length],
      trail: [],
    });
  }
}

function applyAnchor() {
  const t = anchorTarget();
  for (const e of balls) e.rope.setAnchor(t.x, t.y);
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

buildBalls(config.ball_count);
window.addEventListener("resize", resize);
resize();

// ---------------------------------------------------------------------------
// Apply configuration
// ---------------------------------------------------------------------------
function effectiveGravity() {
  const base = zeroGravity ? 0 : config.gravity;
  return config.zen ? base * 0.3 : base;
}

function applyConfig(partial) {
  const prevCount = config.ball_count;
  Object.assign(config, partial);
  if (partial.shortcuts) config.shortcuts = { ...config.shortcuts, ...partial.shortcuts };

  world.bounce = config.bounce;
  world.drag = config.zen ? 0.985 : config.drag;
  world.gravity = effectiveGravity();

  if (partial.ball_count !== undefined && config.ball_count !== prevCount) {
    buildBalls(config.ball_count);
  }

  for (const e of balls) {
    e.rope.setLength(config.rope_length);
    e.rope.setStiffness(config.rope_stiffness);
  }
  if (balls[0]) balls[0].skinId = config.skin;

  if (config.skin === "custom" && config.custom_skin) {
    if (customImageSrc !== config.custom_skin) {
      customImageSrc = config.custom_skin;
      customImage = new Image();
      customImage.src = config.custom_skin;
    }
  }

  sounds.setVolume(config.sound_volume);
  sounds.setMuted(config.sound_muted);

  applyAnchor();
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function drawRope(e) {
  const chain = e.rope.chain();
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

  const a = chain[0];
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

function drawBall(e) {
  const { x, y } = e.ball;
  const r = e.ball.radius;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.92, r * 0.85, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.fill();

  if (e === balls[0] && config.skin === "custom") {
    drawCustomSkin(ctx, customImage, x, y, r);
  } else {
    getSkin(e.skinId).draw(ctx, x, y, r);
  }
}

function drawTrails() {
  for (const e of balls) {
    for (let i = 0; i < e.trail.length; i++) {
      const t = e.trail[i];
      const f = (i + 1) / e.trail.length;
      ctx.globalAlpha = f * 0.3;
      ctx.beginPath();
      ctx.arc(t.x, t.y, e.ball.radius * 0.5 * f, 0, Math.PI * 2);
      ctx.fillStyle = e.color;
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function render() {
  ctx.clearRect(0, 0, viewW, viewH);
  if (config.zen) {
    ctx.fillStyle = "rgba(10, 12, 20, 0.92)";
    ctx.fillRect(0, 0, viewW, viewH);
  }
  if (config.particles) drawTrails();
  for (const e of balls) drawRope(e);
  if (config.particles) particles.draw(ctx);
  for (const e of balls) drawBall(e);
  if (recording.active) drawRecIndicator();
}

// ---------------------------------------------------------------------------
// Fixed-timestep loop
// ---------------------------------------------------------------------------
const FIXED_DT = 1 / 120;
let accumulator = 0;
let last = performance.now();
let lastBounceSound = 0;

function loop(now) {
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.1) elapsed = 0.1;
  accumulator += elapsed;

  while (accumulator >= FIXED_DT) {
    if (draggingRef) followPointer();
    world.step(FIXED_DT);
    consumeEvents();
    accumulator -= FIXED_DT;
  }

  // Trails and stats (per rendered frame).
  if (config.particles) {
    for (const e of balls) {
      e.trail.push({ x: e.ball.x, y: e.ball.y });
      if (e.trail.length > 22) e.trail.shift();
    }
  }
  trackMaxSpeed();
  if (draggingRef) {
    stats.time_seconds += elapsed;
    saveStatsSoon();
  }

  particles.update();
  render();

  if (recording.active) maybeCaptureFrame(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

function nearestBallColor(x, y) {
  let best = "#ffd9a0";
  let bd = Infinity;
  for (const e of balls) {
    const d = Math.hypot(e.ball.x - x, e.ball.y - y);
    if (d < bd) {
      bd = d;
      best = e.color;
    }
  }
  return best;
}

function consumeEvents() {
  for (const ev of world.events) {
    if (ev.type === "edge") {
      stats.bounces++;
      if (config.particles) particles.burst(ev.x, ev.y, nearestBallColor(ev.x, ev.y), ev.speed);
      const now = performance.now();
      if (now - lastBounceSound > 45) {
        sounds.bounce(ev.speed);
        lastBounceSound = now;
      }
    } else if (ev.type === "collision") {
      if (config.particles) particles.burst(ev.x, ev.y, "#ffffff", ev.speed);
      sounds.collision(ev.speed);
    }
  }
  if (world.events.length) saveStatsSoon();
}

function trackMaxSpeed() {
  for (const e of balls) {
    const v = Math.hypot(e.ball.point.vx, e.ball.point.vy) / FIXED_DT;
    if (v > stats.max_speed) {
      stats.max_speed = v;
      saveStatsSoon();
    }
  }
}

// ---------------------------------------------------------------------------
// Pointer interaction
// ---------------------------------------------------------------------------
let draggingRef = null;
let draggingAnchor = false;
let dragOffset = { x: 0, y: 0 };
let pointerTarget = { x: 0, y: 0 };
let pressInfo = null; // { t, x, y } of the current left-button press
let lastMove = null; // { t, x, y } of the last pointermove while dragging
const throwVel = { x: 0, y: 0 }; // smoothed pointer velocity in px/s

// A press shorter than this and with less movement counts as a "tap".
const TAP_MS = 240;
const TAP_DIST = 8;
const TAP_UP = 800; // upward impulse (px/s) for a tap
const THROW_MIN_SPEED = 220; // px/s to count a throw
const MAX_THROW = 3200; // px/s cap, avoids tunnelling through walls
const STALE_MS = 90; // if no movement within this window before release, no throw

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function ballAt(x, y) {
  for (let i = balls.length - 1; i >= 0; i--) {
    if (balls[i].ball.contains(x, y)) return balls[i];
  }
  return null;
}

function nearAnchor(px, py, pad = 12) {
  if (!balls[0]) return false;
  const a = balls[0].rope.anchor;
  return Math.hypot(px - a.x, py - a.y) <= 7 + pad;
}

function followPointer() {
  const b = draggingRef.ball.point;
  const nx = pointerTarget.x + dragOffset.x;
  const ny = pointerTarget.y + dragOffset.y;
  b.ox = b.x;
  b.oy = b.y;
  b.x = nx;
  b.y = ny;
}

canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  if (config.anchor_mode === "floating" && !config.zen && nearAnchor(e.clientX, e.clientY)) {
    draggingAnchor = true;
    canvas.setPointerCapture(e.pointerId);
    hideHint();
    return;
  }
  const hit = ballAt(e.clientX, e.clientY);
  if (hit) {
    draggingRef = hit;
    hit.ball.point.pinned = true;
    dragOffset.x = hit.ball.point.x - e.clientX;
    dragOffset.y = hit.ball.point.y - e.clientY;
    pointerTarget.x = e.clientX;
    pointerTarget.y = e.clientY;
    pressInfo = { t: performance.now(), x: e.clientX, y: e.clientY };
    lastMove = { t: performance.now(), x: e.clientX, y: e.clientY };
    throwVel.x = 0;
    throwVel.y = 0;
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
  if (draggingRef) {
    pointerTarget.x = e.clientX;
    pointerTarget.y = e.clientY;
    const now = performance.now();
    if (lastMove) {
      const dt = (now - lastMove.t) / 1000;
      if (dt > 0.001) {
        const ivx = (e.clientX - lastMove.x) / dt;
        const ivy = (e.clientY - lastMove.y) / dt;
        // Exponential smoothing keeps the throw stable against jitter.
        throwVel.x = throwVel.x * 0.4 + ivx * 0.6;
        throwVel.y = throwVel.y * 0.4 + ivy * 0.6;
      }
    }
    lastMove = { t: now, x: e.clientX, y: e.clientY };
  }
});

function endDrag(e) {
  if (draggingAnchor) {
    draggingAnchor = false;
    saveSettings();
  }
  if (draggingRef) {
    const p = draggingRef.ball.point;
    p.pinned = false;
    const cx = e ? e.clientX : pointerTarget.x;
    const cy = e ? e.clientY : pointerTarget.y;
    const dur = pressInfo ? performance.now() - pressInfo.t : 999;
    const moved = pressInfo ? Math.hypot(cx - pressInfo.x, cy - pressInfo.y) : 0;

    if (dur < TAP_MS && moved < TAP_DIST) {
      // Quick tap: bump a free ball upward (keep-it-up juggling).
      if (!draggingRef.rope.attached) tapHop(draggingRef, pressInfo ? pressInfo.x : p.x);
    } else {
      // Drag release: launch with the measured pointer velocity. (The Verlet
      // velocity is unreliable here because the ball is pinned while dragged.)
      let vx = throwVel.x * config.throw_power;
      let vy = throwVel.y * config.throw_power;
      // If the pointer was held still just before releasing, don't launch.
      if (!lastMove || performance.now() - lastMove.t > STALE_MS) {
        vx = 0;
        vy = 0;
      }
      let speed = Math.hypot(vx, vy);
      if (speed > MAX_THROW) {
        const s = MAX_THROW / speed;
        vx *= s;
        vy *= s;
        speed = MAX_THROW;
      }
      p.setVelocity(vx * FIXED_DT, vy * FIXED_DT);
      if (speed > THROW_MIN_SPEED) {
        stats.throws++;
        sounds.whoosh(speed / 120);
        saveStatsSoon();
      }
    }
    draggingRef = null;
    pressInfo = null;
    lastMove = null;
  }
  if (e && e.pointerId !== undefined) {
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch (_) {}
  }
}

canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

// Right-click toggles the rope: cut when attached, reconnect when free. This
// keeps the double-click free so repeated taps don't accidentally reconnect.
window.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  const hit = ballAt(e.clientX, e.clientY);
  const target = hit || balls[0];
  if (!target) return;
  if (target.rope.attached) {
    target.rope.cut();
    stats.cuts++;
    sounds.cut();
    saveStatsSoon();
  } else {
    target.rope.reconnect();
  }
  hideHint();
});

// Quick upward impulse on a free ball, with a little horizontal control based
// on where (relative to its centre) it was tapped.
function tapHop(entry, clickX) {
  const p = entry.ball.point;
  const power = config.tap_power ?? 1;
  const hx = clamp((p.x - clickX) * 12 * power, -380 * power, 380 * power);
  p.setVelocity(hx * FIXED_DT, -TAP_UP * power * FIXED_DT);
  if (config.particles) {
    particles.burst(p.x, p.y + entry.ball.radius * 0.7, entry.color, 8);
  }
  sounds.bounce(6);
  stats.taps++;
  saveStatsSoon();
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && config.zen) toggleZen();
});

// ---------------------------------------------------------------------------
// Shared actions
// ---------------------------------------------------------------------------
function setAnchorMode(mode) {
  if (mode !== "floating" && mode !== "taskbar") return;
  config.anchor_mode = mode;
  for (const e of balls) if (!e.rope.attached) e.rope.reconnect();
  applyAnchor();
  saveSettings();
}

function resetPosition() {
  config.anchor_x = viewW / 2;
  config.anchor_y = 56;
  applyAnchor();
  const t = anchorTarget();
  for (let i = 0; i < balls.length; i++) {
    const e = balls[i];
    if (!e.rope.attached) e.rope.reconnect();
    const offset = (i - (balls.length - 1) / 2) * 44;
    e.ball.point.place(t.x + offset, t.y + config.rope_length);
    e.trail.length = 0;
  }
  saveSettings();
}

function toggleCut() {
  const anyAttached = balls.some((e) => e.rope.attached);
  for (const e of balls) {
    if (anyAttached && e.rope.attached) {
      e.rope.cut();
      stats.cuts++;
    } else if (!anyAttached) {
      e.rope.reconnect();
    }
  }
  if (anyAttached) {
    sounds.cut();
    saveStatsSoon();
  }
}

function toggleZeroGravity() {
  zeroGravity = !zeroGravity;
  world.gravity = effectiveGravity();
}

function toggleZen() {
  config.zen = !config.zen;
  world.gravity = effectiveGravity();
  world.drag = config.zen ? 0.985 : config.drag;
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
// GIF recording
// ---------------------------------------------------------------------------
const recording = {
  active: false,
  frames: [],
  lastCapture: 0,
  offCanvas: null,
  offCtx: null,
  offW: 0,
  offH: 0,
  total: 36,
  intervalMs: 66,
  delayCs: 7,
};

function startRecording() {
  if (recording.active) return;
  recording.offW = Math.min(320, Math.round(viewW));
  const scale = recording.offW / viewW;
  recording.offH = Math.round(viewH * scale);
  recording.offCanvas = document.createElement("canvas");
  recording.offCanvas.width = recording.offW;
  recording.offCanvas.height = recording.offH;
  recording.offCtx = recording.offCanvas.getContext("2d");
  recording.frames = [];
  recording.lastCapture = 0;
  recording.active = true;
}

function maybeCaptureFrame(now) {
  if (now - recording.lastCapture < recording.intervalMs) return;
  recording.lastCapture = now;
  const c = recording.offCtx;
  c.fillStyle = "#0a0c14";
  c.fillRect(0, 0, recording.offW, recording.offH);
  c.drawImage(canvas, 0, 0, recording.offW, recording.offH);
  const img = c.getImageData(0, 0, recording.offW, recording.offH);
  recording.frames.push(new Uint8ClampedArray(img.data));
  if (recording.frames.length >= recording.total) finalizeRecording();
}

async function finalizeRecording() {
  recording.active = false;
  const bytes = encodeGIF(recording.frames, recording.offW, recording.offH, recording.delayCs);
  recording.frames = [];
  if (!TAURI) return;
  try {
    const path = await TAURI.core.invoke("save_gif", { bytes: Array.from(bytes) });
    console.info("[WinFidget] GIF guardado en", path);
  } catch (err) {
    console.error("[WinFidget] Error al guardar GIF:", err);
  }
}

function drawRecIndicator() {
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "#ff3b30";
  ctx.beginPath();
  ctx.arc(viewW / 2 - 28, 24, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "13px -apple-system, 'Segoe UI', sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText("REC GIF", viewW / 2 - 16, 24);
  ctx.restore();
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

let statsTimer = null;
function saveStatsSoon() {
  if (!TAURI) return;
  clearTimeout(statsTimer);
  statsTimer = setTimeout(() => {
    TAURI.core.invoke("save_stats", { stats }).catch(() => {});
  }, 600);
}

async function loadSettings() {
  if (!TAURI) return;
  try {
    const s = await TAURI.core.invoke("load_settings");
    if (s) applyConfig(s);
  } catch (_) {}
}

async function loadStats() {
  if (!TAURI) return;
  try {
    const s = await TAURI.core.invoke("load_stats");
    if (s) Object.assign(stats, s);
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
      // Custom command: on Windows this toggles only WS_EX_TRANSPARENT (no
      // surface recomposition), which avoids the transparent-overlay flicker.
      await TAURI.core.invoke("set_click_through", { ignore: value });
    } catch (_) {
      try {
        await appWindow.setIgnoreCursorEvents(value);
      } catch (_) {}
    }
  }

  async function refreshWindowMetrics() {
    try {
      scale = await appWindow.scaleFactor();
      const pos = await appWindow.outerPosition();
      winOffset = { x: pos.x, y: pos.y };
    } catch (_) {}
  }

  // A generous hover pad keeps detection stable while the ball jiggles, and a
  // time-based grace period stops the rapid ignore on/off toggling that makes
  // Windows' compositor flicker the transparent overlay.
  const HOVER_PAD = 16;
  const INTERACTIVE_GRACE = 180; // ms to stay interactive after last contact
  let interactiveUntil = 0;

  function isInteractive(cx, cy) {
    if (config.zen) return true;
    if (draggingRef || draggingAnchor) return true;
    if (balls.some((e) => e.ball.contains(cx, cy, HOVER_PAD))) return true;
    if (config.anchor_mode === "floating" && nearAnchor(cx, cy, 16)) return true;
    return false;
  }

  // Diagnostics (toggled from the Settings window).
  let debugHud = false;
  let forceCapture = false; // when true, the window always captures the cursor
  let debugEl = null;
  function updateDebug(cx, cy, interactive) {
    if (!debugEl) {
      debugEl = document.createElement("div");
      debugEl.style.cssText =
        "position:fixed;left:8px;top:8px;z-index:99999;font:12px monospace;" +
        "background:rgba(0,0,0,.72);color:#3dff7a;padding:6px 9px;border-radius:6px;" +
        "pointer-events:none;white-space:pre;line-height:1.4;";
      document.body.appendChild(debugEl);
    }
    debugEl.style.display = debugHud ? "block" : "none";
    if (!debugHud) return;
    const b = balls[0] ? balls[0].ball : { x: 0, y: 0 };
    debugEl.textContent =
      `cursor(css): ${cx.toFixed(0)}, ${cy.toFixed(0)}\n` +
      `ball0:       ${b.x.toFixed(0)}, ${b.y.toFixed(0)}\n` +
      `winOffset:   ${winOffset.x}, ${winOffset.y}\n` +
      `scale: ${scale}  dpr: ${window.devicePixelRatio}\n` +
      `view: ${viewW}x${viewH}\n` +
      `interactive: ${interactive}  ignore: ${ignoring}`;
  }
  refreshWindowMetrics();
  appWindow.onMoved(refreshWindowMetrics);
  appWindow.onResized(refreshWindowMetrics);
  setIgnore(true);

  TAURI.event.listen("cursor-pos", (event) => {
    const cx = (event.payload.x - winOffset.x) / scale;
    const cy = (event.payload.y - winOffset.y) / scale;
    const now = performance.now();
    if (forceCapture) {
      setIgnore(false);
    } else {
      if (isInteractive(cx, cy)) interactiveUntil = now + INTERACTIVE_GRACE;
      setIgnore(now >= interactiveUntil);
    }
    if (debugHud) updateDebug(cx, cy, !ignoring);
  });

  TAURI.event.listen("set-anchor-mode", (event) => setAnchorMode(event.payload));
  TAURI.event.listen("reset", () => resetPosition());
  TAURI.event.listen("shortcut-toggle-cut", () => toggleCut());
  TAURI.event.listen("shortcut-zero-gravity", () => toggleZeroGravity());
  TAURI.event.listen("toggle-zen", () => toggleZen());
  TAURI.event.listen("record-gif", () => startRecording());
  TAURI.event.listen("apply-config", (event) => {
    applyConfig(event.payload || {});
    saveSettings();
  });
  TAURI.event.listen("set-debug", (event) => {
    debugHud = !!event.payload;
  });
  TAURI.event.listen("set-force-capture", (event) => {
    forceCapture = !!event.payload;
  });

  loadStats();
  loadSettings();
} else {
  console.info("[WinFidget] Tauri runtime not detected - running in browser preview mode.");
}
