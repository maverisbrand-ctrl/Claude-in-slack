// PIXELWORKS — items, 16x16, transparent background, 1px shadow outline.
//
// Gameplay rule that drives every shape here: a player must be able to tell two
// items apart while they slide over a belt at 1x zoom. So each item gets BOTH a
// unique silhouette class (lump / slab / ring / coil / hollow / tall / figure)
// AND a unique hue. Never two round brass things.

import {
  ART_RGBA, artPx, artRect, artFrameRect, artHLine, artVLine, artLine,
  artDisc, artRing, artPoly, artDither, artDitherOver, artOutline,
} from './pixel-buffer.js';

const artPI = ART_RGBA;

export function artDrawItem(buf, kind) {
  const fn = ART_ITEM_DRAWERS[kind];
  if (fn) fn(buf);
  else { artRect(buf, 4, 4, 8, 8, artPI.uiBad); }
  artOutline(buf, artPI.shadow);
}

// --- raw lumps --------------------------------------------------------------

function artItemLump(buf, dark, mid, lite, shape) {
  artPoly(buf, shape, mid);
  // bottom-right in shadow, top-left lit
  artDitherOver(buf, 7, 7, 9, 9, dark, 'checker');
  artPx(buf, shape[0][0] + 1, shape[0][1] + 1, lite);
  artPoly(buf, [[5, 5], [8, 4], [7, 7], [5, 7]], lite);
  artPx(buf, 6, 6, lite);
}

function artItemIronOre(buf) {
  artItemLump(buf, artPI.ironDark, artPI.ironMid, artPI.ironLite,
    [[4, 5], [7, 3], [11, 4], [13, 8], [11, 12], [6, 12], [3, 9]]);
  // metallic glints — "ore with metal in it", not a plain rock
  artPx(buf, 10, 6, artPI.white);
  artPx(buf, 6, 9, artPI.ironLite);
  artPx(buf, 11, 10, artPI.ironLite);
  artPx(buf, 8, 11, artPI.metalHi);
}

function artItemCopperOre(buf) {
  artItemLump(buf, artPI.copperDark, artPI.copperMid, artPI.copperLite,
    [[3, 8], [6, 3], [10, 3], [13, 7], [12, 12], [7, 13], [4, 11]]);
  artPx(buf, 9, 5, artPI.copperLite);
  artPx(buf, 10, 9, artPI.copperDark);
}

function artItemCoal(buf) {
  // two angular chunks, rimmed with light grey so it stays visible on a dark belt
  artPoly(buf, [[4, 6], [8, 3], [12, 6], [11, 11], [6, 12]], artPI.coalMid);
  artPoly(buf, [[5, 6], [8, 4], [10, 6], [8, 8]], artPI.metalMid);
  artPx(buf, 7, 5, artPI.metalLite);
  artPx(buf, 8, 5, artPI.metalLite);
  artPoly(buf, [[9, 9], [12, 8], [13, 11], [10, 12]], artPI.coalDark);
  artHLine(buf, 4, 6, 7, artPI.metalMid);
  artPx(buf, 11, 9, artPI.metalMid);
}

function artItemStone(buf) {
  // two stacked flat cobbles — a low, wide, man-handled silhouette that reads
  // differently from the single round iron-ore lump even at 1x
  artPoly(buf, [[2, 8], [5, 6], [12, 6], [14, 9], [11, 12], [4, 12]], artPI.stoneMid);
  artPoly(buf, [[2, 8], [5, 6], [12, 6], [14, 9], [2, 9]], artPI.stoneLite);
  artDitherOver(buf, 3, 10, 11, 3, artPI.stoneDark, 'checker');
  artPoly(buf, [[5, 3], [10, 3], [11, 6], [4, 6]], artPI.stoneMid);
  artHLine(buf, 5, 10, 3, artPI.stoneLite);
  artHLine(buf, 4, 11, 5, artPI.stoneDark);
  artPx(buf, 7, 4, artPI.stoneLite);
}

function artItemCrystal(buf) {
  artPoly(buf, [[8, 1], [12, 7], [8, 14], [4, 7]], artPI.crystalMid);
  artPoly(buf, [[8, 1], [8, 14], [4, 7]], artPI.crystalLite);
  artPoly(buf, [[8, 3], [11, 7], [8, 12]], artPI.waterLite);
  artPx(buf, 7, 4, artPI.white);
  artPx(buf, 6, 6, artPI.white);
  artPx(buf, 9, 10, artPI.crystalLite);
}

// --- slabs ------------------------------------------------------------------

function artItemSlab(buf, dark, mid, lite) {
  // ingot: trapezoid top face plus a visible front face — a flat, man-made
  // silhouette that cannot be confused with the round raw lumps
  artPoly(buf, [[4, 3], [12, 3], [14, 7], [2, 7]], lite);
  artRect(buf, 2, 7, 13, 4, mid);
  artHLine(buf, 2, 14, 10, dark);
  artHLine(buf, 2, 14, 7, mid);
  artVLine(buf, 2, 7, 10, lite);
  artVLine(buf, 14, 7, 10, dark);
  // stamped groove on the top face
  artHLine(buf, 5, 11, 5, mid);
  artPx(buf, 4, 4, lite);
  artPx(buf, 12, 4, dark);
  artPx(buf, 13, 9, dark);
}

