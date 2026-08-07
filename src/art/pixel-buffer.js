// PIXELWORKS — tiny pixel drawing toolkit.
// Everything is drawn into a Uint32Array (one packed RGBA word per pixel) so a
// finished sprite can be handed to putImageData in one go. Only used while the
// atlas is being built — never per frame.

import { ART_PALETTE, ART_DIM_MAP } from './palette.js';

// --- colour packing ---------------------------------------------------------

const artLittleEndian = (() => {
  const probe = new ArrayBuffer(4);
  new Uint32Array(probe)[0] = 0x11223344;
  return new Uint8Array(probe)[0] === 0x44;
})();

function artPackRgba(r, g, b, a) {
  return artLittleEndian
    ? ((a << 24) | (b << 16) | (g << 8) | r) >>> 0
    : ((r << 24) | (g << 16) | (b << 8) | a) >>> 0;
}

function artHexToRgba(hex) {
  const n = parseInt(hex.slice(1), 16);
  return artPackRgba((n >> 16) & 255, (n >> 8) & 255, n & 255, 255);
}

// name -> packed pixel word. This is the only colour source for drawing code.
export const ART_RGBA = (() => {
  const out = {};
  for (const key of Object.keys(ART_PALETTE)) out[key] = artHexToRgba(ART_PALETTE[key]);
  return out;
})();

export const ART_TRANSPARENT = 0;

// packed word -> palette name, for the idle (dimmed) remap.
const artRgbaToName = (() => {
  const m = new Map();
  for (const key of Object.keys(ART_RGBA)) m.set(ART_RGBA[key], key);
  return m;
})();

const artDimRgba = (() => {
  const m = new Map();
  for (const key of Object.keys(ART_DIM_MAP)) m.set(ART_RGBA[key], ART_RGBA[ART_DIM_MAP[key]]);
  return m;
})();

// --- deterministic rng ------------------------------------------------------

export function artRngMake(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return function artRngNext() {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// --- buffer -----------------------------------------------------------------

export function artBufNew(w, h) {
  return { w, h, data: new Uint32Array(w * h) };
}

export function artBufClear(buf) {
  buf.data.fill(0);
}

export function artPx(buf, x, y, c) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return;
  buf.data[y * buf.w + x] = c;
}

export function artPxGet(buf, x, y) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return 0;
  return buf.data[y * buf.w + x];
}

// Wrapping plot — used by seamless terrain patterns.
export function artPxWrap(buf, x, y, c) {
  const w = buf.w, h = buf.h;
  const xx = ((x % w) + w) % w;
  const yy = ((y % h) + h) % h;
  buf.data[(yy | 0) * w + (xx | 0)] = c;
}

export function artRect(buf, x, y, w, h, c) {
  for (let j = 0; j < h; j++) {
    const yy = (y | 0) + j;
    if (yy < 0 || yy >= buf.h) continue;
    const row = yy * buf.w;
    for (let i = 0; i < w; i++) {
      const xx = (x | 0) + i;
      if (xx < 0 || xx >= buf.w) continue;
      buf.data[row + xx] = c;
    }
  }
}

export function artFrameRect(buf, x, y, w, h, c) {
  artHLine(buf, x, x + w - 1, y, c);
  artHLine(buf, x, x + w - 1, y + h - 1, c);
  artVLine(buf, x, y, y + h - 1, c);
  artVLine(buf, x + w - 1, y, y + h - 1, c);
}

export function artHLine(buf, x0, x1, y, c) {
  const a = Math.min(x0, x1), b = Math.max(x0, x1);
  for (let x = a; x <= b; x++) artPx(buf, x, y, c);
}

export function artVLine(buf, x, y0, y1, c) {
  const a = Math.min(y0, y1), b = Math.max(y0, y1);
  for (let y = a; y <= b; y++) artPx(buf, x, y, c);
}

export function artLine(buf, x0, y0, x1, y1, c) {
  let x = x0 | 0, y = y0 | 0;
  const dx = Math.abs((x1 | 0) - x), dy = -Math.abs((y1 | 0) - y);
  const sx = x < x1 ? 1 : -1, sy = y < y1 ? 1 : -1;
  let err = dx + dy;
  for (let guard = 0; guard < 4096; guard++) {
    artPx(buf, x, y, c);
    if (x === (x1 | 0) && y === (y1 | 0)) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

// Filled disc, pixel-art style (no antialiasing).
export function artDisc(buf, cx, cy, r, c) {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r2) artPx(buf, x, y, c);
    }
  }
}

export function artRing(buf, cx, cy, rOuter, rInner, c) {
  const ro2 = rOuter * rOuter, ri2 = rInner * rInner;
  for (let y = Math.floor(cy - rOuter); y <= Math.ceil(cy + rOuter); y++) {
    for (let x = Math.floor(cx - rOuter); x <= Math.ceil(cx + rOuter); x++) {
      const dx = x - cx, dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 <= ro2 && d2 >= ri2) artPx(buf, x, y, c);
    }
  }
}

