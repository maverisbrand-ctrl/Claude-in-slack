// PIXELWORKS — terrain tiles and ore overlays.
//
// Seamlessness rule: every repeating structure has a period that divides 32
// (4 / 8 / 16), and every random detail is plotted with wrapping coordinates.
// A detail that runs off the right edge continues on the left edge of the same
// tile, so the pixel density at a tile border is identical to the interior and
// no grid becomes visible, whichever variants end up next to each other.

import { ART_RGBA, artRect, artPx, artPxWrap, artDither, artHLine, artRngMake } from './pixel-buffer.js';

const artPT = ART_RGBA;

function artWrapDisc(buf, cx, cy, r, c) {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r2) artPxWrap(buf, x, y, c);
    }
  }
}

function artWrapDiamond(buf, cx, cy, r, c) {
  for (let y = -r; y <= r; y++) {
    const span = r - Math.abs(y);
    for (let x = -span; x <= span; x++) artPxWrap(buf, cx + x, cy + y, c);
  }
}

// --- ground -----------------------------------------------------------------

export function artDrawGround(buf, kind, variantIndex) {
  const rng = artRngMake(0x51ed + variantIndex * 977 + kind.length * 31 + kind.charCodeAt(0) * 7919);
  if (kind === 'grass') artGroundGrass(buf, rng, variantIndex);
  else if (kind === 'dirt') artGroundDirt(buf, rng, variantIndex);
  else if (kind === 'sand') artGroundSand(buf, rng, variantIndex);
  else if (kind === 'stone') artGroundStone(buf, rng, variantIndex);
  else if (kind === 'water') artGroundWater(buf, rng, variantIndex);
  else artRect(buf, 0, 0, 32, 32, artPT.stoneMid);
}

function artGroundGrass(buf, rng, v) {
  artRect(buf, 0, 0, 32, 32, artPT.grassMid);
  artDither(buf, 0, 0, 32, 32, artPT.grassDark, 'sparse');
  // scattered blades: 2px vertical stroke, lit tip
  const blades = 16 + v * 5;
  for (let i = 0; i < blades; i++) {
    const x = (rng() * 32) | 0, y = (rng() * 32) | 0;
    artPxWrap(buf, x, y, artPT.grassLite);
    artPxWrap(buf, x, y + 1, artPT.grassMid);
    if (rng() < 0.5) artPxWrap(buf, x + 1, y + 1, artPT.grassDark);
  }
  for (let i = 0; i < 10 + v * 3; i++) {
    artPxWrap(buf, (rng() * 32) | 0, (rng() * 32) | 0, artPT.grassDark);
  }
  // a few tiny flowers / dry patches for variety on the later variants
  if (v >= 2) {
    for (let i = 0; i < v; i++) {
      const x = (rng() * 32) | 0, y = (rng() * 32) | 0;
      artWrapDisc(buf, x, y, 1.6, artPT.grassDark);
      artPxWrap(buf, x - 1, y - 1, artPT.grassLite);
    }
  }
}

function artGroundDirt(buf, rng, v) {
  artRect(buf, 0, 0, 32, 32, artPT.dirtMid);
  artDither(buf, 0, 0, 32, 32, artPT.dirtDark, 'sparse');
  for (let i = 0; i < 22 + v * 4; i++) {
    artPxWrap(buf, (rng() * 32) | 0, (rng() * 32) | 0, artPT.dirtDark);
  }
  // small pebbles with top-left light
  for (let i = 0; i < 4 + v; i++) {
    const x = (rng() * 32) | 0, y = (rng() * 32) | 0;
    artWrapDisc(buf, x, y, 1.7, artPT.dirtDark);
    artWrapDisc(buf, x, y, 1.1, artPT.dirtLite);
    artPxWrap(buf, x - 1, y - 1, artPT.sandDark);
  }
  for (let i = 0; i < 8; i++) {
    artPxWrap(buf, (rng() * 32) | 0, (rng() * 32) | 0, artPT.dirtLite);
  }
}

function artGroundSand(buf, rng, v) {
  artRect(buf, 0, 0, 32, 32, artPT.sandMid);
  // ripples: period 8 vertically, wave period 16 horizontally → tiles cleanly
  for (let y = 0; y < 32; y++) {
    if ((y + v * 2) % 8 !== 0) continue;
    for (let x = 0; x < 32; x++) {
      const off = Math.round(Math.sin(((x + v * 4) / 16) * Math.PI * 2) * 1.5);
      artPxWrap(buf, x, y + off, artPT.sandDark);
      artPxWrap(buf, x, y + off - 1, artPT.sandLite);
    }
  }
  for (let i = 0; i < 18 + v * 4; i++) {
    artPxWrap(buf, (rng() * 32) | 0, (rng() * 32) | 0, rng() < 0.5 ? artPT.sandLite : artPT.sandDark);
  }
}

