// PIXELWORKS — art pack.
//
// Public surface is frozen by docs/ART_CONTRACT.md:
//   ART_TILE, createArtPack() -> { TILE, ready, palette, has, frameCount,
//                                  draw, createParticles }
// Everything else in here is internal and may change freely.
//
// How it works: at construction every sprite listed in SPRITE_NAMES is drawn
// once, pixel by pixel, into one offscreen atlas canvas (all frames x all four
// rotations pre-rendered). After that `draw()` is a single drawImage blit —
// no paths, no ctx.rotate, no per-frame math beyond a lookup.

import { SPRITE_NAMES, ART_BUILDINGS, ART_GROUND_VARIANTS, ART_ORE_DENSITIES } from './sprite-names.js';
import { ART_PALETTE } from './palette.js';
import {
  ART_RGBA, artBufNew, artBufBlit, artBufDim, artRect, artFrameRect,
} from './pixel-buffer.js';
import { artDrawGround, artDrawOre } from './draw-terrain.js';
import {
  artDrawBelt, artDrawTunnel, artDrawMiner, artDrawFurnace, artDrawAssembler,
  artDrawCutter, artDrawPress, artDrawMixer, artDrawSplitter, artDrawMerger,
  artDrawSink, artDrawTrash, artDrawPole, artDrawGenerator,
} from './draw-buildings.js';
import { artDrawItem } from './draw-items.js';
import { artDrawUi } from './draw-ui.js';
import { artCreateParticleSystem } from './particles.js';

export const ART_TILE = 32;
export const ART_ITEM_TILE = 16;

const ART_ATLAS_WIDTH = 1024;
const ART_ATLAS_MAX_HEIGHT = 2048;
const ART_PLACEHOLDER_CSS = '#ff00ff';

// --- sprite dispatch --------------------------------------------------------

// Draw one building frame in one direction. Returns false for unknown names.
function artDrawBuilding(buf, name, dir, frame) {
  switch (name) {
    case 'belt': artDrawBelt(buf, dir, frame, {}); return true;
    case 'belt.curve.cw': artDrawBelt(buf, dir, frame, { curve: 1 }); return true;
    case 'belt.curve.ccw': artDrawBelt(buf, dir, frame, { curve: -1 }); return true;
    case 'belt.fast': artDrawBelt(buf, dir, frame, { fast: true }); return true;
    case 'belt.fast.curve.cw': artDrawBelt(buf, dir, frame, { fast: true, curve: 1 }); return true;
    case 'belt.fast.curve.ccw': artDrawBelt(buf, dir, frame, { fast: true, curve: -1 }); return true;
    case 'tunnel.in': artDrawTunnel(buf, dir, true); return true;
    case 'tunnel.out': artDrawTunnel(buf, dir, false); return true;
    case 'miner': artDrawMiner(buf, dir, frame); return true;
    case 'furnace': artDrawFurnace(buf, dir, frame); return true;
    case 'assembler': artDrawAssembler(buf, dir, frame); return true;
    case 'cutter': artDrawCutter(buf, dir, frame); return true;
    case 'press': artDrawPress(buf, dir, frame); return true;
    case 'mixer': artDrawMixer(buf, dir, frame); return true;
    case 'splitter': artDrawSplitter(buf, dir, frame); return true;
    case 'merger': artDrawMerger(buf, dir, frame); return true;
    case 'sink': artDrawSink(buf, dir, frame); return true;
    case 'trash': artDrawTrash(buf, dir, frame); return true;
    case 'pole': artDrawPole(buf, dir); return true;
    case 'generator': artDrawGenerator(buf, dir, frame); return true;
    default: return false;
  }
}

