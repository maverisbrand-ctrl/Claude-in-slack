// PIXELWORKS — level definitions. Pure data + a couple of tiny helpers.
// DOM-free: the solvability tests import this module directly.
//
// Level shape
//   id, name, act, hint      — meta + German tutorial line
//   w, h, seed, ground       — map
//   terrain: [{kind,x,y,w,h}]— painted rectangles (water = not buildable)
//   patches: [{ore,x,y,r,d}] — ore blobs, d = density in the core (1..3)
//   fixed:   [{t,x,y,r,accept}] — pre-placed, indestructible buildings
//   tools:   [type,...]      — unlocked buildings, order = toolbar/hotkey order
//   budget:  null | number   — max player-built buildings
//   buildRect: null | {x,y,w,h}
//   goal:    {type:'count'|'rate'|'multi'|'endless', ...}
//   stars:   {ticks, buildings}
//   rules:   {furnaceFuel}

const LV_BASE_TOOLS = ['belt', 'miner'];

const LV_ALL_TOOLS = [
  'belt', 'belt_fast', 'tunnel_in', 'tunnel_out', 'miner', 'furnace',
  'press', 'cutter', 'mixer', 'assembler', 'splitter', 'merger', 'sink', 'trash',
];

function lvDef(def) {
  return {
    id: def.id,
    name: def.name,
    act: def.act || '',
    hint: def.hint || '',
    w: def.w, h: def.h,
    seed: def.seed == null ? 1000 + def.id : def.seed,
    ground: def.ground || 'grass',
    terrain: def.terrain || [],
    patches: def.patches || [],
    fixed: def.fixed || [],
    tools: def.tools || LV_BASE_TOOLS,
    budget: def.budget == null ? null : def.budget,
    buildRect: def.buildRect || null,
    goal: def.goal,
    stars: def.stars || { ticks: 0, buildings: 0 },
    endlessStars: def.endlessStars || null,
    rules: def.rules || {},
  };
}

// Shared geometry used by levels 8, 9 and 15 (one source, splitter, two
// furnaces, merger, sink) so the tutorial shape stays recognisable.
function lvTwinFurnaceMap(id, name, hint, oreKind, tools, goal, stars, extra) {
  return lvDef(Object.assign({
    id, name, act: extra && extra.act ? extra.act : 'II', hint,
    w: 32, h: 22,
    ground: extra && extra.ground ? extra.ground : 'grass',
    patches: [
      { ore: oreKind, x: 3, y: 10, r: 2, d: 3, ground: oreKind === 'stone' ? 'sand' : 'dirt' },
      { ore: 'coal', x: 13, y: 3, r: 2, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 13, y: 18, r: 2, d: 3, ground: 'dirt' },
    ],
    fixed: [{ t: 'sink', x: 27, y: 10, r: 2 }],
    tools, goal, stars,
  }, extra || {}));
}

