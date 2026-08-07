// Canvas renderer. Reads simulation state, never writes it.
//
// Performance notes:
//  - terrain is cached in 16x16-tile offscreen chunks, rebuilt only when the
//    map changes (which for a level is: never)
//  - only tiles inside the camera bounds are touched
//  - item positions are interpolated between belt slots so movement is smooth
//    even though the simulation only steps 20 times a second
//  - the hot loops allocate nothing

import { ART_TILE } from '../art/artpack.js';
import {
  CST_GROUND, CST_ORE, CST_DIR_DX, CST_DIR_DY, CST_ITEMS,
  CST_BELT_SLOTS, CST_TICKS_PER_SEC,
} from './constants.js';
import { camScreenToWorldX, camScreenToWorldY } from './camera.js';

const RNDR_CHUNK = 16;              // tiles per cached terrain chunk
const RNDR_CHUNK_PX = RNDR_CHUNK * ART_TILE;
const RNDR_CHUNK_CACHE_MAX = 48;
const RNDR_VARIANT = ['a', 'b', 'c'];

export function rndrCreate(canvas, art) {
  const r = {
    canvas,
    ctx: canvas.getContext('2d', { alpha: false }),
    art,
    dpr: 1,
    cssW: 1,
    cssH: 1,
    chunks: new Map(),
    chunkWorld: null,
    particles: art.createParticles(),
    frameCache: new Map(),
    lastFxIndex: 0,
    smokeTimer: 0,
    frameCount: 0,
    lastMs: 0,
  };
  return r;
}

export function rndrResize(r) {
  const rect = r.canvas.getBoundingClientRect();
  const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  const cssW = Math.max(1, Math.round(rect.width));
  const cssH = Math.max(1, Math.round(rect.height));
  if (r.cssW === cssW && r.cssH === cssH && r.dpr === dpr) return false;
  r.cssW = cssW;
  r.cssH = cssH;
  r.dpr = dpr;
  r.canvas.width = Math.round(cssW * dpr);
  r.canvas.height = Math.round(cssH * dpr);
  return true;
}

export function rndrInvalidateTerrain(r) {
  r.chunks.clear();
  r.chunkWorld = null;
}

function rndrChunk(r, world, cx, cy) {
  if (r.chunkWorld !== world) {
    r.chunks.clear();
    r.chunkWorld = world;
  }
  const chunksX = Math.ceil(world.w / RNDR_CHUNK);
  const key = cy * chunksX + cx;
  let ch = r.chunks.get(key);
  if (ch) return ch;
  if (r.chunks.size >= RNDR_CHUNK_CACHE_MAX) {
    const oldest = r.chunks.keys().next().value;
    r.chunks.delete(oldest);
  }
  const cv = document.createElement('canvas');
  cv.width = RNDR_CHUNK_PX;
  cv.height = RNDR_CHUNK_PX;
  const cctx = cv.getContext('2d');
  cctx.imageSmoothingEnabled = false;
  cctx.fillStyle = '#0f1118';
  cctx.fillRect(0, 0, RNDR_CHUNK_PX, RNDR_CHUNK_PX);
  const art = r.art;
  for (let ly = 0; ly < RNDR_CHUNK; ly++) {
    const ty = cy * RNDR_CHUNK + ly;
    if (ty >= world.h) break;
    for (let lx = 0; lx < RNDR_CHUNK; lx++) {
      const tx = cx * RNDR_CHUNK + lx;
      if (tx >= world.w) break;
      const idx = ty * world.w + tx;
      const g = CST_GROUND[world.ground[idx]];
      art.draw(cctx, 'ground.' + g + '.' + RNDR_VARIANT[world.variant[idx]],
        lx * ART_TILE, ly * ART_TILE, null);
      const ore = world.oreKind[idx];
      if (ore) {
        art.draw(cctx, 'ore.' + CST_ORE[ore] + '.' + world.oreDen[idx],
          lx * ART_TILE, ly * ART_TILE, null);
      }
    }
  }
  ch = { canvas: cv };
  r.chunks.set(key, ch);
  return ch;
}

// Precomputed so the hot loops never build a string.
function rndrBuildItemSprites() {
  const out = new Array(CST_ITEMS.length);
  for (let i = 0; i < CST_ITEMS.length; i++) out[i] = 'item.' + CST_ITEMS[i];
  return out;
}

const RNDR_ITEM_SPRITE = rndrBuildItemSprites();

