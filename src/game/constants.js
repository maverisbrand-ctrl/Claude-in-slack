// PIXELWORKS — shared constants, item table, building table, recipe table.
// DOM-free on purpose: this module is imported by sim.js and by the Node tests.
// Every top-level name is prefixed `CST_`/`cst` so the bundler's global
// uniqueness check stays happy.

export const CST_TICK_MS = 50;              // fixed simulation step (20 Hz)
export const CST_TICKS_PER_SEC = 20;
export const CST_MAX_CATCHUP_TICKS = 5;

// --- belts -----------------------------------------------------------------
export const CST_BELT_SLOTS = 4;            // item slots per belt tile
export const CST_BELT_PERIOD = 4;           // ticks per slot step (normal)
export const CST_BELT_FAST_PERIOD = 2;      // ticks per slot step (fast)
export const CST_TUNNEL_MAX = 6;            // max distance between in and out
export const CST_TUNNEL_PERIOD = 4;

// --- machines --------------------------------------------------------------
export const CST_MACHINE_OUT_CAP = 4;       // output buffer slots
export const CST_MINER_BASE_TICKS = 60;     // ticks per ore at density 1
export const CST_FURNACE_FUEL_CAP = 8;
export const CST_FURNACE_FUEL_PER_CRAFT = 1;
export const CST_SPLITTER_CAP = 3;
export const CST_MERGER_SIDE_CAP = 2;

// --- goal measuring --------------------------------------------------------
export const CST_RATE_BUCKET_TICKS = 20;    // one bucket == one second
export const CST_RATE_BUCKETS = 30;         // 30 s rolling window
export const CST_SPEEDS = [1, 2, 4];

// --- directions (0 = east, clockwise) --------------------------------------
export const CST_DIR_DX = [1, 0, -1, 0];
export const CST_DIR_DY = [0, 1, 0, -1];
export const CST_DIR_DE = ['Ost', 'Süd', 'West', 'Nord'];

export function cstOpposite(dir) { return (dir + 2) & 3; }

// --- terrain ---------------------------------------------------------------
export const CST_GROUND = ['grass', 'dirt', 'sand', 'stone', 'water'];
export const CST_GROUND_BLOCKED = [0, 0, 0, 0, 1];

export function cstGroundId(name) {
  const i = CST_GROUND.indexOf(name);
  return i < 0 ? 0 : i;
}

// --- items -----------------------------------------------------------------
// index 0 is "nothing"; keep this list in sync with src/art/sprite-names.js.
export const CST_ITEMS = [
  'none',
  'iron_ore', 'copper_ore', 'coal', 'stone', 'crystal',
  'iron_plate', 'copper_plate', 'glass', 'gear', 'wire',
  'circuit', 'rod', 'frame', 'engine', 'battery',
  'computer', 'robot',
];

export const CST_ITEM_COUNT = CST_ITEMS.length;

export const CST_ITEM_DE = {
  none: '—',
  iron_ore: 'Eisenerz', copper_ore: 'Kupfererz', coal: 'Kohle',
  stone: 'Sand', crystal: 'Kristall',
  iron_plate: 'Eisenplatte', copper_plate: 'Kupferplatte', glass: 'Glas',
  gear: 'Zahnrad', wire: 'Draht', circuit: 'Schaltkreis', rod: 'Stab',
  frame: 'Rahmen', engine: 'Motor', battery: 'Batterie',
  computer: 'Rechner', robot: 'Roboter',
};

// score value per delivered item (endless level / statistics)
export const CST_ITEM_VALUE = [
  0, 1, 1, 1, 1, 3,
  3, 3, 4, 8, 5,
  20, 8, 20, 60, 40,
  90, 250,
];

function cstBuildItemIndex() {
  const map = Object.create(null);
  for (let i = 0; i < CST_ITEMS.length; i++) map[CST_ITEMS[i]] = i;
  return map;
}

export const CST_ITEM_ID = cstBuildItemIndex();

export function cstItem(name) {
  const id = CST_ITEM_ID[name];
  if (id === undefined) throw new Error('unknown item: ' + name);
  return id;
}

export function cstItemName(id) { return CST_ITEMS[id] || 'none'; }
export function cstItemDe(id) { return CST_ITEM_DE[CST_ITEMS[id]] || '?'; }
export function cstItemSprite(id) { return 'item.' + CST_ITEMS[id]; }