// Convex/concave polygon scanline fill. pts = [[x,y], ...]
export function artPoly(buf, pts, c) {
  let minY = Infinity, maxY = -Infinity;
  for (const p of pts) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const y0 = a[1], y1 = b[1];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(a[0] + ((y - y0) / (y1 - y0)) * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      artHLine(buf, Math.round(xs[i]), Math.round(xs[i + 1]), y, c);
    }
  }
}

// Dithering instead of gradients. mode: 'checker' | 'half' | 'sparse' | 'dense'
export function artDither(buf, x, y, w, h, c, mode) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const px = (x | 0) + i, py = (y | 0) + j;
      let on = false;
      if (mode === 'checker') on = ((px + py) & 1) === 0;
      else if (mode === 'half') on = ((px + py) & 1) === 1;
      else if (mode === 'sparse') on = (px & 3) === ((py & 3) < 2 ? 0 : 2);
      else if (mode === 'dense') on = ((px + py) & 1) === 0 || (px & 3) === 1;
      if (on) artPx(buf, px, py, c);
    }
  }
}

// Dither a rectangle only where a pixel is already opaque (keeps silhouettes).
export function artDitherOver(buf, x, y, w, h, c, mode) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const px = (x | 0) + i, py = (y | 0) + j;
      if (artPxGet(buf, px, py) === 0) continue;
      let on = false;
      if (mode === 'checker') on = ((px + py) & 1) === 0;
      else if (mode === 'half') on = ((px + py) & 1) === 1;
      else if (mode === 'sparse') on = (px & 3) === 0 && (py & 3) === 2;
      else on = ((px + py) & 1) === 0;
      if (on) artPx(buf, px, py, c);
    }
  }
}

// Rect with the light coming from the top-left: lit top/left edge, dark
// bottom/right edge. The single most used building block for machines.
export function artBevelRect(buf, x, y, w, h, fill, lite, dark) {
  artRect(buf, x, y, w, h, fill);
  if (lite != null) {
    artHLine(buf, x, x + w - 1, y, lite);
    artVLine(buf, x, y, y + h - 1, lite);
  }
  if (dark != null) {
    artHLine(buf, x, x + w - 1, y + h - 1, dark);
    artVLine(buf, x + w - 1, y, y + h - 1, dark);
    artPx(buf, x, y + h - 1, dark);
  }
}

// 1px outline around every opaque pixel (for sprites with a transparent bg).
export function artOutline(buf, c) {
  const { w, h, data } = buf;
  const src = data.slice();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (src[y * w + x] !== 0) continue;
      const up = y > 0 && src[(y - 1) * w + x] !== 0;
      const dn = y < h - 1 && src[(y + 1) * w + x] !== 0;
      const lf = x > 0 && src[y * w + x - 1] !== 0;
      const rt = x < w - 1 && src[y * w + x + 1] !== 0;
      if (up || dn || lf || rt) data[y * w + x] = c;
    }
  }
}

// Drop shadow one pixel down-right (used by items on the belt).
export function artDropShadow(buf, c) {
  const { w, h, data } = buf;
  const src = data.slice();
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      if (src[y * w + x] === 0) continue;
      if (x + 1 < w && y + 1 < h && src[(y + 1) * w + x + 1] === 0) {
        data[(y + 1) * w + x + 1] = c;
      }
    }
  }
}

// 90° * times clockwise rotation of the pixel grid (lossless, square buffers).
export function artBufRotate(buf, times) {
  const t = ((times % 4) + 4) % 4;
  if (t === 0) return buf;
  const { w, h, data } = buf;
  let cur = { w, h, data };
  for (let n = 0; n < t; n++) {
    const out = artBufNew(cur.h, cur.w);
    for (let y = 0; y < cur.h; y++) {
      for (let x = 0; x < cur.w; x++) {
        out.data[x * out.w + (cur.h - 1 - y)] = cur.data[y * cur.w + x];
      }
    }
    cur = out;
  }
  return cur;
}

// Palette-pure dimming for `.idle` sprites.
export function artBufDim(buf) {
  const out = artBufNew(buf.w, buf.h);
  for (let i = 0; i < buf.data.length; i++) {
    const v = buf.data[i];
    if (v === 0) { out.data[i] = 0; continue; }
    const d = artDimRgba.get(v);
    out.data[i] = d === undefined ? v : d;
  }
  return out;
}

export function artBufPaletteName(word) {
  return artRgbaToName.get(word) || null;
}

// Blit a buffer into an ImageData-backed atlas at (dx, dy).
export function artBufBlit(atlasData, atlasW, buf, dx, dy) {
  for (let y = 0; y < buf.h; y++) {
    const dst = (dy + y) * atlasW + dx;
    const src = y * buf.w;
    for (let x = 0; x < buf.w; x++) atlasData[dst + x] = buf.data[src + x];
  }
}
