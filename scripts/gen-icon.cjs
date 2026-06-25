// Generates app-icon.png (1024x1024 RGBA) with no external dependencies.
// A WinFidget "ball on a string" mark on a transparent background.
// Run: node scripts/gen-icon.cjs  ->  then `npm run icon` to fan out formats.

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const W = 1024;
const H = 1024;
const data = Buffer.alloc(W * H * 4); // RGBA, transparent by default

function blend(x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 4;
  const sa = a / 255;
  const da = data[i + 3] / 255;
  const oa = sa + da * (1 - sa);
  if (oa <= 0) return;
  data[i] = Math.round((r * sa + data[i] * da * (1 - sa)) / oa);
  data[i + 1] = Math.round((g * sa + data[i + 1] * da * (1 - sa)) / oa);
  data[i + 2] = Math.round((b * sa + data[i + 2] * da * (1 - sa)) / oa);
  data[i + 3] = Math.round(oa * 255);
}

const ballCX = W * 0.5;
const ballCY = H * 0.62;
const ballR = W * 0.34;
const anchorX = W * 0.5;
const anchorY = H * 0.1;
const ropeHalf = W * 0.012;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    // Rope: vertical band from the anchor down to the top of the ball.
    if (y >= anchorY && y <= ballCY) {
      const edge = ropeHalf - Math.abs(x - anchorX);
      const cov = smoothstep(0, 2, edge);
      if (cov > 0) blend(x, y, 205, 209, 222, Math.round(255 * cov));
    }

    // Ball with a radial gradient + specular highlight.
    const dx = x - ballCX;
    const dy = y - ballCY;
    const dist = Math.hypot(dx, dy);
    const edge = ballR - dist;
    const cov = smoothstep(0, 2.5, edge);
    if (cov > 0) {
      const t = Math.min(1, dist / ballR);
      // gradient: warm center -> deep red rim
      const r = Math.round(255 - 80 * t);
      const g = Math.round(138 - 110 * t);
      const b = Math.round(91 - 50 * t);
      blend(x, y, r, g, b, Math.round(255 * cov));

      // highlight
      const hx = x - (ballCX - ballR * 0.34);
      const hy = y - (ballCY - ballR * 0.38);
      const hl = 1 - Math.hypot(hx, hy) / (ballR * 0.5);
      if (hl > 0) blend(x, y, 255, 255, 255, Math.round(150 * hl * cov));
    }
  }
}

// Anchor knob.
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - anchorX, y - anchorY);
    const cov = smoothstep(0, 2.5, W * 0.02 - d);
    if (cov > 0) blend(x, y, 150, 156, 170, Math.round(255 * cov));
  }
}

// ---- PNG encoding (RGBA, 8-bit, no interlace) ----
function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, body) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(body.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, body])), 0);
  return Buffer.concat([len, typeBuf, body, crcBuf]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // color type RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

// Add the per-scanline filter byte (0 = none).
const stride = W * 4;
const raw = Buffer.alloc((stride + 1) * H);
for (let y = 0; y < H; y++) {
  raw[y * (stride + 1)] = 0;
  data.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
}
const idat = zlib.deflateSync(raw, { level: 9 });

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", idat),
  chunk("IEND", Buffer.alloc(0)),
]);

const out = path.join(__dirname, "..", "app-icon.png");
fs.writeFileSync(out, png);
console.log("Wrote", out, `(${png.length} bytes)`);