// Describe a sprite name: size, frame count, whether it needs 4 rotations.
function artDescribeSprite(name) {
  if (name.startsWith('ground.')) {
    const parts = name.split('.');
    const variant = parts.length > 2 ? ART_GROUND_VARIANTS.indexOf(parts[2]) + 1 : 0;
    return { kind: 'ground', arg: parts[1], idx: variant < 0 ? 0 : variant, size: ART_TILE, frames: 1, rots: 1 };
  }
  if (name.startsWith('ore.')) {
    const parts = name.split('.');
    const d = parts.length > 2 ? ART_ORE_DENSITIES.indexOf(parts[2]) : 1;
    return { kind: 'ore', arg: parts[1], idx: d < 0 ? 1 : d, size: ART_TILE, frames: 1, rots: 1 };
  }
  if (name.startsWith('item.')) {
    return { kind: 'item', arg: name.slice(5), idx: 0, size: ART_ITEM_TILE, frames: 1, rots: 1 };
  }
  if (name.startsWith('ui.')) {
    const arg = name.slice(3);
    return { kind: 'ui', arg, idx: 0, size: ART_TILE, frames: 1, rots: arg === 'arrow' ? 4 : 1 };
  }
  const idle = name.endsWith('.idle');
  const base = idle ? name.slice(0, -5) : name;
  if (Object.prototype.hasOwnProperty.call(ART_BUILDINGS, base)) {
    return {
      kind: idle ? 'idle' : 'building', arg: base, idx: 0, size: ART_TILE,
      frames: idle ? 1 : ART_BUILDINGS[base], rots: 4,
    };
  }
  return null;
}

// --- atlas ------------------------------------------------------------------

function artMakeCanvas(w, h) {
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return null;
}

function artBuildAtlas() {
  const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  const W = ART_ATLAS_WIDTH;
  const words = new Uint32Array(W * ART_ATLAS_MAX_HEIGHT);
  const entries = new Map();
  const broken = [];

  let ax = 0, ay = 0, rowH = 0;
  function alloc(size) {
    if (ax + size > W) { ax = 0; ay += rowH; rowH = 0; }
    const cell = { sx: ax, sy: ay };
    ax += size;
    if (size > rowH) rowH = size;
    return cell;
  }

  const scratch = artBufNew(ART_TILE, ART_TILE);
  const scratch16 = artBufNew(ART_ITEM_TILE, ART_ITEM_TILE);

  for (const name of SPRITE_NAMES) {
    const desc = artDescribeSprite(name);
    if (!desc) { broken.push(name); continue; }
    const size = desc.size;
    const cells = new Array(desc.frames * desc.rots);
    for (let f = 0; f < desc.frames; f++) {
      for (let r = 0; r < desc.rots; r++) {
        const buf = size === ART_ITEM_TILE ? scratch16 : scratch;
        buf.data.fill(0);
        let ok = true;
        if (desc.kind === 'ground') artDrawGround(buf, desc.arg, desc.idx);
        else if (desc.kind === 'ore') artDrawOre(buf, desc.arg, desc.idx);
        else if (desc.kind === 'item') artDrawItem(buf, desc.arg);
        else if (desc.kind === 'ui') artDrawUi(buf, desc.arg, r);
        else ok = artDrawBuilding(buf, desc.arg, r, f);
        if (!ok) { broken.push(name); artRect(buf, 0, 0, size, size, 0xff00ffff); }
        const out = desc.kind === 'idle' ? artBufDim(buf) : buf;
        const cell = alloc(size);
        artBufBlit(words, W, out, cell.sx, cell.sy);
        cells[f * desc.rots + r] = cell;
      }
    }
    entries.set(name, { w: size, h: size, frames: desc.frames, rots: desc.rots, cells });
  }

  const usedH = Math.min(ART_ATLAS_MAX_HEIGHT, ay + rowH);
  const canvas = artMakeCanvas(W, usedH);
  let ctx = null;
  if (canvas) {
    ctx = canvas.getContext('2d');
    const bytes = new Uint8ClampedArray(words.buffer, 0, W * usedH * 4);
    const img = ctx.createImageData(W, usedH);
    img.data.set(bytes);
    ctx.putImageData(img, 0, 0);
    if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = false;
  }
  const t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  return { canvas, entries, broken, width: W, height: usedH, buildMs: t1 - t0 };
}

// --- public factory ---------------------------------------------------------

