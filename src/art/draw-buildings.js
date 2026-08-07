// PIXELWORKS — buildings, 32x32, four pre-rendered rotations, animated.
//
// Convention: `dir` is the OUTPUT direction, 0 = east, 1 = south, 2 = west,
// 3 = north (clockwise). The chassis is always drawn unrotated so the light
// stays top-left; only directional details (chutes, arrows, belt flow) are
// mirrored through artPxDir/artRectDir.
//
// Belt curves: `cw` means the item turns clockwise, i.e. it enters travelling
// in direction (dir + 3) % 4 and leaves travelling in direction `dir`.
// `ccw` enters travelling in direction (dir + 1) % 4.

import {
  ART_RGBA, artPx, artRect, artFrameRect, artHLine, artVLine, artLine,
  artDisc, artRing, artPoly, artDither, artRngMake,
} from './pixel-buffer.js';

const artPB = ART_RGBA;

// --- direction helpers ------------------------------------------------------

export const ART_DIR_DX = [1, 0, -1, 0];
export const ART_DIR_DY = [0, 1, 0, -1];

// Plot a pixel given in east-orientation coordinates, rotated to `dir`.
export function artPxDir(buf, dir, x, y, c) {
  switch (dir & 3) {
    case 0: artPx(buf, x, y, c); break;
    case 1: artPx(buf, 31 - y, x, c); break;
    case 2: artPx(buf, 31 - x, 31 - y, c); break;
    default: artPx(buf, y, 31 - x, c); break;
  }
}

export function artRectDir(buf, dir, x, y, w, h, c) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) artPxDir(buf, dir, x + i, y + j, c);
}

// --- shared chassis ---------------------------------------------------------

// Standard machine housing: 1px shadow border, lit top/left, dark bottom/right,
// four bolts and a dithered floor plate.
export function artChassis(buf, body, lite, dark, plate) {
  artRect(buf, 0, 0, 32, 32, artPB.shadow);
  artRect(buf, 1, 1, 30, 30, body);
  artHLine(buf, 1, 30, 1, lite);
  artVLine(buf, 1, 1, 30, lite);
  artHLine(buf, 1, 30, 30, dark);
  artVLine(buf, 30, 1, 30, dark);
  if (plate != null) {
    // recessed plate: dark rim on the lit side, light rim on the shaded side
    artRect(buf, 4, 4, 24, 24, plate);
    artHLine(buf, 4, 27, 4, dark);
    artVLine(buf, 4, 4, 27, dark);
    artHLine(buf, 4, 27, 27, lite);
    artVLine(buf, 27, 4, 27, lite);
    // panel seams instead of noise
    artHLine(buf, 6, 25, 9, dark);
    artHLine(buf, 6, 25, 10, plate === artPB.metalDark ? artPB.metalMid : lite);
    artHLine(buf, 6, 25, 22, dark);
    artHLine(buf, 6, 25, 23, plate === artPB.metalDark ? artPB.metalMid : lite);
  }
  artBolt(buf, 2, 2, lite, dark);
  artBolt(buf, 27, 2, lite, dark);
  artBolt(buf, 2, 27, lite, dark);
  artBolt(buf, 27, 27, lite, dark);
}

export function artBolt(buf, x, y, lite, dark) {
  artRect(buf, x, y, 3, 3, dark);
  artRect(buf, x, y, 2, 2, lite);
  artPx(buf, x + 1, y + 1, artPB.metalHi);
}

// Warning stripes (brass / shadow) along one edge, drawn in `dir` space.
function artHazardEdge(buf, dir, y, a, b) {
  for (let x = 2; x < 30; x++) {
    const c = ((x + y) % 6) < 3 ? a : b;
    artPxDir(buf, dir, x, y, c);
    artPxDir(buf, dir, x, y + 1, c);
  }
}

// Output chute: a brass mouth plus an arrow pointing out of the `dir` edge.
export function artOutputChute(buf, dir, hot) {
  artRectDir(buf, dir, 26, 12, 5, 8, artPB.metalDark);
  artRectDir(buf, dir, 27, 13, 4, 6, artPB.brassDark);
  artRectDir(buf, dir, 27, 13, 4, 1, artPB.brassMid);
  for (let i = 0; i < 4; i++) artPxDir(buf, dir, 26 + i, 15, hot ? artPB.brassLite : artPB.brassMid);
  // arrow head
  artPxDir(buf, dir, 29, 14, artPB.brassLite);
  artPxDir(buf, dir, 29, 15, artPB.brassLite);
  artPxDir(buf, dir, 29, 16, artPB.brassLite);
  artPxDir(buf, dir, 29, 17, artPB.brassLite);
  artPxDir(buf, dir, 30, 15, artPB.brassLite);
  artPxDir(buf, dir, 30, 16, artPB.brassLite);
}

// Input mouth on the opposite edge.
export function artInputMouth(buf, dir) {
  const d = (dir + 2) & 3;
  artRectDir(buf, d, 28, 11, 3, 10, artPB.metalDark);
  artRectDir(buf, d, 29, 12, 2, 8, artPB.shadow);
  artRectDir(buf, d, 29, 12, 2, 1, artPB.metalLite);
}