// art.frameCount() may do real work; the answer never changes.
function rndrFrames(r, name) {
  let n = r.frameCache.get(name);
  if (n === undefined) {
    n = Math.max(1, r.art.frameCount(name) | 0);
    r.frameCache.set(name, n);
  }
  return n;
}

const RNDR_OPTS = { rot: 0, frame: 0, scale: 1, alpha: 1, tint: null };

function rndrOpts(rot, frame, scale, alpha, tint) {
  RNDR_OPTS.rot = rot;
  RNDR_OPTS.frame = frame;
  RNDR_OPTS.scale = scale === undefined ? 1 : scale;
  RNDR_OPTS.alpha = alpha === undefined ? 1 : alpha;
  RNDR_OPTS.tint = tint === undefined ? null : tint;
  return RNDR_OPTS;
}

function rndrBeltSprite(b) {
  const fast = b.type === 'belt_fast';
  if (b.curve === 1) return fast ? 'belt.fast.curve.cw' : 'belt.curve.cw';
  if (b.curve === 2) return fast ? 'belt.fast.curve.ccw' : 'belt.curve.ccw';
  return fast ? 'belt.fast' : 'belt';
}

export function rndrDraw(r, app) {
  const ctx = r.ctx;
  const world = app.world;
  const cam = app.cam;
  const art = r.art;
  const z = cam.zoom;

  ctx.setTransform(r.dpr, 0, 0, r.dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0b0d13';
  ctx.fillRect(0, 0, r.cssW, r.cssH);
  ctx.setTransform(r.dpr * z, 0, 0, r.dpr * z,
    Math.round(-cam.x * z * r.dpr), Math.round(-cam.y * z * r.dpr));
  ctx.imageSmoothingEnabled = false;

  // visible tile bounds (with a one tile margin)
  const wx0 = camScreenToWorldX(cam, 0);
  const wy0 = camScreenToWorldY(cam, 0);
  const wx1 = camScreenToWorldX(cam, r.cssW);
  const wy1 = camScreenToWorldY(cam, r.cssH);
  let tx0 = Math.max(0, Math.floor(wx0 / ART_TILE) - 1);
  let ty0 = Math.max(0, Math.floor(wy0 / ART_TILE) - 1);
  let tx1 = Math.min(world.w - 1, Math.ceil(wx1 / ART_TILE) + 1);
  let ty1 = Math.min(world.h - 1, Math.ceil(wy1 / ART_TILE) + 1);

  // --- terrain -------------------------------------------------------------
  const cx0 = Math.floor(tx0 / RNDR_CHUNK);
  const cy0 = Math.floor(ty0 / RNDR_CHUNK);
  const cx1 = Math.floor(tx1 / RNDR_CHUNK);
  const cy1 = Math.floor(ty1 / RNDR_CHUNK);
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const ch = rndrChunk(r, world, cx, cy);
      ctx.drawImage(ch.canvas, cx * RNDR_CHUNK_PX, cy * RNDR_CHUNK_PX);
    }
  }

  // --- outside the allowed build rect gets dimmed ---------------------------
  if (world.buildRect) {
    const br = world.buildRect;
    ctx.fillStyle = 'rgba(4,6,12,0.55)';
    ctx.fillRect(tx0 * ART_TILE, ty0 * ART_TILE, (tx1 - tx0 + 1) * ART_TILE, (br.y - ty0) * ART_TILE);
    ctx.fillRect(tx0 * ART_TILE, (br.y + br.h) * ART_TILE,
      (tx1 - tx0 + 1) * ART_TILE, (ty1 - br.y - br.h + 1) * ART_TILE);
    ctx.fillRect(tx0 * ART_TILE, br.y * ART_TILE, (br.x - tx0) * ART_TILE, br.h * ART_TILE);
    ctx.fillRect((br.x + br.w) * ART_TILE, br.y * ART_TILE,
      (tx1 - br.x - br.w + 1) * ART_TILE, br.h * ART_TILE);
    ctx.strokeStyle = 'rgba(224,179,65,0.8)';
    ctx.lineWidth = 2 / z;
    ctx.strokeRect(br.x * ART_TILE, br.y * ART_TILE, br.w * ART_TILE, br.h * ART_TILE);
  }

  const tickF = world.tick + app.alpha;

  // --- pass 1: transports --------------------------------------------------
  for (let ty = ty0; ty <= ty1; ty++) {
    const row = ty * world.w;
    for (let tx = tx0; tx <= tx1; tx++) {
      const id = world.tile[row + tx];
      if (id < 0) continue;
      const b = world.buildings[id];
      if (!b || b.kind !== 'transport') continue;
      const px = tx * ART_TILE;
      const py = ty * ART_TILE;
      if (b.type === 'tunnel_in') {
        art.draw(ctx, b.linkId < 0 ? 'tunnel.in.idle' : 'tunnel.in', px, py, rndrOpts(b.rot, 0));
        continue;
      }
      const name = rndrBeltSprite(b);
      const frames = rndrFrames(r, name);
      const speed = b.period === 2 ? 1 : 0.5;
      const frame = Math.floor(tickF * speed) % frames;
      art.draw(ctx, name, px, py, rndrOpts(b.curve ? b.inDir : b.rot, frame));
    }
  }

  // --- pass 2: items on belts ---------------------------------------------
  for (let ty = ty0; ty <= ty1; ty++) {
    const row = ty * world.w;
    for (let tx = tx0; tx <= tx1; tx++) {
      const id = world.tile[row + tx];
      if (id < 0) continue;
      const b = world.buildings[id];
      if (!b || b.kind !== 'transport' || b.type === 'tunnel_in') continue;
      rndrBeltItems(r, ctx, b, tx, ty, world.tick, app.alpha);
    }
  }

  // --- pass 3: machines, sinks, logistics ---------------------------------
  for (let ty = ty0; ty <= ty1; ty++) {
    const row = ty * world.w;
    for (let tx = tx0; tx <= tx1; tx++) {
      const id = world.tile[row + tx];
      if (id < 0) continue;
      const b = world.buildings[id];
      if (!b || b.kind === 'transport') continue;
      if (b.x !== tx || b.y !== ty) continue;
      rndrBuilding(r, ctx, b, tickF);
    }
  }

  // --- pass 4: status badges ----------------------------------------------
  for (let ty = ty0; ty <= ty1; ty++) {
    const row = ty * world.w;
    for (let tx = tx0; tx <= tx1; tx++) {
      const id = world.tile[row + tx];
      if (id < 0) continue;
      const b = world.buildings[id];
      if (!b || b.kind === 'transport' || b.type === 'sink' || b.type === 'trash') continue;
      if (b.type === 'tunnel_out') continue;
      if (!b.blocked && !b.starved) continue;
      rndrBadge(ctx, b.x * ART_TILE, b.y * ART_TILE, b.blocked ? '#e5484d' : '#e0b341');
    }
  }

  rndrOverlays(r, ctx, app, tx0, ty0, tx1, ty1);

  // --- particles -----------------------------------------------------------
  rndrParticles(r, app);
  r.particles.draw(ctx);

  ctx.setTransform(r.dpr, 0, 0, r.dpr, 0, 0);
  r.frameCount++;
}