function artGroundStone(buf, rng, v) {
  artRect(buf, 0, 0, 32, 32, artPT.stoneMid);
  artDither(buf, 0, 0, 32, 32, artPT.stoneDark, 'sparse');
  // slab joints on a 16px grid, offset per variant → still tiles at 32
  const off = v * 4;
  for (let x = 0; x < 32; x++) {
    artPxWrap(buf, x, off, artPT.stoneDark);
    artPxWrap(buf, x, off + 1, artPT.stoneLite);
  }
  for (let y = 0; y < 16; y++) {
    artPxWrap(buf, off + 6, y + off + 2, artPT.stoneDark);
    artPxWrap(buf, off + 7, y + off + 2, artPT.stoneLite);
    artPxWrap(buf, off + 22, y + off + 18, artPT.stoneDark);
    artPxWrap(buf, off + 23, y + off + 18, artPT.stoneLite);
  }
  for (let i = 0; i < 14 + v * 4; i++) {
    artPxWrap(buf, (rng() * 32) | 0, (rng() * 32) | 0, rng() < 0.4 ? artPT.stoneLite : artPT.stoneDark);
  }
}

function artGroundWater(buf, rng, v) {
  artRect(buf, 0, 0, 32, 32, artPT.waterMid);
  artDither(buf, 0, 0, 32, 32, artPT.waterDark, 'checker');
  // wave dashes on an 8px lattice, phase-shifted per variant
  for (let y = 0; y < 32; y += 8) {
    for (let x = 0; x < 32; x += 8) {
      const px = x + ((y / 8 + v) % 4) * 2;
      artPxWrap(buf, px, y + 2, artPT.waterLite);
      artPxWrap(buf, px + 1, y + 2, artPT.waterLite);
      artPxWrap(buf, px + 2, y + 3, artPT.waterLite);
      artPxWrap(buf, px - 1, y + 3, artPT.waterDark);
    }
  }
  for (let i = 0; i < 6 + v * 2; i++) {
    const x = (rng() * 32) | 0, y = (rng() * 32) | 0;
    artPxWrap(buf, x, y, artPT.waterLite);
    artPxWrap(buf, x + 1, y, artPT.waterLite);
  }
}

// --- ore overlays -----------------------------------------------------------

const ART_ORE_TONES = {
  iron: ['ironDark', 'ironMid', 'ironLite'],
  copper: ['copperDark', 'copperMid', 'copperLite'],
  coal: ['coalDark', 'coalMid', 'metalMid'],
  stone: ['stoneDark', 'stoneMid', 'stoneLite'],
  crystal: ['waterLite', 'crystalMid', 'crystalLite'],
  oil: ['coalDark', 'oilMid', 'crystalMid'],
};

export function artDrawOre(buf, kind, densityIndex) {
  const tones = ART_ORE_TONES[kind] || ART_ORE_TONES.stone;
  const dark = artPT[tones[0]], mid = artPT[tones[1]], lite = artPT[tones[2]];
  const rng = artRngMake(0x0e2a + densityIndex * 7213 + kind.charCodeAt(0) * 131 + kind.length * 17);
  // Small nuggets, not boulders: the ground below has to stay recognisable and
  // the three densities have to be tellable apart at a glance.
  const counts = [4, 8, 13];
  const n = counts[Math.min(2, densityIndex)];

  if (kind === 'oil') return artOreOil(buf, rng, n, dark, mid, lite);
  if (kind === 'crystal') return artOreCrystal(buf, rng, n, dark, mid, lite);

  for (let i = 0; i < n; i++) {
    const x = (rng() * 32) | 0, y = (rng() * 32) | 0;
    const r = 1.6 + rng() * 1.1;
    artWrapDisc(buf, x, y, r + 0.7, artPT.shadow);
    artWrapDisc(buf, x, y, r, dark);
    artWrapDisc(buf, x - 0.4, y - 0.4, r - 0.8, mid);
    artPxWrap(buf, x - 1, y - 1, lite);
    if (kind === 'coal') artPxWrap(buf, x + 1, y, lite);
    // metallic glint separates iron/copper from the plain stone field
    if (kind === 'iron' || kind === 'copper') artPxWrap(buf, x, y - 1, artPT.white);
  }
  // fine grit between the lumps so thin fields still read as ore
  for (let i = 0; i < n; i++) {
    const x = (rng() * 32) | 0, y = (rng() * 32) | 0;
    artPxWrap(buf, x, y, artPT.shadow);
    artPxWrap(buf, x, y - 1, mid);
  }
}

function artOreCrystal(buf, rng, n, dark, mid, lite) {
  for (let i = 0; i < n; i++) {
    const x = (rng() * 32) | 0, y = (rng() * 32) | 0;
    const r = 2 + ((rng() * 1.6) | 0);
    artWrapDiamond(buf, x, y, r + 1, artPT.shadow);
    artWrapDiamond(buf, x, y, r, dark);
    artWrapDiamond(buf, x, y - 1, r - 1, mid);
    artPxWrap(buf, x, y - r + 1, lite);
    artPxWrap(buf, x - 1, y - 1, lite);
  }
}

function artOreOil(buf, rng, n, dark, mid, lite) {
  for (let i = 0; i < n; i++) {
    const x = (rng() * 32) | 0, y = (rng() * 32) | 0;
    const r = 2.4 + rng() * 1.8;
    artWrapDisc(buf, x, y, r + 0.8, artPT.shadow);
    artWrapDisc(buf, x, y, r, dark);
    artWrapDisc(buf, x, y, r - 1.5, mid);
    // iridescent sheen, dithered
    artPxWrap(buf, x - 1, y - 1, lite);
    artPxWrap(buf, x + 1, y - 2, lite);
    artPxWrap(buf, x - 2, y + 1, dark);
  }
}

// Small dark vignette used by the atlas to keep ore reading over bright ground.
export function artOreShadowBand(buf) {
  artHLine(buf, 0, 31, 31, artPT.shadow);
}