// Status lamp — bright while running, the dim map kills it for `.idle`.
export function artStatusLamp(buf, x, y, on) {
  artRect(buf, x - 1, y - 1, 4, 4, artPB.shadow);
  artRect(buf, x, y, 2, 2, on ? artPB.uiGood : artPB.metalMid);
  if (on) artPx(buf, x, y, artPB.white);
}

// --- belts ------------------------------------------------------------------

export function artDrawBelt(buf, dir, frame, opts) {
  const fast = !!(opts && opts.fast);
  const curve = (opts && opts.curve) | 0; // 0 straight, +1 cw, -1 ccw
  const surf = fast ? artPB.fastMid : artPB.beltMid;
  const stud = fast ? artPB.fastLite : artPB.beltLite;
  const studHi = artPB.metalHi;
  const phase = frame & 7;

  if (curve === 0) artBeltStraight(buf, dir, phase, surf, stud, studHi);
  else artBeltCurve(buf, dir, phase, surf, stud, studHi, curve);

  if (fast) {
    // brass speed marks on the rails so the tier is obvious at a glance
    for (let i = 4; i < 29; i += 8) {
      if (curve === 0 && (dir & 1) === 0) { artPx(buf, i, 1, artPB.brassMid); artPx(buf, i, 30, artPB.brassMid); }
      else if (curve === 0) { artPx(buf, 1, i, artPB.brassMid); artPx(buf, 30, i, artPB.brassMid); }
    }
  }
}

function artBeltStraight(buf, dir, phase, surf, stud, studHi) {
  const horiz = (dir & 1) === 0;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const across = horiz ? y - 15.5 : x - 15.5;
      const av = Math.abs(across);
      let u;
      if (dir === 0) u = x; else if (dir === 2) u = 31 - x; else if (dir === 1) u = y; else u = 31 - y;
      artPx(buf, x, y, artBeltPixel(u, av, across < 0, phase, surf, stud, studHi, x, y));
    }
  }
}

// Curve geometry (arc length + distance from the belt centre line) only depends
// on dir/sense, so it is computed once and reused by all eight frames.
const artCurveGeomCache = new Map();

function artCurveGeom(dir, sense) {
  const key = dir * 2 + (sense > 0 ? 1 : 0);
  const hit = artCurveGeomCache.get(key);
  if (hit) return hit;
  const dIn = sense > 0 ? (dir + 3) & 3 : (dir + 1) & 3;
  const sIn = (dIn + 2) & 3; // side the item enters through
  const edgeMid = [[32, 16], [16, 32], [0, 16], [16, 0]];
  const inMid = edgeMid[sIn], outMid = edgeMid[dir];
  // pivot = corner shared by the entry edge and the exit edge
  const px = (sIn & 1) === 0 ? inMid[0] : outMid[0];
  const py = (sIn & 1) === 0 ? outMid[1] : inMid[1];
  let eux = inMid[0] - px, euy = inMid[1] - py;
  let evx = outMid[0] - px, evy = outMid[1] - py;
  const eul = Math.hypot(eux, euy) || 1, evl = Math.hypot(evx, evy) || 1;
  eux /= eul; euy /= eul; evx /= evl; evy /= evl;
  const along = new Float32Array(1024);
  const across = new Float32Array(1024);
  const mask = new Uint8Array(1024);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const i = y * 32 + x;
      const dx = x + 0.5 - px, dy = y + 0.5 - py;
      const r = Math.hypot(dx, dy);
      const av = Math.abs(r - 16);
      if (av > 16) continue;
      const theta = Math.atan2(dx * evx + dy * evy, dx * eux + dy * euy);
      if (theta < -0.05) continue;
      along[i] = theta * 16;
      across[i] = av;
      mask[i] = 1;
    }
  }
  const geom = { along, across, mask };
  artCurveGeomCache.set(key, geom);
  return geom;
}

function artBeltCurve(buf, dir, phase, surf, stud, studHi, sense) {
  const g = artCurveGeom(dir, sense);
  buf.data.fill(0);
  for (let i = 0; i < 1024; i++) {
    if (!g.mask[i]) continue;
    const x = i & 31, y = i >> 5;
    buf.data[i] = artBeltPixel(g.along[i], g.across[i], x + y < 31, phase, surf, stud, studHi, x, y);
  }
  artCornerPlate(buf, g.mask);
}

// Fill everything the arc did not cover with a clean machine plate and put a
// 1px dark edge where the plate meets the belt. `mask` marks the belt pixels,
// so rails (which share the plate colour) are never eaten by the edge pass.
function artCornerPlate(buf, mask) {
  const d = buf.data;
  for (let i = 0; i < 1024; i++) if (!mask[i]) d[i] = artPB.metalMid;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const i = y * 32 + x;
      if (mask[i]) continue;
      const nb = (x > 0 && mask[i - 1]) || (x < 31 && mask[i + 1])
        || (y > 0 && mask[i - 32]) || (y < 31 && mask[i + 32]);
      if (nb) d[i] = artPB.shadow;
      else if ((x & 7) === 3 && (y & 7) === 3) d[i] = artPB.metalLite;
    }
  }
}

