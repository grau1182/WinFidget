import { SKINS } from "./renderer/skins.js";

const TAURI = window.__TAURI__;

// --- Value mappings between UI sliders and config fields ---
const FRICTION_FACTOR = 0.0005; // friction% -> drag = 1 - p*factor

function frictionToDrag(p) {
  return 1 - p * FRICTION_FACTOR;
}
function dragToFriction(drag) {
  return Math.round((1 - drag) / FRICTION_FACTOR);
}

// --- DOM helpers ---
const $ = (id) => document.getElementById(id);

function emitConfig(partial) {
  if (!TAURI) return;
  TAURI.event.emit("apply-config", partial).catch(() => {});
}

// --- Build skin buttons ---
const skinsEl = $("skins");
for (const skin of SKINS) {
  const btn = document.createElement("button");
  btn.className = "skin-btn";
  btn.dataset.skin = skin.id;
  btn.textContent = skin.label;
  btn.addEventListener("click", () => {
    setActiveSkin(skin.id);
    emitConfig({ skin: skin.id });
  });
  skinsEl.appendChild(btn);
}

function setActiveSkin(id) {
  document.querySelectorAll(".skin-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.skin === id);
  });
}

// --- Custom skin upload ---
$("custom-skin").addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    setActiveSkin("custom");
    emitConfig({ skin: "custom", custom_skin: reader.result });
  };
  reader.readAsDataURL(file);
});

// --- Anchor segmented control ---
document.querySelectorAll("#anchor-seg .seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    setActiveAnchor(btn.dataset.mode);
    if (TAURI) TAURI.event.emit("set-anchor-mode", btn.dataset.mode).catch(() => {});
  });
});

function setActiveAnchor(mode) {
  document.querySelectorAll("#anchor-seg .seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === mode);
  });
}

// --- Physics sliders ---
function bindSlider(id, format, onInput) {
  const input = $(id);
  const out = $(`${id}-out`);
  input.addEventListener("input", () => {
    const v = Number(input.value);
    if (out) out.textContent = format(v);
    onInput(v);
  });
}

bindSlider("gravity", (v) => String(v), (v) => emitConfig({ gravity: v }));
bindSlider("bounce", (v) => `${v}%`, (v) => emitConfig({ bounce: v / 100 }));
bindSlider("friction", (v) => `${v}%`, (v) => emitConfig({ drag: frictionToDrag(v) }));
bindSlider("rope_length", (v) => `${v}px`, (v) => emitConfig({ rope_length: v }));
bindSlider("rope_stiffness", (v) => `${v}%`, (v) => emitConfig({ rope_stiffness: v / 100 }));

// --- Shortcuts ---
$("apply-shortcuts").addEventListener("click", async () => {
  const shortcuts = {
    toggle: $("sc_toggle").value.trim(),
    toggle_cut: $("sc_toggle_cut").value.trim(),
    reset: $("sc_reset").value.trim(),
    zero_gravity: $("sc_zero_gravity").value.trim(),
  };
  const status = $("sc-status");
  if (!TAURI) return;
  try {
    await TAURI.core.invoke("apply_shortcuts", { shortcuts });
    emitConfig({ shortcuts });
    status.textContent = "Atajos aplicados.";
    status.className = "status ok";
  } catch (err) {
    status.textContent = "Error al aplicar atajos: " + err;
    status.className = "status err";
  }
});

// --- Populate from saved settings ---
function populate(cfg) {
  $("gravity").value = cfg.gravity;
  $("gravity-out").textContent = String(Math.round(cfg.gravity));

  $("bounce").value = Math.round(cfg.bounce * 100);
  $("bounce-out").textContent = `${Math.round(cfg.bounce * 100)}%`;

  const fr = dragToFriction(cfg.drag);
  $("friction").value = fr;
  $("friction-out").textContent = `${fr}%`;

  $("rope_length").value = cfg.rope_length;
  $("rope_length-out").textContent = `${Math.round(cfg.rope_length)}px`;

  $("rope_stiffness").value = Math.round(cfg.rope_stiffness * 100);
  $("rope_stiffness-out").textContent = `${Math.round(cfg.rope_stiffness * 100)}%`;

  setActiveAnchor(cfg.anchor_mode);
  setActiveSkin(cfg.skin);

  const sc = cfg.shortcuts || {};
  $("sc_toggle").value = sc.toggle ?? "";
  $("sc_toggle_cut").value = sc.toggle_cut ?? "";
  $("sc_reset").value = sc.reset ?? "";
  $("sc_zero_gravity").value = sc.zero_gravity ?? "";
}

async function load() {
  if (!TAURI) return;
  try {
    const cfg = await TAURI.core.invoke("load_settings");
    if (cfg) populate(cfg);
  } catch (_) {}
}

if (TAURI) {
  load();
  // Refresh the form whenever the window regains focus (it may have changed
  // via the tray or keyboard shortcuts while hidden).
  TAURI.window
    .getCurrentWindow()
    .onFocusChanged(({ payload: focused }) => {
      if (focused) load();
    })
    .catch(() => {});
}