export function createArtPack() {
  let atlas = null;
  try {
    atlas = artBuildAtlas();
  } catch (err) {
    atlas = { canvas: null, entries: new Map(), broken: [], width: 0, height: 0, buildMs: 0, error: String(err) };
  }
  const entries = atlas.entries;
  const known = new Set(SPRITE_NAMES);

  // tinted variants are rendered lazily into a small scratch canvas and cached
  const tintCache = new Map();
  let tintCanvas = null;
  let tintCtx = null;

  function tintedCanvas(entry, cell, tint) {
    const key = cell.sx + ':' + cell.sy + ':' + tint;
    const hit = tintCache.get(key);
    if (hit) return hit;
    if (tintCache.size > 192) tintCache.clear();
    const c = artMakeCanvas(entry.w, entry.h);
    if (!c) return null;
    const cx = c.getContext('2d');
    cx.imageSmoothingEnabled = false;
    cx.drawImage(atlas.canvas, cell.sx, cell.sy, entry.w, entry.h, 0, 0, entry.w, entry.h);
    cx.globalCompositeOperation = 'source-atop';
    cx.globalAlpha = 0.55;
    cx.fillStyle = tint;
    cx.fillRect(0, 0, entry.w, entry.h);
    tintCache.set(key, c);
    return c;
  }

  function drawPlaceholder(ctx, dx, dy, size) {
    ctx.fillStyle = ART_PLACEHOLDER_CSS;
    ctx.fillRect(dx, dy, size, size);
    ctx.fillStyle = '#000000';
    ctx.fillRect(dx + size * 0.25, dy + size * 0.25, size * 0.5, size * 0.5);
    ctx.fillStyle = ART_PLACEHOLDER_CSS;
    ctx.fillRect(dx + size * 0.375, dy + size * 0.375, size * 0.25, size * 0.25);
  }

  function draw(ctx, name, dx, dy, opts) {
    const o = opts || {};
    const scale = o.scale == null ? 1 : o.scale;
    const entry = entries.get(name);
    if (!entry || !atlas.canvas) {
      drawPlaceholder(ctx, dx, dy, ART_TILE * scale);
      return;
    }
    let frame = o.frame == null ? 0 : (o.frame | 0) % entry.frames;
    if (frame < 0) frame += entry.frames;
    const rot = entry.rots === 4 ? ((o.rot | 0) & 3) : 0;
    const cell = entry.cells[frame * entry.rots + rot];
    const dw = entry.w * scale, dh = entry.h * scale;
    const alpha = o.alpha == null ? 1 : o.alpha;
    if (alpha !== 1) {
      const prev = ctx.globalAlpha;
      ctx.globalAlpha = prev * alpha;
      artBlit(ctx, entry, cell, dx, dy, dw, dh, o.tint);
      ctx.globalAlpha = prev;
      return;
    }
    artBlit(ctx, entry, cell, dx, dy, dw, dh, o.tint);
  }

  function artBlit(ctx, entry, cell, dx, dy, dw, dh, tint) {
    if (tint) {
      const c = tintedCanvas(entry, cell, tint);
      if (c) { ctx.drawImage(c, 0, 0, entry.w, entry.h, dx, dy, dw, dh); return; }
    }
    ctx.drawImage(atlas.canvas, cell.sx, cell.sy, entry.w, entry.h, dx, dy, dw, dh);
  }

  return {
    TILE: ART_TILE,
    ready: Promise.resolve(),
    palette: ART_PALETTE,
    has(name) { return entries.has(name) || known.has(name); },
    frameCount(name) {
      const e = entries.get(name);
      return e ? e.frames : 1;
    },
    draw,
    createParticles(capacity) { return artCreateParticleSystem(capacity); },

    // --- extensions (not part of the contract, safe to ignore) --------------
    ITEM_TILE: ART_ITEM_TILE,
    names: SPRITE_NAMES,
    size(name) {
      const e = entries.get(name);
      return e ? { w: e.w, h: e.h } : { w: ART_TILE, h: ART_TILE };
    },
    rotations(name) {
      const e = entries.get(name);
      return e ? e.rots : 1;
    },
    atlasCanvas: atlas.canvas,
    stats: {
      atlasWidth: atlas.width,
      atlasHeight: atlas.height,
      buildMs: atlas.buildMs,
      spriteCount: entries.size,
      cellCount: (() => { let c = 0; for (const e of entries.values()) c += e.cells.length; return c; })(),
      broken: atlas.broken,
      error: atlas.error || null,
    },
  };
}

// Kept for tooling: draws a 1px debug frame, used by the preview page only.
export function artDebugFrame(buf, color) {
  artFrameRect(buf, 0, 0, buf.w, buf.h, color == null ? ART_RGBA.uiBad : color);
}