export const LV_LEVELS = [
  // ---------------------------------------------------------------- Akt I --
  lvDef({
    id: 1, name: 'Erste Schritte', act: 'I',
    hint: 'Der Bohrer fördert schon. Halte die linke Maustaste gedrückt und ziehe ein Band vom Bohrer bis zur Abgabe.',
    w: 24, h: 14,
    patches: [{ ore: 'iron', x: 6, y: 7, r: 2, d: 3, ground: 'dirt' }],
    fixed: [
      { t: 'miner', x: 6, y: 7, r: 0 },
      { t: 'sink', x: 14, y: 7, r: 2 },
    ],
    tools: ['belt'],
    goal: { type: 'count', item: 'iron_ore', amount: 10 },
    stars: { ticks: 700, buildings: 8 },
    rules: { furnaceFuel: false },
  }),
  lvDef({
    id: 2, name: 'Der Bohrer', act: 'I',
    hint: 'Neu: der Bohrer. Setze ihn auf ein Erzfeld (dunkle Kacheln) und verbinde ihn per Band mit der Abgabe.',
    w: 26, h: 16,
    patches: [{ ore: 'iron', x: 6, y: 8, r: 2, d: 3, ground: 'dirt' }],
    fixed: [{ t: 'sink', x: 18, y: 8, r: 2 }],
    tools: ['belt', 'miner'],
    goal: { type: 'count', item: 'iron_ore', amount: 25 },
    stars: { ticks: 1100, buildings: 14 },
    rules: { furnaceFuel: false },
  }),
  lvDef({
    id: 3, name: 'Um die Ecke', act: 'I',
    hint: 'Wasser lässt sich nicht bebauen. Bänder biegen automatisch ab — ziehe einfach um das Hindernis herum.',
    w: 28, h: 18,
    terrain: [{ kind: 'water', x: 12, y: 0, w: 1, h: 10 }],
    patches: [{ ore: 'copper', x: 5, y: 5, r: 2, d: 3, ground: 'dirt' }],
    fixed: [{ t: 'sink', x: 22, y: 13, r: 2 }],
    tools: ['belt', 'miner'],
    goal: { type: 'count', item: 'copper_ore', amount: 30 },
    stars: { ticks: 1600, buildings: 30 },
    rules: { furnaceFuel: false },
  }),
  lvDef({
    id: 4, name: 'Zwei Adern', act: 'I',
    hint: 'Neu: die Zusammenführung. Sie nimmt bis zu drei Bänder auf und gibt fair nach vorne ab.',
    w: 30, h: 20,
    patches: [
      { ore: 'iron', x: 5, y: 4, r: 2, d: 3, ground: 'dirt' },
      { ore: 'iron', x: 5, y: 15, r: 2, d: 3, ground: 'dirt' },
    ],
    fixed: [{ t: 'sink', x: 25, y: 10, r: 2 }],
    tools: ['belt', 'miner', 'merger'],
    goal: { type: 'count', item: 'iron_ore', amount: 50 },
    stars: { ticks: 1500, buildings: 46 },
    rules: { furnaceFuel: false },
  }),

  // --------------------------------------------------------------- Akt II --
  lvDef({
    id: 5, name: 'Feuer', act: 'II',
    hint: 'Neu: der Ofen. Er schmilzt Erz zu Platten — Eingang von hinten oder von der Seite, Ausgabe nach vorne (gelber Punkt).',
    w: 28, h: 18,
    patches: [{ ore: 'iron', x: 4, y: 8, r: 2, d: 3, ground: 'dirt' }],
    fixed: [{ t: 'sink', x: 22, y: 8, r: 2 }],
    tools: ['belt', 'miner', 'furnace'],
    goal: { type: 'count', item: 'iron_plate', amount: 24 },
    stars: { ticks: 1500, buildings: 24 },
    rules: { furnaceFuel: false },
  }),
  lvDef({
    id: 6, name: 'Brennstoff', act: 'II',
    hint: 'Ab jetzt braucht jeder Ofen Kohle. Führe einen zweiten Strom von der Kohleader an die Seite des Ofens.',
    w: 30, h: 18,
    patches: [
      { ore: 'iron', x: 4, y: 10, r: 2, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 13, y: 3, r: 2, d: 3, ground: 'dirt' },
    ],
    fixed: [{ t: 'sink', x: 24, y: 10, r: 2 }],
    tools: ['belt', 'miner', 'furnace'],
    goal: { type: 'count', item: 'iron_plate', amount: 24 },
    stars: { ticks: 1800, buildings: 30 },
  }),
  lvDef({
    id: 7, name: 'Zahnräder', act: 'II',
    hint: 'Neu: die Presse. Sie frisst 2 Eisenplatten pro Zahnrad — sie ist also doppelt so hungrig wie ein Ofen liefert.',
    w: 32, h: 18,
    patches: [
      { ore: 'iron', x: 4, y: 10, r: 2, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 13, y: 3, r: 2, d: 3, ground: 'dirt' },
    ],
    fixed: [{ t: 'sink', x: 28, y: 10, r: 2 }],
    tools: ['belt', 'miner', 'furnace', 'press'],
    goal: { type: 'count', item: 'gear', amount: 12 },
    stars: { ticks: 2000, buildings: 34 },
  }),
  lvTwinFurnaceMap(
    8, 'Teilen',
    'Neu: der Verteiler. Eingang hinten, Ausgänge links, geradeaus und rechts — reihum. Ein Bohrer versorgt so zwei Öfen.',
    'iron',
    ['belt', 'miner', 'furnace', 'splitter', 'merger'],
    { type: 'count', item: 'iron_plate', amount: 40 },
    { ticks: 2400, buildings: 70 },
  ),
  lvTwinFurnaceMap(
    9, 'Durchsatz',
    'Erstes Raten-Ziel: nicht die Menge zählt, sondern der gehaltene Durchsatz. Die Messung braucht 30 Sekunden Anlauf.',
    'iron',
    ['belt', 'belt_fast', 'miner', 'furnace', 'press', 'splitter', 'merger', 'trash'],
    { type: 'rate', item: 'iron_plate', perMin: 45, holdSec: 30 },
    { ticks: 3600, buildings: 70 },
  ),

  // -------------------------------------------------------------- Akt III --
  lvDef({
    id: 10, name: 'Untergrund', act: 'III',
    hint: 'Neu: der Tunnel. Setze Eingang und Ausgang in dieselbe Richtung, höchstens 6 Kacheln auseinander — dazwischen darf alles stehen.',
    w: 30, h: 20,
    patches: [
      { ore: 'iron', x: 3, y: 8, r: 2, d: 2, ground: 'dirt' },
      { ore: 'coal', x: 12, y: 2, r: 2, d: 3, ground: 'dirt' },
    ],
    fixed: (function lvBuildTunnelLevelFixed() {
      const out = [{ t: 'miner', x: 3, y: 8, r: 0 }];
      for (let x = 4; x <= 22; x++) out.push({ t: 'belt', x, y: 8, r: 0 });
      out.push({ t: 'sink', x: 23, y: 8, r: 2, accept: ['iron_ore'] });
      out.push({ t: 'sink', x: 12, y: 16, r: 3, accept: ['coal'] });
      return out;
    })(),
    tools: ['belt', 'miner', 'tunnel_in', 'tunnel_out'],
    goal: { type: 'count', item: 'coal', amount: 30 },
    stars: { ticks: 1400, buildings: 14 },
  }),
  lvDef({
    id: 11, name: 'Draht', act: 'III',
    hint: 'Neu: der Schneider. Aus 1 Kupferplatte werden 2 Draht — der erste Schritt, bei dem mehr herauskommt als hineingeht.',
    w: 32, h: 18,
    patches: [
      { ore: 'copper', x: 4, y: 10, r: 2, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 13, y: 3, r: 2, d: 3, ground: 'dirt' },
    ],
    fixed: [{ t: 'sink', x: 28, y: 10, r: 2 }],
    tools: ['belt', 'miner', 'furnace', 'cutter', 'splitter', 'merger'],
    goal: { type: 'count', item: 'wire', amount: 40 },
    stars: { ticks: 2200, buildings: 34 },
  }),
  lvDef({
    id: 12, name: 'Schaltkreise', act: 'III',
    hint: 'Neu: die Montage. 1 Eisenplatte + 3 Draht ergeben einen Schaltkreis — zwei Ketten müssen an derselben Maschine ankommen.',
    w: 38, h: 24,
    patches: [
      { ore: 'iron', x: 3, y: 6, r: 2, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 14, y: 2, r: 2, d: 3, ground: 'dirt' },
      { ore: 'copper', x: 3, y: 18, r: 2, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 14, y: 22, r: 2, d: 3, ground: 'dirt' },
    ],
    fixed: [{ t: 'sink', x: 34, y: 12, r: 2 }],
    tools: ['belt', 'belt_fast', 'tunnel_in', 'tunnel_out', 'miner', 'furnace', 'cutter', 'assembler', 'splitter', 'merger', 'trash'],
    goal: { type: 'count', item: 'circuit', amount: 20 },
    stars: { ticks: 4000, buildings: 95 },
  }),
  lvDef({
    id: 13, name: 'Enge', act: 'III',
    hint: 'Nur der helle Bereich ist bebaubar und das Budget ist knapp. Plane das Layout, bevor du baust.',
    w: 26, h: 18,
    buildRect: { x: 6, y: 4, w: 14, h: 10 },
    budget: 26,
    patches: [
      { ore: 'iron', x: 7, y: 6, r: 1, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 7, y: 11, r: 1, d: 3, ground: 'dirt' },
    ],
    fixed: [{ t: 'sink', x: 19, y: 8, r: 2 }],
    tools: ['belt', 'miner', 'furnace', 'press'],
    goal: { type: 'count', item: 'gear', amount: 12 },
    stars: { ticks: 2400, buildings: 24 },
  }),
  lvDef({
    id: 14, name: 'Sortieren', act: 'III',
    hint: 'Jede Abgabe nimmt nur eine Sorte an — falsche Ware verstopft sie. Drei Ströme, drei Ziele, und sie kreuzen sich.',
    w: 34, h: 22,
    patches: [
      { ore: 'iron', x: 4, y: 4, r: 2, d: 3, ground: 'dirt' },
      { ore: 'copper', x: 4, y: 11, r: 2, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 4, y: 18, r: 2, d: 3, ground: 'dirt' },
    ],
    fixed: [
      { t: 'sink', x: 30, y: 2, r: 2, accept: ['coal'] },
      { t: 'sink', x: 30, y: 11, r: 2, accept: ['copper_ore'] },
      { t: 'sink', x: 30, y: 18, r: 2, accept: ['iron_ore'] },
    ],
    tools: ['belt', 'belt_fast', 'tunnel_in', 'tunnel_out', 'miner', 'splitter', 'merger', 'trash'],
    goal: {
      type: 'multi',
      items: [
        { item: 'iron_ore', amount: 25 },
        { item: 'copper_ore', amount: 25 },
        { item: 'coal', amount: 25 },
      ],
    },
    stars: { ticks: 2600, buildings: 110 },
  }),

  // --------------------------------------------------------------- Akt IV --
  lvTwinFurnaceMap(
    15, 'Glas',
    'Sand ist die dritte Rohstoffart. Im Ofen wird daraus Glas — langsamer als Metall, plane zwei Öfen ein.',
    'stone',
    ['belt', 'belt_fast', 'tunnel_in', 'tunnel_out', 'miner', 'furnace', 'splitter', 'merger', 'trash'],
    { type: 'count', item: 'glass', amount: 40 },
    { ticks: 3200, buildings: 70 },
    { act: 'IV', ground: 'sand' },
  ),
  lvDef({
    id: 16, name: 'Motoren', act: 'IV',
    hint: 'Ein Motor braucht 2 Zahnräder, 1 Stab und 1 Rahmen — und alles davon kommt aus Eisenplatten. Rechne den Bedarf durch.',
    w: 42, h: 26,
    patches: [
      { ore: 'iron', x: 4, y: 6, r: 3, d: 3, ground: 'dirt' },
      { ore: 'iron', x: 4, y: 19, r: 3, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 14, y: 2, r: 2, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 14, y: 23, r: 2, d: 3, ground: 'dirt' },
    ],
    fixed: [{ t: 'sink', x: 38, y: 13, r: 2 }],
    tools: ['belt', 'belt_fast', 'tunnel_in', 'tunnel_out', 'miner', 'furnace', 'press', 'cutter', 'assembler', 'splitter', 'merger', 'trash'],
    goal: { type: 'count', item: 'engine', amount: 10 },
    stars: { ticks: 6000, buildings: 170 },
  }),
  lvDef({
    id: 17, name: 'Batterien', act: 'IV',
    hint: 'Kristall ist selten und die Adern sind dünn. Der Mischer kann aus 2 Glas + 1 Kohle künstlichen Kristall bauen — das ist oft der schnellere Weg.',
    w: 40, h: 26,
    patches: [
      { ore: 'crystal', x: 5, y: 4, r: 1, d: 1, ground: 'stone' },
      { ore: 'crystal', x: 9, y: 7, r: 1, d: 1, ground: 'stone' },
      { ore: 'stone', x: 5, y: 12, r: 3, d: 3, ground: 'sand' },
      { ore: 'copper', x: 5, y: 21, r: 3, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 24, y: 3, r: 3, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 14, y: 23, r: 2, d: 3, ground: 'dirt' },
    ],
    fixed: [{ t: 'sink', x: 36, y: 13, r: 2 }],
    tools: ['belt', 'belt_fast', 'tunnel_in', 'tunnel_out', 'miner', 'furnace', 'mixer', 'splitter', 'merger', 'trash'],
    goal: { type: 'count', item: 'battery', amount: 20 },
    stars: { ticks: 6500, buildings: 170 },
  }),
  lvDef({
    id: 18, name: 'Rechner', act: 'IV',
    hint: 'Rechner brauchen Schaltkreis, Glas und Draht gleichzeitig. Halte alle drei Zwischenprodukte parallel am Laufen.',
    w: 44, h: 28,
    patches: [
      { ore: 'iron', x: 4, y: 5, r: 3, d: 3, ground: 'dirt' },
      { ore: 'copper', x: 4, y: 14, r: 3, d: 3, ground: 'dirt' },
      { ore: 'stone', x: 4, y: 23, r: 3, d: 3, ground: 'sand' },
      { ore: 'coal', x: 16, y: 2, r: 3, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 16, y: 25, r: 3, d: 3, ground: 'dirt' },
    ],
    fixed: [{ t: 'sink', x: 40, y: 14, r: 2 }],
    tools: ['belt', 'belt_fast', 'tunnel_in', 'tunnel_out', 'miner', 'furnace', 'press', 'cutter', 'assembler', 'splitter', 'merger', 'trash'],
    goal: { type: 'rate', item: 'computer', perMin: 8, holdSec: 45 },
    stars: { ticks: 9000, buildings: 220 },
  }),

  // ---------------------------------------------------------------- Akt V --
  lvDef({
    id: 19, name: 'Roboter', act: 'V',
    hint: 'Der komplette Baum: Motor + Rechner + Batterie. Große Karte, alle Rohstoffe, hartes Raten-Ziel. Viel Erfolg.',
    w: 52, h: 34,
    patches: [
      { ore: 'iron', x: 5, y: 6, r: 4, d: 3, ground: 'dirt' },
      { ore: 'iron', x: 5, y: 27, r: 4, d: 3, ground: 'dirt' },
      { ore: 'copper', x: 5, y: 17, r: 4, d: 3, ground: 'dirt' },
      { ore: 'stone', x: 17, y: 30, r: 3, d: 3, ground: 'sand' },
      { ore: 'crystal', x: 17, y: 3, r: 2, d: 2, ground: 'stone' },
      { ore: 'coal', x: 28, y: 2, r: 4, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 28, y: 31, r: 4, d: 3, ground: 'dirt' },
    ],
    fixed: [{ t: 'sink', x: 48, y: 17, r: 2 }],
    tools: LV_ALL_TOOLS.filter((t) => t !== 'sink'),
    goal: { type: 'rate', item: 'robot', perMin: 3, holdSec: 45 },
    stars: { ticks: 14000, buildings: 400 },
  }),
  lvDef({
    id: 20, name: 'Endlosfabrik', act: 'V',
    hint: 'Kein Ziel, kein Ende: liefere so viel Wert wie möglich. Punkte pro Minute sind dein Rekord.',
    w: 52, h: 34,
    patches: [
      { ore: 'iron', x: 6, y: 6, r: 4, d: 3, ground: 'dirt' },
      { ore: 'iron', x: 6, y: 27, r: 4, d: 3, ground: 'dirt' },
      { ore: 'copper', x: 6, y: 17, r: 4, d: 3, ground: 'dirt' },
      { ore: 'stone', x: 20, y: 30, r: 4, d: 3, ground: 'sand' },
      { ore: 'crystal', x: 20, y: 3, r: 3, d: 2, ground: 'stone' },
      { ore: 'coal', x: 32, y: 2, r: 4, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 32, y: 31, r: 4, d: 3, ground: 'dirt' },
      { ore: 'iron', x: 40, y: 17, r: 3, d: 3, ground: 'dirt' },
    ],
    fixed: [
      { t: 'sink', x: 48, y: 12, r: 2 },
      { t: 'sink', x: 48, y: 22, r: 2 },
    ],
    tools: LV_ALL_TOOLS.filter((t) => t !== 'sink'),
    goal: { type: 'endless' },
    stars: { ticks: 0, buildings: 0 },
    endlessStars: [1500, 6000, 20000],
  }),

  // -------------------------------------------------------------- Sandbox --
  lvDef({
    id: 21, name: 'Sandkasten', act: 'S',
    hint: 'Alles frei, alle Rohstoffe, kein Ziel. Zum Ausprobieren und Tüfteln.',
    w: 64, h: 44,
    patches: [
      { ore: 'iron', x: 8, y: 8, r: 4, d: 3, ground: 'dirt' },
      { ore: 'iron', x: 8, y: 34, r: 4, d: 3, ground: 'dirt' },
      { ore: 'iron', x: 54, y: 22, r: 4, d: 3, ground: 'dirt' },
      { ore: 'copper', x: 8, y: 21, r: 4, d: 3, ground: 'dirt' },
      { ore: 'copper', x: 54, y: 8, r: 4, d: 3, ground: 'dirt' },
      { ore: 'stone', x: 26, y: 38, r: 4, d: 3, ground: 'sand' },
      { ore: 'crystal', x: 26, y: 4, r: 4, d: 3, ground: 'stone' },
      { ore: 'coal', x: 40, y: 6, r: 5, d: 3, ground: 'dirt' },
      { ore: 'coal', x: 40, y: 36, r: 5, d: 3, ground: 'dirt' },
    ],
    fixed: [
      { t: 'sink', x: 58, y: 15, r: 2 },
      { t: 'sink', x: 58, y: 29, r: 2 },
    ],
    tools: LV_ALL_TOOLS,
    goal: { type: 'endless' },
    stars: { ticks: 0, buildings: 0 },
    endlessStars: [1000, 5000, 15000],
  }),
];

