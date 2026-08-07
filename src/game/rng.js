// Seeded PRNG (mulberry32) + small hash helpers. DOM-free, deterministic.
// The simulation must never call Math.random().

export function rngCreate(seed) {
  return { s: (seed >>> 0) || 0x9e3779b9 };
}

export function rngNextU32(r) {
  r.s = (r.s + 0x6d2b79f5) >>> 0;
  let t = r.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
}

export function rngFloat(r) {
  return rngNextU32(r) / 4294967296;
}

export function rngInt(r, n) {
  if (n <= 0) return 0;
  return rngNextU32(r) % n;
}

export function rngRange(r, lo, hi) {
  return lo + rngInt(r, hi - lo + 1);
}

// Stable per-coordinate hash — used for terrain variants, no state involved.
export function rngHash2(x, y, seed) {
  let h = (seed ^ 0x27d4eb2d) >>> 0;
  h = Math.imul(h ^ (x + 0x9e3779b9), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (y + 0xc2b2ae35), 0xc2b2ae35) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0x165667b1) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

// FNV-1a style incremental hash for state fingerprints.
export function rngHashInit() { return 0x811c9dc5 >>> 0; }

export function rngHashStep(h, value) {
  let v = value | 0;
  h = (h ^ (v & 0xff)) >>> 0; h = Math.imul(h, 0x01000193) >>> 0;
  h = (h ^ ((v >>> 8) & 0xff)) >>> 0; h = Math.imul(h, 0x01000193) >>> 0;
  h = (h ^ ((v >>> 16) & 0xff)) >>> 0; h = Math.imul(h, 0x01000193) >>> 0;
  h = (h ^ ((v >>> 24) & 0xff)) >>> 0; h = Math.imul(h, 0x01000193) >>> 0;
  return h >>> 0;
}

export function rngHashString(h, str) {
  for (let i = 0; i < str.length; i++) {
    h = (h ^ str.charCodeAt(i)) >>> 0;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