// One belt pixel: rails, surface, moving chevron.
// The chevron is a shallow V (tip pointing the way the items travel) with a
// bright leading edge and a dark gap in front of it — that pair is what makes
// the direction readable even at 1x zoom.
function artBeltPixel(u, av, lit, phase, surf, stud, studHi, x, y) {
  if (av > 15) return artPB.shadow;
  if (av > 13.5) return lit ? artPB.metalLite : artPB.metalMid;
  if (av > 12.5) return artPB.metalDark;
  const k = 12.5 - av;
  let t = (u - k * 0.34 + phase) % 8;
  if (t < 0) t += 8;
  if (t < 1.2) return stud;
  if (t < 2.2) return studHi;
  if (t < 3.1) return artPB.beltDark;
  // very light shading towards the rails, no hatching (items must stay readable)
  if (av > 11) return artPB.beltDark;
  return surf;
}

// --- tunnels ----------------------------------------------------------------

export function artDrawTunnel(buf, dir, isIn) {
  artBeltStraight(buf, dir, 0, artPB.beltMid, artPB.beltLite, artPB.metalHi);
  // concrete head on the side where the belt disappears / appears
  const d = isIn ? dir : (dir + 2) & 3;
  artRectDir(buf, d, 18, 1, 13, 30, artPB.stoneMid);
  artRectDir(buf, d, 18, 1, 1, 30, artPB.stoneLite);
  artRectDir(buf, d, 18, 1, 13, 1, artPB.stoneLite);
  artRectDir(buf, d, 18, 30, 13, 1, artPB.shadow);
  artRectDir(buf, d, 30, 1, 1, 30, artPB.shadow);
  // dark mouth
  artRectDir(buf, d, 21, 8, 8, 16, artPB.shadow);
  artRectDir(buf, d, 22, 9, 6, 14, artPB.coalDark);
  artRectDir(buf, d, 22, 9, 6, 1, artPB.stoneDark);
  // arrow: into the mouth for `in`, out of it for `out`
  const a = isIn ? artPB.uiInfo : artPB.brassLite;
  for (let i = 0; i < 4; i++) {
    if (isIn) {
      artPxDir(buf, d, 23 + i, 12 + i, a); artPxDir(buf, d, 23 + i, 19 - i, a);
    } else {
      artPxDir(buf, d, 26 - i, 12 + i, a); artPxDir(buf, d, 26 - i, 19 - i, a);
    }
  }
  artRectDir(buf, d, 19, 3, 2, 2, artPB.brassMid);
  artRectDir(buf, d, 19, 27, 2, 2, artPB.brassMid);
}

// --- miner ------------------------------------------------------------------

export function artDrawMiner(buf, dir, frame) {
  artChassis(buf, artPB.metalMid, artPB.metalLite, artPB.metalDark, null);
  // rust accents + support legs
  artRect(buf, 2, 13, 3, 6, artPB.rust);
  artRect(buf, 27, 13, 3, 6, artPB.rust);
  artRect(buf, 6, 2, 20, 3, artPB.metalDark);
  artHLine(buf, 6, 25, 2, artPB.metalLite);
  artRect(buf, 6, 27, 20, 3, artPB.metalDark);
  // bore pit the drill works in
  artDisc(buf, 15.5, 17, 10, artPB.shadow);
  artDisc(buf, 15.5, 17, 9, artPB.metalDark);
  artRing(buf, 15.5, 17, 9, 8, artPB.metalLite);
  artDisc(buf, 15.5, 17, 7.5, artPB.coalDark);
  for (let i = 0; i < 10; i++) artPx(buf, 9 + (i * 7) % 14, 12 + (i * 5) % 11, artPB.metalDark);
  // drill: cone with spiral flutes; the flute phase is the rotation
  const bob = [0, 1, 2, 2, 1, 0][frame % 6];
  const top = 6 + bob;
  for (let i = 0; i < 16; i++) {
    const y = top + i;
    const half = 4.5 - i * 0.26;
    if (half < 0.5) break;
    const x0 = Math.round(15.5 - half), x1 = Math.round(15.5 + half);
    artHLine(buf, x0, x1, y, artPB.ironMid);
    artPx(buf, x0, y, artPB.ironLite);
    artPx(buf, x1, y, artPB.ironDark);
    // two spiral grooves
    const span = x1 - x0;
    if (span > 1) {
      const g1 = x0 + ((i * 2 + frame * 2) % (span + 1));
      const g2 = x0 + ((i * 2 + frame * 2 + Math.round(span / 2)) % (span + 1));
      artPx(buf, g1, y, artPB.ironDark);
      artPx(buf, g2, y, artPB.ironLite);
    }
  }
  // shank and tip
  artRect(buf, 13, top - 4, 6, 4, artPB.metalLite);
  artRect(buf, 13, top - 4, 6, 1, artPB.metalHi);
  artRect(buf, 14, top - 6, 4, 2, artPB.brassMid);
  artPx(buf, 15, top + 16, artPB.metalHi);
  artPx(buf, 16, top + 16, artPB.metalHi);
  // impact sparks + rubble on the down stroke
  if (bob >= 2) {
    artPx(buf, 12, top + 15, artPB.emberLite);
    artPx(buf, 19, top + 14, artPB.emberHot);
    artPx(buf, 17, top + 17, artPB.emberMid);
    artPx(buf, 10, top + 12, artPB.dirtLite);
  }
  artStatusLamp(buf, 4, 27, (frame % 6) < 3);
  artOutputChute(buf, dir, true);
}

