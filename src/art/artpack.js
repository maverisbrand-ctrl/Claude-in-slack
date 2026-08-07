// PLACEHOLDER ART PACK — will be replaced by the art agent.
// Implements the full contract in docs/ART_CONTRACT.md with flat colour blocks
// so the core game is playable and testable before real pixel art lands.

import { SPRITE_NAMES, ART_BUILDINGS } from './sprite-names.js';

export const ART_TILE = 32;

const ART_PLACEHOLDER_PALETTE = {
  grass: '#4a7c3f', dirt: '#6b4f32', sand: '#c2a86a', stone: '#6e6e78', water: '#2f5d8c',
  iron: '#9aa7b4', copper: '#c07a3e', coal: '#2b2b30', crystal: '#7fd4e0', oil: '#3a2c46',
  belt: '#3d3d46', machine: '#8a5a3c', accent: '#e0b341', ui: '#ffffff',
};

function artPlaceholderColor(name) {
  if (name.startsWith('ground.')) return ART_PLACEHOLDER_PALETTE[name.split('.')[1]] || '#444';
  if (name.startsWith('ore.')) return ART_PLACEHOLDER_PALETTE[name.split('.')[1]] || '#888';
  if (name.startsWith('item.')) return '#d8d8e0';
  if (name.startsWith('ui.')) return ART_PLACEHOLDER_PALETTE.ui;
  if (name.startsWith('belt') || name.startsWith('tunnel')) return ART_PLACEHOLDER_PALETTE.belt;
  return ART_PLACEHOLDER_PALETTE.machine;
}

export function createArtPack() {
  const known = new Set(SPRITE_NAMES);

  function draw(ctx, name, dx, dy, opts) {
    const o = opts || {};
    const scale = o.scale || 1;
    const size = ART_TILE * scale;
    ctx.save();
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    if (!known.has(name)) {
      ctx.fillStyle = '#ff00ff';
      ctx.fillRect(dx, dy, size, size);
      ctx.restore();
      return;
    }
    const isItem = name.startsWith('item.');
    const s = isItem ? size / 2 : size;
    const ox = isItem ? dx + size / 4 : dx;
    const oy = isItem ? dy + size / 4 : dy;
    ctx.fillStyle = o.tint || artPlaceholderColor(name);
    if (name.startsWith('ui.')) {
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = Math.max(1, 2 * scale);
      ctx.strokeRect(dx + 1, dy + 1, size - 2, size - 2);
    } else {
      ctx.fillRect(ox, oy, s, s);
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
    }
    // direction pip so rotation is visible during development
    const rot = (o.rot || 0) & 3;
    if (ART_BUILDINGS[name.replace(/\.idle$/, '')]) {
      const cx = dx + size / 2;
      const cy = dy + size / 2;
      const r = size * 0.3;
      const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]][rot];
      ctx.fillStyle = ART_PLACEHOLDER_PALETTE.accent;
      ctx.fillRect(cx + dirs[0] * r - 2 * scale, cy + dirs[1] * r - 2 * scale, 4 * scale, 4 * scale);
    }
    ctx.restore();
  }

  return {
    TILE: ART_TILE,
    ready: Promise.resolve(),
    palette: ART_PLACEHOLDER_PALETTE,
    has: (name) => known.has(name),
    frameCount: (name) => ART_BUILDINGS[name.replace(/\.idle$/, '')] || 1,
    draw,
    createParticles: artCreatePlaceholderParticles,
  };
}

function artCreatePlaceholderParticles() {
  const parts = [];
  return {
    get count() { return parts.length; },
    spawn(kind, x, y) {
      parts.push({ x, y, vx: (Math.random() - 0.5) * 0.03, vy: -0.02 - Math.random() * 0.02, life: 500, max: 500, kind });
    },
    update(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (p.life <= 0) parts.splice(i, 1);
      }
    },
    draw(ctx) {
      for (const p of parts) {
        ctx.globalAlpha = Math.max(0, p.life / p.max) * 0.7;
        ctx.fillStyle = p.kind === 'spark' ? '#ffd166' : '#cccccc';
        ctx.fillRect(p.x | 0, p.y | 0, 2, 2);
      }
      ctx.globalAlpha = 1;
    },
    clear() { parts.length = 0; },
  };
}