function artItemIronPlate(buf) { artItemSlab(buf, artPI.ironDark, artPI.ironMid, artPI.ironLite); }
function artItemCopperPlate(buf) { artItemSlab(buf, artPI.copperDark, artPI.copperMid, artPI.copperLite); }

function artItemGlass(buf) {
  // square pane, dithered so it reads as translucent
  artRect(buf, 3, 3, 10, 10, artPI.crystalLite);
  artDither(buf, 3, 3, 10, 10, artPI.crystalMid, 'checker');
  artFrameRect(buf, 3, 3, 10, 10, artPI.crystalMid);
  artLine(buf, 5, 11, 11, 5, artPI.white);
  artLine(buf, 5, 9, 8, 6, artPI.white);
  artPx(buf, 4, 4, artPI.white);
  artHLine(buf, 4, 11, 12, artPI.waterLite);
}

// --- machined parts ---------------------------------------------------------

function artItemGear(buf) {
  artDisc(buf, 8, 8, 6.4, artPI.brassDark);
  artDisc(buf, 8, 8, 5.4, artPI.brassMid);
  for (let i = 0; i < 6; i++) {
    const a = i * (Math.PI * 2 / 6) - Math.PI / 2;
    const tx = 8 + Math.cos(a) * 6.4, ty = 8 + Math.sin(a) * 6.4;
    artRect(buf, tx - 1, ty - 1, 3, 3, artPI.brassMid);
    artPx(buf, tx - 1, ty - 1, artPI.brassLite);
  }
  artRing(buf, 8, 8, 5.4, 4.4, artPI.brassLite);
  artDisc(buf, 8, 8, 2.4, artPI.brassDark);
  artDisc(buf, 8, 8, 1.6, artPI.shadow);
  artPx(buf, 5, 5, artPI.brassLite);
  artPx(buf, 10, 11, artPI.brassDark);
}

function artItemWire(buf) {
  // copper coil: three stacked loops
  for (let i = 0; i < 3; i++) {
    const y = 4 + i * 3.2;
    artRing(buf, 8, y, 4.6, 3.2, artPI.copperMid);
    artHLine(buf, 4, 12, y - 1, artPI.copperLite);
    artHLine(buf, 5, 11, y + 1, artPI.copperDark);
  }
  artPx(buf, 3, 4, artPI.copperLite);
  artHLine(buf, 11, 14, 3, artPI.copperLite);
  artHLine(buf, 2, 5, 13, artPI.copperDark);
}

function artItemCircuit(buf) {
  artRect(buf, 2, 4, 12, 9, artPI.grassMid);
  artFrameRect(buf, 2, 4, 12, 9, artPI.grassDark);
  artHLine(buf, 2, 13, 4, artPI.grassLite);
  // traces
  artHLine(buf, 4, 11, 6, artPI.brassLite);
  artVLine(buf, 4, 6, 11, artPI.brassLite);
  artHLine(buf, 6, 12, 10, artPI.brassMid);
  artVLine(buf, 11, 6, 9, artPI.brassMid);
  // chip + pins
  artRect(buf, 6, 7, 5, 3, artPI.coalDark);
  artPx(buf, 6, 7, artPI.metalLite);
  for (let x = 6; x < 11; x += 2) { artPx(buf, x, 6, artPI.metalHi); artPx(buf, x, 10, artPI.metalHi); }
  artPx(buf, 12, 5, artPI.uiGood);
}

function artItemRod(buf) {
  // diagonal bar with rounded caps
  artLine(buf, 3, 12, 12, 3, artPI.ironMid);
  artLine(buf, 4, 12, 13, 3, artPI.ironMid);
  artLine(buf, 3, 11, 12, 2, artPI.ironLite);
  artLine(buf, 5, 13, 13, 5, artPI.ironDark);
  artDisc(buf, 3.5, 11.5, 1.8, artPI.ironMid);
  artDisc(buf, 12.5, 3.5, 1.8, artPI.ironMid);
  artPx(buf, 3, 11, artPI.ironLite);
  artPx(buf, 12, 3, artPI.ironLite);
}

function artItemFrame(buf) {
  // hollow girder box — unique open silhouette
  artRect(buf, 2, 2, 12, 12, artPI.ironMid);
  artRect(buf, 5, 5, 6, 6, 0);
  artHLine(buf, 2, 13, 2, artPI.ironLite);
  artVLine(buf, 2, 2, 13, artPI.ironLite);
  artHLine(buf, 2, 13, 13, artPI.ironDark);
  artVLine(buf, 13, 2, 13, artPI.ironDark);
  artFrameRect(buf, 4, 4, 8, 8, artPI.ironDark);
  artPx(buf, 3, 3, artPI.metalHi);
  artPx(buf, 12, 12, artPI.metalDark);
  // corner rivets
  artPx(buf, 3, 12, artPI.ironLite); artPx(buf, 12, 3, artPI.ironLite);
}