// --- furnace ----------------------------------------------------------------

export function artDrawFurnace(buf, dir, frame) {
  artRect(buf, 0, 0, 32, 32, artPB.shadow);
  artRect(buf, 1, 1, 30, 30, artPB.stoneMid);
  artHLine(buf, 1, 30, 1, artPB.stoneLite);
  artVLine(buf, 1, 1, 30, artPB.stoneLite);
  artHLine(buf, 1, 30, 30, artPB.stoneDark);
  artVLine(buf, 30, 1, 30, artPB.stoneDark);
  // brick courses
  for (let y = 4; y < 30; y += 5) {
    artHLine(buf, 2, 29, y, artPB.stoneDark);
    for (let x = 2 + ((y / 5) & 1) * 4; x < 30; x += 8) artVLine(buf, x, y + 1, y + 4, artPB.stoneDark);
  }
  for (let y = 4; y < 30; y += 5) artHLine(buf, 2, 29, y + 1, artPB.stoneLite);
  // metal band
  artRect(buf, 1, 12, 30, 2, artPB.metalDark);
  artHLine(buf, 1, 30, 12, artPB.metalLite);
  // chimney (top-right), lit from the left
  artRect(buf, 21, 1, 7, 8, artPB.metalDark);
  artVLine(buf, 21, 1, 8, artPB.metalLite);
  artRect(buf, 22, 2, 5, 2, artPB.shadow);
  // fire chamber
  const glow = frame % 4;
  artRect(buf, 9, 16, 14, 12, artPB.shadow);
  artPoly(buf, [[10, 27], [10, 20], [16, 16], [22, 20], [22, 27]], artPB.coalDark);
  const hot = [artPB.emberMid, artPB.emberLite, artPB.emberHot, artPB.emberLite][glow];
  const warm = [artPB.rust, artPB.emberMid, artPB.emberLite, artPB.emberMid][glow];
  artPoly(buf, [[12, 26], [12, 21], [16, 18], [20, 21], [20, 26]], warm);
  artPoly(buf, [[13, 26], [14, 22], [16, 20], [18, 22], [19, 26]], hot);
  artDither(buf, 12, 20, 9, 7, warm, 'checker');
  artPx(buf, 16, 22, artPB.emberHot);
  if (glow >= 1) { artPx(buf, 15, 24, artPB.emberHot); artPx(buf, 18, 23, artPB.emberHot); }
  if (glow >= 2) { artRect(buf, 14, 25, 5, 2, artPB.emberHot); }
  // grate bars
  for (let x = 11; x < 22; x += 3) artVLine(buf, x, 24, 27, artPB.metalDark);
  // glow spill on the floor
  artHLine(buf, 10, 21, 28, glow >= 2 ? artPB.emberMid : artPB.rust);
  artStatusLamp(buf, 4, 25, glow >= 2);
  artOutputChute(buf, dir, true);
}

// --- assembler --------------------------------------------------------------