function rndrBeltItems(r, ctx, b, tx, ty, tick, alpha) {
  const s = b.slots;
  if (!s) return;
  const n = b.nslots;
  const period = b.period;
  const f = ((tick % period) + alpha) / period;
  const cx = tx * ART_TILE + ART_TILE / 2;
  const cy = ty * ART_TILE + ART_TILE / 2;
  const inX = CST_DIR_DX[b.inDir < 0 ? b.rot : b.inDir];
  const inY = CST_DIR_DY[b.inDir < 0 ? b.rot : b.inDir];
  const outX = CST_DIR_DX[b.rot];
  const outY = CST_DIR_DY[b.rot];
  const art = r.art;
  for (let i = 0; i < n; i++) {
    const item = s[i];
    if (item === 0) continue;
    let p = i;
    if (b.moved[i]) p -= (1 - f);
    const u = (p + 0.5) / n;
    let px;
    let py;
    if (u <= 0.5) {
      px = cx + inX * (u - 0.5) * ART_TILE;
      py = cy + inY * (u - 0.5) * ART_TILE;
    } else {
      px = cx + outX * (u - 0.5) * ART_TILE;
      py = cy + outY * (u - 0.5) * ART_TILE;
    }
    art.draw(ctx, RNDR_ITEM_SPRITE[item], px - 8, py - 8, rndrOpts(0, 0));
  }
}

function rndrBuilding(r, ctx, b, tickF) {
  const art = r.art;
  const px = b.x * ART_TILE;
  const py = b.y * ART_TILE;
  let base = 'sink';
  switch (b.type) {
    case 'miner': base = 'miner'; break;
    case 'furnace': base = 'furnace'; break;
    case 'press': base = 'press'; break;
    case 'cutter': base = 'cutter'; break;
    case 'mixer': base = 'mixer'; break;
    case 'assembler': base = 'assembler'; break;
    case 'splitter': base = 'splitter'; break;
    case 'merger': base = 'merger'; break;
    case 'trash': base = 'trash'; break;
    case 'tunnel_out': base = 'tunnel.out'; break;
    default: base = 'sink'; break;
  }
  const active = b.type === 'sink' || b.type === 'trash' || b.type === 'tunnel_out' || b.running;
  const name = active ? base : base + '.idle';
  const frames = rndrFrames(r, base);
  const frame = active ? Math.floor(tickF / 3) % frames : 0;
  art.draw(ctx, name, px, py, rndrOpts(b.rot, frame));
}