// --- ores ------------------------------------------------------------------
export const CST_ORE = ['none', 'iron', 'copper', 'coal', 'stone', 'crystal', 'oil'];
export const CST_ORE_ITEM_NAME = [
  'none', 'iron_ore', 'copper_ore', 'coal', 'stone', 'crystal', 'none',
];

function cstBuildOreItems() {
  const out = new Int16Array(CST_ORE.length);
  for (let i = 0; i < CST_ORE.length; i++) out[i] = CST_ITEM_ID[CST_ORE_ITEM_NAME[i]] || 0;
  return out;
}

export const CST_ORE_ITEM = cstBuildOreItems();

export function cstOreId(name) {
  const i = CST_ORE.indexOf(name);
  return i < 0 ? 0 : i;
}

// --- buildings -------------------------------------------------------------
// kind: 'transport' | 'machine' | 'logistic' | 'endpoint' | 'source'
export const CST_BUILDING_LIST = [
  {
    type: 'belt', sprite: 'belt', de: 'Band', kind: 'transport',
    period: CST_BELT_PERIOD, slots: CST_BELT_SLOTS,
    info: 'Transportiert Items. Ziehen legt eine ganze Linie.',
  },
  {
    type: 'belt_fast', sprite: 'belt.fast', de: 'Schnellband', kind: 'transport',
    period: CST_BELT_FAST_PERIOD, slots: CST_BELT_SLOTS,
    info: 'Doppelter Durchsatz gegenüber dem normalen Band.',
  },
  {
    type: 'tunnel_in', sprite: 'tunnel.in', de: 'Tunnel rein', kind: 'transport',
    period: CST_TUNNEL_PERIOD, slots: CST_BELT_SLOTS,
    info: 'Führt Items unter anderen Bändern hindurch. Braucht einen Tunnelausgang in Blickrichtung (max. 6 Kacheln).',
  },
  {
    type: 'tunnel_out', sprite: 'tunnel.out', de: 'Tunnel raus', kind: 'endpoint',
    info: 'Ausgang eines Tunnels. Gleiche Richtung wie der Eingang.',
  },
  {
    type: 'miner', sprite: 'miner', de: 'Bohrer', kind: 'source',
    info: 'Fördert Erz aus der Kachel darunter. Dichteres Erz = schneller.',
  },
  {
    type: 'furnace', sprite: 'furnace', de: 'Ofen', kind: 'machine',
    info: 'Schmilzt Erz zu Platten, Sand zu Glas. Braucht meist Kohle als Brennstoff.',
  },
  {
    type: 'press', sprite: 'press', de: 'Presse', kind: 'machine',
    info: '2 Eisenplatten → 1 Zahnrad, 2 Stäbe → 1 Rahmen.',
  },
  {
    type: 'cutter', sprite: 'cutter', de: 'Schneider', kind: 'machine',
    info: '1 Kupferplatte → 2 Draht, 1 Eisenplatte → 2 Stäbe.',
  },
  {
    type: 'mixer', sprite: 'mixer', de: 'Mischer', kind: 'machine',
    info: 'Kristall + Kupferplatte → Batterie, 2 Glas + Kohle → Kristall.',
  },
  {
    type: 'assembler', sprite: 'assembler', de: 'Montage', kind: 'machine',
    info: 'Bis zu 3 Zutaten → 1 Produkt (Schaltkreis, Motor, Rechner, Roboter).',
  },
  {
    type: 'splitter', sprite: 'splitter', de: 'Verteiler', kind: 'logistic',
    info: 'Eingang hinten, Ausgänge links/geradeaus/rechts — reihum gleichmäßig.',
  },
  {
    type: 'merger', sprite: 'merger', de: 'Zusammenführung', kind: 'logistic',
    info: 'Drei Eingänge, ein Ausgang vorne — fair reihum.',
  },
  {
    type: 'sink', sprite: 'sink', de: 'Abgabe', kind: 'endpoint',
    info: 'Nimmt Lieferungen entgegen und zählt sie für das Levelziel.',
  },
  {
    type: 'trash', sprite: 'trash', de: 'Vernichter', kind: 'endpoint',
    info: 'Vernichtet überschüssige Items — verhindert Rückstau.',
  },
];

function cstBuildBuildingMap() {
  const map = Object.create(null);
  for (const def of CST_BUILDING_LIST) map[def.type] = def;
  return map;
}

export const CST_BUILDING = cstBuildBuildingMap();

export function cstBuildingDef(type) { return CST_BUILDING[type] || null; }

export function cstIsTransport(type) {
  const d = CST_BUILDING[type];
  return !!d && d.kind === 'transport';
}

