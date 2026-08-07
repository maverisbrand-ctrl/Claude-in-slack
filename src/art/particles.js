// PIXELWORKS — pixel particle system.
//
// Structure-of-arrays with swap-remove, so a few thousand particles cost one
// tight loop and no allocation. Colours are pre-baked rgba strings per kind
// (a short ramp over the particle lifetime), which keeps fillStyle churn low:
// a full 1000-particle frame touches at most ~6 distinct fill styles per kind.

import { ART_PALETTE } from './palette.js';

const ART_PARTICLE_CAP = 2400;

function artRampFrom(keys, alphas) {
  const out = [];
  for (let i = 0; i < keys.length; i++) {
    const hex = ART_PALETTE[keys[i]];
    const n = parseInt(hex.slice(1), 16);
    out.push(`rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alphas[i]})`);
  }
  return out;
}

// kind -> behaviour. gy is px/ms^2 (negative = rises), drag is per ms.
export const ART_PARTICLE_KINDS = {
  smoke: {
    ramp: artRampFrom(['metalHi', 'metalLite', 'metalMid', 'metalDark', 'metalDark'], [0.55, 0.5, 0.42, 0.3, 0.12]),
    gy: -0.000055, drag: 0.0016, life: [900, 1500], speed: [0.006, 0.022], size: [2, 3], grow: 0.0012, spread: 0.9,
  },
  spark: {
    ramp: artRampFrom(['white', 'emberHot', 'emberLite', 'emberMid', 'rust'], [1, 1, 0.95, 0.8, 0.5]),
    gy: 0.00042, drag: 0.0006, life: [220, 520], speed: [0.05, 0.16], size: [1, 2], grow: -0.0006, spread: 6.3,
  },
  dust: {
    ramp: artRampFrom(['sandLite', 'dirtLite', 'dirtMid', 'dirtDark', 'dirtDark'], [0.8, 0.7, 0.55, 0.35, 0.12]),
    gy: 0.00009, drag: 0.0022, life: [500, 950], speed: [0.02, 0.06], size: [1, 2], grow: 0.0004, spread: 2.2,
  },
  steam: {
    ramp: artRampFrom(['white', 'white', 'ironLite', 'waterLite', 'waterMid'], [0.7, 0.6, 0.45, 0.28, 0.1]),
    gy: -0.00011, drag: 0.0014, life: [700, 1200], speed: [0.01, 0.035], size: [2, 4], grow: 0.0018, spread: 1.1,
  },
  pop: {
    ramp: artRampFrom(['white', 'brassLite', 'brassMid', 'brassDark', 'brassDark'], [1, 0.95, 0.8, 0.55, 0.2]),
    gy: 0.00002, drag: 0.006, life: [180, 340], speed: [0.06, 0.13], size: [1, 2], grow: 0, spread: 6.3,
  },
  sparkle: {
    ramp: artRampFrom(['white', 'crystalLite', 'crystalMid', 'crystalMid', 'waterLite'], [1, 0.9, 0.75, 0.5, 0.2]),
    gy: -0.00003, drag: 0.0018, life: [420, 900], speed: [0.008, 0.04], size: [1, 2], grow: 0, spread: 6.3,
  },
};

export function artCreateParticleSystem(capacity) {
  const cap = Math.max(64, capacity || ART_PARTICLE_CAP);
  const px = new Float32Array(cap);
  const py = new Float32Array(cap);
  const pvx = new Float32Array(cap);
  const pvy = new Float32Array(cap);
  const plife = new Float32Array(cap);
  const pmax = new Float32Array(cap);
  const psize = new Float32Array(cap);
  const pkind = new Uint8Array(cap);
  const kindNames = Object.keys(ART_PARTICLE_KINDS);
  const kindDefs = kindNames.map((k) => ART_PARTICLE_KINDS[k]);
  const kindIndex = {};
  kindNames.forEach((k, i) => { kindIndex[k] = i; });
  let n = 0;

  function spawnOne(ki, def, x, y, o) {
    let slot;
    if (n < cap) slot = n++;
    else slot = (Math.random() * cap) | 0; // saturated: recycle a random particle
    const spread = o.spread == null ? def.spread : o.spread;
    const sp = def.speed[0] + Math.random() * (def.speed[1] - def.speed[0]);
    const speed = o.speed == null ? sp : o.speed;
    // base direction: upward for buoyant kinds, radial for the burst kinds
    const baseAngle = o.angle == null ? (def.gy < 0 ? -Math.PI / 2 : -Math.PI / 2) : o.angle;
    const a = baseAngle + (Math.random() - 0.5) * spread;
    px[slot] = x;
    py[slot] = y;
    pvx[slot] = (o.vx || 0) + Math.cos(a) * speed;
    pvy[slot] = (o.vy || 0) + Math.sin(a) * speed;
    const lf = o.life == null
      ? def.life[0] + Math.random() * (def.life[1] - def.life[0])
      : o.life;
    plife[slot] = lf;
    pmax[slot] = lf;
    psize[slot] = o.size == null
      ? def.size[0] + Math.random() * (def.size[1] - def.size[0])
      : o.size;
    pkind[slot] = ki;
  }

  return {
    get count() { return n; },
    get capacity() { return cap; },
    kinds: kindNames.slice(),

    spawn(kind, x, y, opts) {
      const ki = kindIndex[kind];
      if (ki === undefined) return; // unknown kind: never throw
      const def = kindDefs[ki];
      const o = opts || {};
      const count = Math.max(1, o.count || 1);
      for (let i = 0; i < count; i++) spawnOne(ki, def, x, y, o);
    },

    update(dtMs) {
      const dt = Math.min(100, dtMs || 0);
      for (let i = n - 1; i >= 0; i--) {
        const def = kindDefs[pkind[i]];
        plife[i] -= dt;
        if (plife[i] <= 0) {
          n--;
          if (i !== n) {
            px[i] = px[n]; py[i] = py[n]; pvx[i] = pvx[n]; pvy[i] = pvy[n];
            plife[i] = plife[n]; pmax[i] = pmax[n]; psize[i] = psize[n]; pkind[i] = pkind[n];
          }
          continue;
        }
        const d = 1 - def.drag * dt;
        pvx[i] *= d;
        pvy[i] = pvy[i] * d + def.gy * dt;
        px[i] += pvx[i] * dt;
        py[i] += pvy[i] * dt;
        psize[i] += def.grow * dt;
      }
    },

    draw(ctx) {
      let lastStyle = null;
      for (let i = 0; i < n; i++) {
        const def = kindDefs[pkind[i]];
        const ramp = def.ramp;
        const t = 1 - plife[i] / pmax[i];
        let idx = (t * ramp.length) | 0;
        if (idx >= ramp.length) idx = ramp.length - 1;
        if (idx < 0) idx = 0;
        const style = ramp[idx];
        if (style !== lastStyle) { ctx.fillStyle = style; lastStyle = style; }
        let s = psize[i] | 0;
        if (s < 1) s = 1;
        ctx.fillRect(px[i] | 0, py[i] | 0, s, s);
      }
    },

    clear() { n = 0; },
  };
}