function rndrBadge(ctx, px, py, color) {
  ctx.fillStyle = color;
  ctx.fillRect(px + ART_TILE - 9, py + 2, 7, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(px + ART_TILE - 7, py + 4, 3, 3);
}

function rndrOverlays(r, ctx, app, tx0, ty0, tx1, ty1) {
  const art = r.art;
  const world = app.world;
  const z = app.cam.zoom;

  // grid while a build tool is active
  if (app.tool || app.mode === 'erase') {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1 / z;
    ctx.beginPath();
    for (let tx = tx0; tx <= tx1 + 1; tx++) {
      ctx.moveTo(tx * ART_TILE, ty0 * ART_TILE);
      ctx.lineTo(tx * ART_TILE, (ty1 + 1) * ART_TILE);
    }
    for (let ty = ty0; ty <= ty1 + 1; ty++) {
      ctx.moveTo(tx0 * ART_TILE, ty * ART_TILE);
      ctx.lineTo((tx1 + 1) * ART_TILE, ty * ART_TILE);
    }
    ctx.stroke();
  }

  // ghost preview of the current drag / hover
  const ghosts = app.ghosts;
  if (ghosts && ghosts.length) {
    for (let i = 0; i < ghosts.length; i++) {
      const g = ghosts[i];
      const px = g.x * ART_TILE;
      const py = g.y * ART_TILE;
      if (g.type) art.draw(ctx, g.type === 'belt_fast' ? 'belt.fast' : rndrGhostSprite(g.type), px, py, rndrOpts(g.rot, 0, 1, 0.6));
      art.draw(ctx, g.ok ? 'ui.valid' : 'ui.invalid', px, py, rndrOpts(0, 0, 1, 0.9));
    }
  } else if (app.hoverX >= 0 && app.hoverY >= 0 && app.hoverX < world.w && app.hoverY < world.h) {
    art.draw(ctx, 'ui.select', app.hoverX * ART_TILE, app.hoverY * ART_TILE, rndrOpts(0, 0, 1, 0.8));
  }
}

function rndrGhostSprite(type) {
  switch (type) {
    case 'belt': return 'belt';
    case 'belt_fast': return 'belt.fast';
    case 'tunnel_in': return 'tunnel.in';
    case 'tunnel_out': return 'tunnel.out';
    case 'miner': return 'miner';
    case 'furnace': return 'furnace';
    case 'press': return 'press';
    case 'cutter': return 'cutter';
    case 'mixer': return 'mixer';
    case 'assembler': return 'assembler';
    case 'splitter': return 'splitter';
    case 'merger': return 'merger';
    case 'sink': return 'sink';
    case 'trash': return 'trash';
    default: return 'ui.invalid';
  }
}

function rndrParticles(r, app) {
  const world = app.world;
  const ps = r.particles;
  // deliveries
  const fx = world.fx;
  if (fx.length) {
    for (let i = 0; i < fx.length; i++) {
      const e = fx[i];
      ps.spawn('sparkle', e.x * ART_TILE + ART_TILE / 2, e.y * ART_TILE + ART_TILE / 2);
    }
    fx.length = 0;
  }
  // occasional smoke from running furnaces that are on screen
  r.smokeTimer += 1;
  if (r.smokeTimer >= 8 && ps.count < 220) {
    r.smokeTimer = 0;
    const order = world.machineOrder;
    for (let i = 0; i < order.length; i += 3) {
      const b = world.buildings[order[i]];
      if (!b || !b.running) continue;
      if (b.type !== 'furnace' && b.type !== 'mixer') continue;
      ps.spawn('smoke', b.x * ART_TILE + ART_TILE / 2, b.y * ART_TILE + 4);
    }
  }
  ps.update(app.frameDtMs || 16);
}

export function rndrItemsPerMinute(world, item) {
  return world.sinkCounts[item] / Math.max(1, world.tick / (CST_TICKS_PER_SEC * 60));
}

export const RNDR_BELT_SLOTS = CST_BELT_SLOTS;