export function artDrawAssembler(buf, dir, frame) {
  artChassis(buf, artPB.metalMid, artPB.metalLite, artPB.metalDark, null);
  // work table (lighter than the housing so the arm reads against it)
  artRect(buf, 5, 5, 22, 22, artPB.shadow);
  artRect(buf, 6, 6, 20, 20, artPB.metalLite);
  artRect(buf, 7, 7, 18, 18, artPB.metalMid);
  artHLine(buf, 7, 24, 7, artPB.metalHi);
  artVLine(buf, 7, 7, 24, artPB.metalHi);
  for (let y = 9; y < 24; y += 4) artHLine(buf, 8, 23, y, artPB.metalLite);
  // workpiece in the middle, grows over the cycle
  const step = frame % 6;
  artRect(buf, 12, 12, 8, 8, artPB.metalDark);
  artFrameRect(buf, 12, 12, 8, 8, artPB.shadow);
  artRect(buf, 13, 13, 6, 6, artPB.stoneDark);
  const grow = 1 + Math.floor(step / 3);
  artRect(buf, 16 - grow, 16 - grow, grow * 2, grow * 2, artPB.brassMid);
  artPx(buf, 16 - grow, 16 - grow, artPB.brassLite);
  // robot arm: shoulder in the top-left corner, elbow, gripper
  const a = step * (Math.PI * 2 / 6) - Math.PI / 2;
  const sx = 9, sy = 9;
  const hx = Math.round(15.5 + Math.cos(a) * 6.5), hy = Math.round(15.5 + Math.sin(a) * 6.5);
  const ex = Math.round((sx + hx) / 2 + Math.cos(a + 1.6) * 3);
  const ey = Math.round((sy + hy) / 2 + Math.sin(a + 1.6) * 3);
  artThickLine(buf, sx, sy, ex, ey, artPB.shadow, 4);
  artThickLine(buf, ex, ey, hx, hy, artPB.shadow, 4);
  artThickLine(buf, sx, sy, ex, ey, artPB.brassMid, 2);
  artThickLine(buf, ex, ey, hx, hy, artPB.brassMid, 2);
  artThickLine(buf, sx, sy - 1, ex, ey - 1, artPB.brassLite, 1);
  artThickLine(buf, ex, ey - 1, hx, hy - 1, artPB.brassLite, 1);
  // shoulder + elbow joints
  artDisc(buf, sx, sy, 2.6, artPB.metalDark);
  artDisc(buf, sx, sy, 1.6, artPB.metalHi);
  artDisc(buf, ex, ey, 1.9, artPB.metalLite);
  // gripper prongs
  artRect(buf, hx - 1, hy - 1, 3, 3, artPB.metalHi);
  artPx(buf, hx - 2, hy - 2, artPB.metalDark);
  artPx(buf, hx + 2, hy - 2, artPB.metalDark);
  artPx(buf, hx - 2, hy + 2, artPB.metalDark);
  artPx(buf, hx + 2, hy + 2, artPB.metalDark);
  // weld flash
  if (step === 1 || step === 4) {
    artPx(buf, hx, hy + 2, artPB.emberHot);
    artPx(buf, hx + 1, hy + 3, artPB.emberLite);
    artPx(buf, hx - 1, hy + 3, artPB.emberMid);
  }
  artStatusLamp(buf, 27, 2, true);
  artInputMouth(buf, dir);
  artOutputChute(buf, dir, true);
}

// Line with a square pen of the given radius.
function artThickLine(buf, x0, y0, x1, y1, c, rad) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / steps);
    const y = Math.round(y0 + (y1 - y0) * i / steps);
    artRect(buf, x - (rad >> 1), y - (rad >> 1), rad, rad, c);
  }
}

// --- cutter -----------------------------------------------------------------

export function artDrawCutter(buf, dir, frame) {
  artChassis(buf, artPB.metalMid, artPB.metalLite, artPB.metalDark, artPB.metalDark);
  // guide slot across the machine
  artRect(buf, 2, 14, 28, 5, artPB.shadow);
  artRect(buf, 2, 15, 28, 3, artPB.stoneDark);
  // saw blade: bright rim, dark body, chunky teeth cut out of the outline
  const spin = (frame % 4) * (Math.PI * 2 / 8 / 4);
  artDisc(buf, 15.5, 15.5, 10.5, artPB.shadow);
  artDisc(buf, 15.5, 15.5, 9.5, artPB.ironLite);
  artDisc(buf, 15.5, 15.5, 8, artPB.metalDark);
  artRing(buf, 15.5, 15.5, 8, 7, artPB.ironMid);
  for (let i = 0; i < 8; i++) {
    const t = spin + i * (Math.PI * 2 / 8);
    // tooth: a bright wedge sticking out, with a dark gouge behind it
    const tx = 15.5 + Math.cos(t) * 10.6, ty = 15.5 + Math.sin(t) * 10.6;
    artDisc(buf, tx, ty, 1.9, artPB.ironLite);
    artPx(buf, tx - 1, ty - 1, artPB.metalHi);
    const gx = 15.5 + Math.cos(t + 0.42) * 10, gy = 15.5 + Math.sin(t + 0.42) * 10;
    artDisc(buf, gx, gy, 1.6, artPB.shadow);
  }
  // spokes + hub
  for (let i = 0; i < 4; i++) {
    const t = spin * 2 + i * (Math.PI / 2);
    artLine(buf, 15.5 + Math.cos(t) * 2.5, 15.5 + Math.sin(t) * 2.5,
      15.5 + Math.cos(t) * 7, 15.5 + Math.sin(t) * 7, artPB.ironMid);
  }
  artDisc(buf, 15.5, 15.5, 3.2, artPB.metalLite);
  artDisc(buf, 15.5, 15.5, 1.8, artPB.metalDark);
  // sparks where the blade meets the slot
  const sp = frame % 4;
  artPx(buf, 24, 17 + (sp & 1), artPB.emberHot);
  artPx(buf, 26, 16 + sp, artPB.emberLite);
  artPx(buf, 22, 19, artPB.emberMid);
  artStatusLamp(buf, 4, 25, true);
  artOutputChute(buf, dir, true);
}

// --- press ------------------------------------------------------------------

