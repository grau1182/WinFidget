// Ball skins. Each skin draws itself inside a circle of radius `r` centered at
// (x, y). Skins are procedural (Canvas) or emoji-based, so no binary assets are
// shipped. A "custom" skin renders a user-provided PNG (passed as an Image).

function clipCircle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
}

function specular(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.36, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
  ctx.fill();
}

function rim(ctx, x, y, r, color = "rgba(255,255,255,0.18)") {
  ctx.beginPath();
  ctx.arc(x, y, r - 1, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function radial(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(
    x - r * 0.35,
    y - r * 0.4,
    r * 0.15,
    x,
    y,
    r
  );
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
}

function emoji(ctx, x, y, r, glyph) {
  ctx.save();
  ctx.font = `${r * 1.85}px -apple-system, "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Nudge for typical emoji baseline.
  ctx.fillText(glyph, x, y + r * 0.06);
  ctx.restore();
}

export const SKINS = [
  {
    id: "classic",
    label: "Clásica",
    draw(ctx, x, y, r) {
      radial(ctx, x, y, r, [
        [0, "#ff8a5b"],
        [0.55, "#ff5a4d"],
        [1, "#c0282d"],
      ]);
      rim(ctx, x, y, r);
      specular(ctx, x, y, r);
    },
  },
  {
    id: "neon",
    label: "Neón",
    draw(ctx, x, y, r) {
      ctx.save();
      ctx.shadowColor = "#19f0ff";
      ctx.shadowBlur = r * 0.9;
      radial(ctx, x, y, r, [
        [0, "#10303a"],
        [0.7, "#0a1822"],
        [1, "#05070d"],
      ]);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(x, y, r - 3, 0, Math.PI * 2);
      ctx.strokeStyle = "#19f0ff";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r - 9, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(25, 240, 255, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    },
  },
  {
    id: "planet",
    label: "Planeta",
    draw(ctx, x, y, r) {
      radial(ctx, x, y, r, [
        [0, "#7ad0ff"],
        [0.5, "#2b7fd4"],
        [1, "#123a78"],
      ]);
      ctx.save();
      clipCircle(ctx, x, y, r);
      ctx.fillStyle = "rgba(90, 200, 140, 0.55)";
      ctx.beginPath();
      ctx.ellipse(x - r * 0.2, y + r * 0.1, r * 0.45, r * 0.28, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + r * 0.4, y - r * 0.3, r * 0.3, r * 0.18, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      rim(ctx, x, y, r);
      specular(ctx, x, y, r);
    },
  },
  {
    id: "soccer",
    label: "Balón",
    draw(ctx, x, y, r) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = "#f7f7f7";
      ctx.fill();
      ctx.save();
      clipCircle(ctx, x, y, r);
      ctx.fillStyle = "#1a1a1a";
      // Central pentagon-ish patch.
      const pent = (cx, cy, rad, rot) => {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = rot + (i / 5) * Math.PI * 2;
          const px = cx + Math.cos(a) * rad;
          const py = cy + Math.sin(a) * rad;
          i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      };
      pent(x, y, r * 0.34, -Math.PI / 2);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
        pent(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78, r * 0.2, a);
      }
      ctx.restore();
      rim(ctx, x, y, r, "rgba(0,0,0,0.15)");
      specular(ctx, x, y, r);
    },
  },
  {
    id: "eight",
    label: "Bola 8",
    draw(ctx, x, y, r) {
      radial(ctx, x, y, r, [
        [0, "#3a3a3a"],
        [0.6, "#161616"],
        [1, "#000"],
      ]);
      ctx.beginPath();
      ctx.arc(x - r * 0.05, y - r * 0.1, r * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.fillStyle = "#111";
      ctx.font = `${r * 0.5}px -apple-system, "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("8", x - r * 0.05, y - r * 0.08);
      specular(ctx, x, y, r);
    },
  },
  {
    id: "beach",
    label: "Pelota playa",
    draw(ctx, x, y, r) {
      const colors = ["#ff5a5a", "#ffd23f", "#3fb6ff", "#56d364", "#ff5a5a", "#ffd23f"];
      ctx.save();
      clipCircle(ctx, x, y, r);
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, r, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2);
        ctx.closePath();
        ctx.fillStyle = colors[i];
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(x, y, r * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.restore();
      rim(ctx, x, y, r, "rgba(0,0,0,0.12)");
      specular(ctx, x, y, r);
    },
  },
  {
    id: "pixel",
    label: "Pixel",
    draw(ctx, x, y, r) {
      ctx.save();
      clipCircle(ctx, x, y, r);
      const n = 8;
      const cell = (r * 2) / n;
      const palette = ["#ff5a4d", "#ff8a5b", "#c0282d", "#ffd23f"];
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const px = x - r + i * cell;
          const py = y - r + j * cell;
          ctx.fillStyle = palette[(i * 3 + j * 5) % palette.length];
          ctx.fillRect(Math.floor(px), Math.floor(py), Math.ceil(cell), Math.ceil(cell));
        }
      }
      ctx.restore();
      rim(ctx, x, y, r, "rgba(0,0,0,0.2)");
    },
  },
  {
    id: "emoji-smile",
    label: "🙂",
    draw(ctx, x, y, r) {
      emoji(ctx, x, y, r, "🙂");
    },
  },
  {
    id: "emoji-fire",
    label: "🔥",
    draw(ctx, x, y, r) {
      emoji(ctx, x, y, r, "🔥");
    },
  },
  {
    id: "emoji-star",
    label: "⭐",
    draw(ctx, x, y, r) {
      emoji(ctx, x, y, r, "⭐");
    },
  },
];

const byId = new Map(SKINS.map((s) => [s.id, s]));

export function getSkin(id) {
  return byId.get(id) || byId.get("classic");
}

// Draw a custom user image clipped to the ball circle.
export function drawCustomSkin(ctx, image, x, y, r) {
  if (!image || !image.complete || image.naturalWidth === 0) {
    getSkin("classic").draw(ctx, x, y, r);
    return;
  }
  ctx.save();
  clipCircle(ctx, x, y, r);
  ctx.drawImage(image, x - r, y - r, r * 2, r * 2);
  ctx.restore();
  rim(ctx, x, y, r, "rgba(0,0,0,0.18)");
}