export function lvAllLevels() { return LV_LEVELS; }

export function lvLevelCount() { return LV_LEVELS.length; }

export function lvGetLevel(id) {
  for (const l of LV_LEVELS) if (l.id === id) return l;
  return null;
}

export function lvIsSandbox(level) { return !!level && level.id === 21; }

export function lvGoalText(level) {
  const g = level.goal;
  if (!g) return '';
  if (g.type === 'count') return 'Liefere ' + g.amount + '× ' + lvItemLabel(g.item);
  if (g.type === 'rate') {
    return 'Halte ' + g.perMin + ' ' + lvItemLabel(g.item) + '/min für ' + g.holdSec + ' s';
  }
  if (g.type === 'multi') {
    return 'Liefere ' + g.items.map((i) => i.amount + '× ' + lvItemLabel(i.item)).join(', ');
  }
  return 'Punkte sammeln — kein Ende';
}

const LV_ITEM_LABELS = {
  iron_ore: 'Eisenerz', copper_ore: 'Kupfererz', coal: 'Kohle', stone: 'Sand',
  crystal: 'Kristall', iron_plate: 'Eisenplatte', copper_plate: 'Kupferplatte',
  glass: 'Glas', gear: 'Zahnrad', wire: 'Draht', circuit: 'Schaltkreis',
  rod: 'Stab', frame: 'Rahmen', engine: 'Motor', battery: 'Batterie',
  computer: 'Rechner', robot: 'Roboter',
};

export function lvItemLabel(name) { return LV_ITEM_LABELS[name] || name; }