export function artDrawPress(buf, dir, frame) {
  artChassis(buf, artPB.metalMid, artPB.metalLite, artPB.metalDark, artPB.metalDark);
  // pillars
  artRect(buf, 4, 3, 4, 26, artPB.metalDark);
  artRect(buf, 24, 3, 4, 26, artPB.metalDark);
  artVLine(buf, 4, 3, 28, artPB.metalLite);
  artVLine(buf, 24, 3, 28, artPB.metalLite);
  // anvil
  artRect(buf, 8, 24, 16, 5, artPB.stoneDark);
  artHLine(buf, 8, 23, 24, artPB.stoneLite);
  // stamp head
  const drop = [0, 4, 7, 4][frame % 4];
  const y = 6 + drop;
  artRect(buf, 8, y, 16, 8, artPB.shadow);
  artRect(buf, 9, y + 1, 14, 6, artPB.metalLite);
  artRect(buf, 9, y + 1, 14, 2, artPB.metalHi);
  artRect(buf, 10, y + 5, 12, 2, artPB.metalDark);
  artRect(buf, 13, y - 4, 6, 5, artPB.metalDark);
  artVLine(buf, 13, y - 4, y, artPB.metalLite);
  artRect(buf, 6, y + 2, 3, 3, artPB.brassMid);
  artRect(buf, 23, y + 2, 3, 3, artPB.brassMid);
  // workpiece + impact
  artRect(buf, 12, 22, 8, 2, artPB.ironMid);
  artHLine(buf, 12, 19, 22, artPB.ironLite);
  if (drop === 7) {
    artHLine(buf, 9, 22, 21, artPB.emberHot);
    artPx(buf, 8, 20, artPB.emberLite);
    artPx(buf, 23, 20, artPB.emberLite);
  }
  artStatusLamp(buf, 27, 27, drop !== 0);
  artOutputChute(buf, dir, true);
}

// --- mixer ------------------------------------------------------------------

export function artDrawMixer(buf, dir, frame) {
  artChassis(buf, artPB.metalMid, artPB.metalLite, artPB.metalDark, null);
  // vat
  artDisc(buf, 15.5, 15.5, 12, artPB.shadow);
  artDisc(buf, 15.5, 15.5, 11, artPB.metalDark);
  artRing(buf, 15.5, 15.5, 11, 9.5, artPB.metalLite);
  artDisc(buf, 15.5, 15.5, 9.5, artPB.waterDark);
  artDisc(buf, 15.5, 15.5, 9, artPB.crystalMid);
  // swirling liquid: three arms rotating with the frame
  const a0 = (frame % 4) * (Math.PI * 2 / 4);
  for (let i = 0; i < 3; i++) {
    const base = a0 + i * (Math.PI * 2 / 3);
    for (let t = 0; t < 9; t++) {
      const rr = 2 + t * 0.85;
      const aa = base + t * 0.28;
      artPx(buf, 15.5 + Math.cos(aa) * rr, 15.5 + Math.sin(aa) * rr, t < 5 ? artPB.crystalLite : artPB.waterLite);
    }
  }
  artDither(buf, 8, 8, 16, 16, artPB.waterLite, 'sparse');
  // paddle shaft
  artDisc(buf, 15.5, 15.5, 2.4, artPB.metalDark);
  artDisc(buf, 15.5, 15.5, 1.4, artPB.metalHi);
  // brass clamps
  artRect(buf, 14, 1, 4, 4, artPB.brassMid);
  artRect(buf, 14, 1, 4, 1, artPB.brassLite);
  artRect(buf, 14, 27, 4, 4, artPB.brassDark);
  artStatusLamp(buf, 4, 4, true);
  artOutputChute(buf, dir, true);
}

// --- splitter / merger ------------------------------------------------------

export function artDrawSplitter(buf, dir, frame) {
  artSplitBase(buf, dir);
  // one input at the back, three possible outputs (front, left, right)
  artBeltStubDir(buf, (dir + 2) & 3, true);
  artBeltStubDir(buf, dir, false);
  artBeltStubDir(buf, (dir + 1) & 3, false);
  artBeltStubDir(buf, (dir + 3) & 3, false);
  const on = frame & 1;
  artStatusLamp(buf, 4, 4, on === 0);
  artStatusLamp(buf, 26, 4, on === 1);
  // round-robin marker in the middle
  artDisc(buf, 15.5, 15.5, 4, artPB.shadow);
  artDisc(buf, 15.5, 15.5, 3, artPB.metalLite);
  artPx(buf, on ? 17 : 14, 15, artPB.uiInfo);
  artPx(buf, on ? 17 : 14, 16, artPB.uiInfo);
}

export function artDrawMerger(buf, dir, frame) {
  artSplitBase(buf, dir);
  artBeltStubDir(buf, dir, false);
  artBeltStubDir(buf, (dir + 2) & 3, true);
  artBeltStubDir(buf, (dir + 1) & 3, true);
  artBeltStubDir(buf, (dir + 3) & 3, true);
  const on = frame & 1;
  artStatusLamp(buf, 4, 26, on === 0);
  artStatusLamp(buf, 26, 26, on === 1);
  artDisc(buf, 15.5, 15.5, 4, artPB.shadow);
  artDisc(buf, 15.5, 15.5, 3, artPB.brassMid);
  artPx(buf, 15, on ? 14 : 17, artPB.uiInfo);
  artPx(buf, 16, on ? 14 : 17, artPB.uiInfo);
}

