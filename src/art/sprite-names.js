// Single source of truth for every sprite the game may ask for.
// Owned by the art agent; the core agent imports SPRITE_NAMES to validate.
// See docs/ART_CONTRACT.md.

export const ART_GROUND_KINDS = ['grass', 'dirt', 'sand', 'stone', 'water'];
export const ART_GROUND_VARIANTS = ['a', 'b', 'c'];
export const ART_ORE_KINDS = ['iron', 'copper', 'coal', 'stone', 'crystal', 'oil'];
export const ART_ORE_DENSITIES = ['1', '2', '3'];

// name -> animation frame count
export const ART_BUILDINGS = {
  'belt': 8,
  'belt.curve.cw': 8,
  'belt.curve.ccw': 8,
  'belt.fast': 8,
  'belt.fast.curve.cw': 8,
  'belt.fast.curve.ccw': 8,
  'tunnel.in': 1,
  'tunnel.out': 1,
  'miner': 6,
  'furnace': 4,
  'assembler': 6,
  'cutter': 4,
  'press': 4,
  'mixer': 4,
  'splitter': 2,
  'merger': 2,
  'sink': 4,
  'trash': 2,
  'pole': 1,
  'generator': 4,
};

export const ART_ITEMS = [
  'iron_ore', 'copper_ore', 'coal', 'stone', 'crystal',
  'iron_plate', 'copper_plate', 'glass', 'gear', 'wire',
  'circuit', 'rod', 'frame', 'engine', 'battery',
  'computer', 'robot',
];

export const ART_UI = ['select', 'invalid', 'valid', 'arrow', 'lock', 'star'];

function artBuildSpriteNameList() {
  const out = [];
  for (const kind of ART_GROUND_KINDS) {
    out.push('ground.' + kind);
    for (const v of ART_GROUND_VARIANTS) out.push('ground.' + kind + '.' + v);
  }
  for (const kind of ART_ORE_KINDS) {
    out.push('ore.' + kind);
    for (const d of ART_ORE_DENSITIES) out.push('ore.' + kind + '.' + d);
  }
  for (const name of Object.keys(ART_BUILDINGS)) {
    out.push(name);
    out.push(name + '.idle');
  }
  for (const it of ART_ITEMS) out.push('item.' + it);
  for (const u of ART_UI) out.push('ui.' + u);
  return out;
}

export const SPRITE_NAMES = artBuildSpriteNameList();