// --- recipes ---------------------------------------------------------------
// Rule: within one machine type, the ingredient sets must not be subsets of
// each other; when several recipes are satisfiable the first one in this list
// wins (deterministic).
export const CST_RECIPE_DEFS = [
  // furnace — coal is handled as separate fuel, not as an ingredient.
  { machine: 'furnace', ins: [['iron_ore', 1]], out: ['iron_plate', 1], ticks: 40, fuel: 1 },
  { machine: 'furnace', ins: [['copper_ore', 1]], out: ['copper_plate', 1], ticks: 40, fuel: 1 },
  { machine: 'furnace', ins: [['stone', 1]], out: ['glass', 1], ticks: 50, fuel: 1 },
  // press
  { machine: 'press', ins: [['iron_plate', 2]], out: ['gear', 1], ticks: 50, fuel: 0 },
  { machine: 'press', ins: [['rod', 2]], out: ['frame', 1], ticks: 60, fuel: 0 },
  // cutter
  { machine: 'cutter', ins: [['copper_plate', 1]], out: ['wire', 2], ticks: 30, fuel: 0 },
  { machine: 'cutter', ins: [['iron_plate', 1]], out: ['rod', 2], ticks: 30, fuel: 0 },
  // mixer
  { machine: 'mixer', ins: [['crystal', 1], ['copper_plate', 1]], out: ['battery', 1], ticks: 70, fuel: 0 },
  { machine: 'mixer', ins: [['glass', 2], ['coal', 1]], out: ['crystal', 1], ticks: 90, fuel: 0 },
  // assembler
  { machine: 'assembler', ins: [['iron_plate', 1], ['wire', 3]], out: ['circuit', 1], ticks: 70, fuel: 0 },
  { machine: 'assembler', ins: [['gear', 2], ['rod', 1], ['frame', 1]], out: ['engine', 1], ticks: 100, fuel: 0 },
  { machine: 'assembler', ins: [['circuit', 1], ['glass', 1], ['wire', 1]], out: ['computer', 1], ticks: 110, fuel: 0 },
  { machine: 'assembler', ins: [['engine', 1], ['computer', 1], ['battery', 1]], out: ['robot', 1], ticks: 150, fuel: 0 },
];

function cstBuildRecipes() {
  const out = [];
  for (let i = 0; i < CST_RECIPE_DEFS.length; i++) {
    const d = CST_RECIPE_DEFS[i];
    const items = new Int16Array(d.ins.length);
    const counts = new Int16Array(d.ins.length);
    for (let k = 0; k < d.ins.length; k++) {
      items[k] = cstItem(d.ins[k][0]);
      counts[k] = d.ins[k][1];
    }
    out.push({
      index: i,
      machine: d.machine,
      insItem: items,
      insCount: counts,
      outItem: cstItem(d.out[0]),
      outCount: d.out[1],
      ticks: d.ticks,
      fuel: d.fuel,
      de: cstItemDe(cstItem(d.out[0])),
    });
  }
  return out;
}

export const CST_RECIPES = cstBuildRecipes();

function cstBuildMachineRecipes() {
  const map = Object.create(null);
  for (const r of CST_RECIPES) {
    if (!map[r.machine]) map[r.machine] = [];
    map[r.machine].push(r.index);
  }
  return map;
}

export const CST_MACHINE_RECIPES = cstBuildMachineRecipes();

// per machine type: input buffer capacity per item id (0 = item not accepted)
function cstBuildMachineCaps() {
  const map = Object.create(null);
  for (const machine of Object.keys(CST_MACHINE_RECIPES)) {
    const caps = new Int16Array(CST_ITEM_COUNT);
    for (const ri of CST_MACHINE_RECIPES[machine]) {
      const r = CST_RECIPES[ri];
      for (let k = 0; k < r.insItem.length; k++) {
        const need = r.insCount[k] * 3;
        const it = r.insItem[k];
        if (caps[it] < need) caps[it] = need;
        if (caps[it] < 4) caps[it] = 4;
      }
    }
    map[machine] = caps;
  }
  return map;
}

export const CST_MACHINE_CAPS = cstBuildMachineCaps();

export function cstMachineCaps(type) { return CST_MACHINE_CAPS[type] || null; }

// Which machine can produce a given item (used by tests and the recipe book).
export function cstRecipesFor(itemId) {
  const out = [];
  for (const r of CST_RECIPES) if (r.outItem === itemId) out.push(r);
  return out;
}