function artSplitBase(buf, dir) {
  artRect(buf, 0, 0, 32, 32, artPB.shadow);
  artRect(buf, 1, 1, 30, 30, artPB.metalMid);
  artHLine(buf, 1, 30, 1, artPB.metalLite);
  artVLine(buf, 1, 1, 30, artPB.metalLite);
  artHLine(buf, 1, 30, 30, artPB.metalDark);
  artVLine(buf, 30, 1, 30, artPB.metalDark);
  artHLine(buf, 2, 29, 9, artPB.metalDark);
  artHLine(buf, 2, 29, 10, artPB.metalLite);
  artHLine(buf, 2, 29, 22, artPB.metalDark);
  artHLine(buf, 2, 29, 23, artPB.metalLite);
  artBolt(buf, 2, 2, artPB.metalLite, artPB.metalDark);
  artBolt(buf, 27, 2, artPB.metalLite, artPB.metalDark);
  artBolt(buf, 2, 27, artPB.metalLite, artPB.metalDark);
  artBolt(buf, 27, 27, artPB.metalLite, artPB.metalDark);
  // dark hub plate
  artDisc(buf, 15.5, 15.5, 8, artPB.metalDark);
  artRing(buf, 15.5, 15.5, 8, 7, artPB.metalLite);
}

// Short belt stub on one edge; `into` = arrow points inward.
function artBeltStubDir(buf, d, into) {
  artRectDir(buf, d, 22, 11, 9, 10, artPB.beltDark);
  artRectDir(buf, d, 22, 12, 9, 8, artPB.beltMid);
  artRectDir(buf, d, 22, 11, 9, 1, artPB.metalLite);
  artRectDir(buf, d, 22, 20, 9, 1, artPB.metalDark);
  const c = into ? artPB.uiInfo : artPB.metalHi;
  for (let i = 0; i < 3; i++) {
    const x = into ? 26 - i : 25 + i;
    artPxDir(buf, d, x, 13 + i, c);
    artPxDir(buf, d, x, 18 - i, c);
  }
}

// --- sink -------------------------------------------------------------------

export function artDrawSink(buf, dir, frame) {
  artRect(buf, 0, 0, 32, 32, artPB.shadow);
  artRect(buf, 1, 1, 30, 30, artPB.metalDark);
  artHLine(buf, 1, 30, 1, artPB.metalLite);
  artVLine(buf, 1, 1, 30, artPB.metalLite);
  artHazardEdge(buf, 0, 2, artPB.brassMid, artPB.shadow);
  artHazardEdge(buf, 2, 2, artPB.brassMid, artPB.shadow);
  artHazardEdge(buf, 1, 2, artPB.brassMid, artPB.shadow);
  artHazardEdge(buf, 3, 2, artPB.brassMid, artPB.shadow);
  // receiving pit
  artDisc(buf, 15.5, 15.5, 11, artPB.shadow);
  artDisc(buf, 15.5, 15.5, 10, artPB.metalMid);
  artDisc(buf, 15.5, 15.5, 9, artPB.coalDark);
  // pulsing rings climbing out of the pit
  const f = frame % 4;
  for (let i = 0; i < 3; i++) {
    const r = 2 + ((i * 3 + f * 0.75) % 9);
    artRing(buf, 15.5, 15.5, r, r - 1, i === 0 ? artPB.uiGood : artPB.grassLite);
  }
  artDisc(buf, 15.5, 15.5, 1.6, artPB.white);
  // chevrons pointing in
  for (let i = 0; i < 3; i++) {
    artPx(buf, 5 + i, 15 - i, artPB.uiGood); artPx(buf, 5 + i, 16 + i, artPB.uiGood);
    artPx(buf, 26 - i, 15 - i, artPB.uiGood); artPx(buf, 26 - i, 16 + i, artPB.uiGood);
  }
  artInputMouth(buf, dir);
}

// --- trash ------------------------------------------------------------------

export function artDrawTrash(buf, dir, frame) {
  artChassis(buf, artPB.metalMid, artPB.metalLite, artPB.metalDark, null);
  artHazardEdge(buf, 3, 2, artPB.uiBad, artPB.shadow);
  artHazardEdge(buf, 1, 2, artPB.uiBad, artPB.shadow);
  // grinder throat
  artRect(buf, 6, 6, 20, 20, artPB.shadow);
  artRect(buf, 7, 7, 18, 18, artPB.coalDark);
  const off = (frame & 1) * 2;
  for (let row = 0; row < 2; row++) {
    const yy = 10 + row * 8;
    for (let x = 7; x < 25; x += 4) {
      const xx = x + (row === 0 ? off : 2 - off);
      artPoly(buf, [[xx, yy], [xx + 3, yy], [xx + 1.5, yy + 4]], row === 0 ? artPB.metalLite : artPB.metalMid);
      artPx(buf, xx, yy, artPB.metalHi);
    }
  }
  artRect(buf, 7, 15, 18, 2, artPB.shadow);
  artStatusLamp(buf, 27, 15, (frame & 1) === 0);
  artInputMouth(buf, dir);
}