function artItemEngine(buf) {
  artRect(buf, 3, 5, 11, 8, artPI.metalMid);
  artHLine(buf, 3, 13, 5, artPI.metalHi);
  artVLine(buf, 3, 5, 12, artPI.metalLite);
  artHLine(buf, 3, 13, 12, artPI.metalDark);
  for (let x = 5; x < 13; x += 2) artVLine(buf, x, 6, 11, artPI.metalDark);
  // piston head on top, brass flywheel on the left
  artRect(buf, 6, 2, 5, 3, artPI.metalLite);
  artRect(buf, 7, 1, 3, 2, artPI.metalDark);
  artDisc(buf, 4, 9, 3.2, artPI.brassMid);
  artDisc(buf, 4, 9, 1.4, artPI.brassDark);
  artPx(buf, 3, 8, artPI.brassLite);
  artRect(buf, 11, 8, 3, 4, artPI.copperMid);
  artPx(buf, 11, 8, artPI.copperLite);
}

function artItemBattery(buf) {
  artRect(buf, 4, 3, 8, 11, artPI.crystalMid);
  artVLine(buf, 4, 3, 13, artPI.crystalLite);
  artVLine(buf, 11, 3, 13, artPI.waterLite);
  artHLine(buf, 4, 11, 3, artPI.crystalLite);
  artHLine(buf, 4, 11, 13, artPI.waterDark);
  artRect(buf, 4, 7, 8, 3, artPI.waterDark);
  artHLine(buf, 4, 11, 7, artPI.waterLite);
  // brass cap + terminal
  artRect(buf, 5, 1, 6, 2, artPI.brassMid);
  artHLine(buf, 5, 10, 1, artPI.brassLite);
  artRect(buf, 7, 0, 2, 2, artPI.brassLite);
  // charge bolt
  artLine(buf, 8, 4, 6, 8, artPI.white);
  artLine(buf, 6, 8, 9, 8, artPI.white);
  artLine(buf, 9, 8, 7, 12, artPI.white);
}

function artItemComputer(buf) {
  artRect(buf, 2, 2, 12, 10, artPI.metalMid);
  artHLine(buf, 2, 13, 2, artPI.metalHi);
  artVLine(buf, 2, 2, 11, artPI.metalLite);
  artHLine(buf, 2, 13, 11, artPI.metalDark);
  artVLine(buf, 13, 2, 11, artPI.metalDark);
  artRect(buf, 4, 4, 8, 6, artPI.waterDark);
  artRect(buf, 4, 4, 8, 3, artPI.crystalMid);
  artHLine(buf, 4, 11, 5, artPI.crystalLite);
  artHLine(buf, 5, 9, 8, artPI.crystalMid);
  artPx(buf, 4, 4, artPI.white);
  // stand + board edge
  artRect(buf, 6, 12, 4, 2, artPI.metalDark);
  artRect(buf, 3, 13, 10, 1, artPI.grassMid);
  artPx(buf, 12, 3, artPI.uiGood);
}

function artItemRobot(buf) {
  // head
  artRect(buf, 5, 1, 6, 5, artPI.metalLite);
  artHLine(buf, 5, 10, 1, artPI.metalHi);
  artRect(buf, 6, 3, 4, 2, artPI.waterDark);
  artPx(buf, 7, 3, artPI.crystalLite);
  artPx(buf, 9, 3, artPI.crystalLite);
  artPx(buf, 8, 0, artPI.brassLite);
  // body
  artRect(buf, 4, 6, 8, 6, artPI.ironMid);
  artHLine(buf, 4, 11, 6, artPI.ironLite);
  artHLine(buf, 4, 11, 11, artPI.ironDark);
  artRect(buf, 6, 7, 4, 3, artPI.grassMid);
  artPx(buf, 7, 8, artPI.uiGood);
  // arms + legs
  artRect(buf, 1, 6, 3, 5, artPI.metalMid);
  artRect(buf, 12, 6, 3, 5, artPI.metalMid);
  artPx(buf, 1, 6, artPI.metalLite); artPx(buf, 12, 6, artPI.metalLite);
  artRect(buf, 5, 12, 2, 3, artPI.metalDark);
  artRect(buf, 9, 12, 2, 3, artPI.metalDark);
  artPx(buf, 5, 12, artPI.metalMid); artPx(buf, 9, 12, artPI.metalMid);
}

const ART_ITEM_DRAWERS = {
  iron_ore: artItemIronOre,
  copper_ore: artItemCopperOre,
  coal: artItemCoal,
  stone: artItemStone,
  crystal: artItemCrystal,
  iron_plate: artItemIronPlate,
  copper_plate: artItemCopperPlate,
  glass: artItemGlass,
  gear: artItemGear,
  wire: artItemWire,
  circuit: artItemCircuit,
  rod: artItemRod,
  frame: artItemFrame,
  engine: artItemEngine,
  battery: artItemBattery,
  computer: artItemComputer,
  robot: artItemRobot,
};
