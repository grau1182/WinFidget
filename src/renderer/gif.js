// Minimal, dependency-free animated GIF (GIF89a) encoder.
// Uses a fixed 6x6x6 web-safe palette (216 colors padded to 256) with
// nearest-cube quantization, and a simple "uncompressed" LZW stream (valid
// per spec, periodically re-emitting the clear code) to keep the encoder small
// and correct. Suitable for short, low-resolution fidget clips.

function buildPalette() {
  const pal = new Uint8Array(256 * 3);
  const levels = [0, 51, 102, 153, 204, 255];
  let idx = 0;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        pal[idx * 3] = levels[r];
        pal[idx * 3 + 1] = levels[g];
        pal[idx * 3 + 2] = levels[b];
        idx++;
      }
    }
  }
  for (let i = 216; i < 256; i++) {
    const v = Math.round(((i - 216) / 39) * 255);
    pal[i * 3] = v;
    pal[i * 3 + 1] = v;
    pal[i * 3 + 2] = v;
  }
  return pal;
}

function quantize(rgba, w, h) {
  const n = w * h;
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const ri = Math.round(rgba[i * 4] / 51);
    const gi = Math.round(rgba[i * 4 + 1] / 51);
    const bi = Math.round(rgba[i * 4 + 2] / 51);
    out[i] = ri * 36 + gi * 6 + bi;
  }
  return out;
}

class BitWriter {
  constructor() {
    this.out = [];
    this.cur = 0;
    this.n = 0;
  }
  write(code, size) {
    for (let i = 0; i < size; i++) {
      if (code & (1 << i)) this.cur |= 1 << this.n;
      this.n++;
      if (this.n === 8) {
        this.out.push(this.cur);
        this.cur = 0;
        this.n = 0;
      }
    }
  }
  finish() {
    if (this.n > 0) {
      this.out.push(this.cur);
      this.cur = 0;
      this.n = 0;
    }
    return this.out;
  }
}

function lzwEncode(indices, minCodeSize) {
  const clear = 1 << minCodeSize; // 256
  const eoi = clear + 1; // 257
  const codeSize = minCodeSize + 1; // fixed 9-bit codes
  const bw = new BitWriter();
  bw.write(clear, codeSize);
  let counter = 0;
  for (let i = 0; i < indices.length; i++) {
    bw.write(indices[i], codeSize);
    counter++;
    // Re-emit clear before the decoder would need a larger code size.
    if (counter === 254) {
      bw.write(clear, codeSize);
      counter = 0;
    }
  }
  bw.write(eoi, codeSize);
  return bw.finish();
}

/**
 * @param {Uint8ClampedArray[]} frames  RGBA frame buffers (length w*h*4 each).
 * @param {number} w
 * @param {number} h
 * @param {number} delayCs  Frame delay in centiseconds (1/100 s).
 * @returns {Uint8Array}
 */
export function encodeGIF(frames, w, h, delayCs) {
  const bytes = [];
  const put = (b) => bytes.push(b & 0xff);
  const putStr = (s) => {
    for (let i = 0; i < s.length; i++) put(s.charCodeAt(i));
  };
  const put16 = (v) => {
    put(v & 0xff);
    put((v >> 8) & 0xff);
  };

  putStr("GIF89a");
  put16(w);
  put16(h);
  put(0xf7); // global color table, 256 entries
  put(0); // background color index
  put(0); // pixel aspect ratio

  const pal = buildPalette();
  for (let i = 0; i < 256; i++) {
    put(pal[i * 3]);
    put(pal[i * 3 + 1]);
    put(pal[i * 3 + 2]);
  }

  // NETSCAPE looping extension.
  put(0x21);
  put(0xff);
  put(0x0b);
  putStr("NETSCAPE2.0");
  put(0x03);
  put(0x01);
  put16(0); // loop forever
  put(0x00);

  for (const frame of frames) {
    // Graphic Control Extension (delay).
    put(0x21);
    put(0xf9);
    put(0x04);
    put(0x00);
    put16(delayCs);
    put(0x00);
    put(0x00);

    // Image Descriptor.
    put(0x2c);
    put16(0);
    put16(0);
    put16(w);
    put16(h);
    put(0x00);

    const indices = quantize(frame, w, h);
    const lzw = lzwEncode(indices, 8);
    put(8); // LZW minimum code size

    for (let off = 0; off < lzw.length; off += 255) {
      const len = Math.min(255, lzw.length - off);
      put(len);
      for (let k = 0; k < len; k++) put(lzw[off + k]);
    }
    put(0x00); // block terminator
  }

  put(0x3b); // trailer
  return new Uint8Array(bytes);
}