// --- pole -------------------------------------------------------------------

export function artDrawPole(buf, dir) {
  // transparent background: a pole does not cover the ground tile
  artDisc(buf, 15.5, 24, 7, artPB.shadow);
  artDisc(buf, 15.5, 24, 6, artPB.stoneDark);
  artDisc(buf, 15.5, 23.5, 5, artPB.stoneMid);
  artDither(buf, 10, 19, 12, 8, artPB.stoneLite, 'sparse');
  // mast
  artRect(buf, 13, 4, 6, 20, artPB.shadow);
  artRect(buf, 14, 5, 4, 19, artPB.metalMid);
  artVLine(buf, 14, 5, 23, artPB.metalLite);
  artVLine(buf, 17, 5, 23, artPB.metalDark);
  for (let y = 8; y < 24; y += 4) artHLine(buf, 14, 17, y, artPB.metalDark);
  // cross arm
  artRect(buf, 5, 6, 22, 3, artPB.shadow);
  artRect(buf, 5, 6, 22, 2, artPB.metalLite);
  artRect(buf, 6, 7, 20, 1, artPB.metalMid);
  // insulators
  artRect(buf, 5, 3, 3, 4, artPB.crystalMid);
  artRect(buf, 5, 3, 3, 1, artPB.crystalLite);
  artRect(buf, 24, 3, 3, 4, artPB.crystalMid);
  artRect(buf, 24, 3, 3, 1, artPB.crystalLite);
  artRect(buf, 14, 1, 4, 4, artPB.brassMid);
  artRect(buf, 14, 1, 4, 1, artPB.brassLite);
  // wire stubs toward the neighbours
  artHLine(buf, 0, 5, 4, artPB.metalDark);
  artHLine(buf, 26, 31, 4, artPB.metalDark);
  artPxDir(buf, dir, 30, 4, artPB.brassLite);
}

// --- generator --------------------------------------------------------------

export function artDrawGenerator(buf, dir, frame) {
  artChassis(buf, artPB.metalMid, artPB.metalLite, artPB.metalDark, null);
  // engine block
  artRect(buf, 3, 10, 26, 16, artPB.shadow);
  artRect(buf, 4, 11, 24, 14, artPB.metalDark);
  artHLine(buf, 4, 27, 11, artPB.metalLite);
  // copper coil pack
  artRect(buf, 5, 13, 9, 10, artPB.copperDark);
  for (let y = 13; y < 23; y += 2) artHLine(buf, 5, 13, y, artPB.copperMid);
  artVLine(buf, 5, 13, 22, artPB.copperLite);
  // cooling fins
  for (let x = 17; x < 28; x += 3) { artVLine(buf, x, 13, 23, artPB.metalLite); artVLine(buf, x + 1, 13, 23, artPB.metalDark); }
  // flywheel (dark rim, bright spokes → the rotation reads)
  const a = (frame % 4) * (Math.PI / 8);
  artDisc(buf, 10, 18, 7, artPB.shadow);
  artDisc(buf, 10, 18, 6, artPB.metalMid);
  artRing(buf, 10, 18, 6, 4.6, artPB.metalDark);
  for (let i = 0; i < 4; i++) {
    const t = a + i * (Math.PI / 2);
    artLine(buf, 10 + Math.cos(t) * 1.5, 18 + Math.sin(t) * 1.5,
      10 + Math.cos(t) * 5.5, 18 + Math.sin(t) * 5.5, artPB.metalHi);
  }
  artDisc(buf, 10, 18, 2, artPB.brassMid);
  artPx(buf, 9, 17, artPB.brassLite);
  // piston rod
  const push = [0, 2, 3, 1][frame % 4];
  artRect(buf, 15, 17, 8 + push, 3, artPB.brassDark);
  artHLine(buf, 15, 22 + push, 17, artPB.brassLite);
  artRect(buf, 22 + push, 15, 3, 7, artPB.metalLite);
  // exhaust with heat
  artRect(buf, 24, 3, 5, 8, artPB.metalDark);
  artVLine(buf, 24, 3, 10, artPB.metalLite);
  artRect(buf, 25, 4, 3, 2, artPB.shadow);
  const hot = [artPB.emberMid, artPB.emberLite, artPB.emberHot, artPB.emberLite][frame % 4];
  artRect(buf, 25, 4, 3, 1, hot);
  artPx(buf, 26, 3, hot);
  // fuel window
  artRect(buf, 4, 27, 10, 3, artPB.shadow);
  artRect(buf, 5, 27, 8, 2, hot);
  artStatusLamp(buf, 27, 27, true);
  artOutputChute(buf, dir, true);
}

// Debug helper: flat noise fill (unused by the atlas, handy in the preview).
export function artDrawNoiseTile(buf, seed) {
  const rng = artRngMake(seed);
  for (let i = 0; i < buf.data.length; i++) buf.data[i] = rng() < 0.5 ? artPB.metalMid : artPB.metalDark;
}
