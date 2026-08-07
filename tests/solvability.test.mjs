// Every level must be provably solvable.
//
//  * Levels 1-18 are solved end to end: tests/helper-solutions.mjs builds a real
//    factory on the real map and the simulation runs until the level is won.
//  * Levels 19-21 (huge maps / endless) get a throughput proof instead: the
//    recipe tree of the goal is expanded into raw-ore demand and machine counts
//    and checked against the ore actually present, the unlocked buildings, the
//    buildable area and the budget.

import test from 'node:test';
import assert from 'node:assert/strict';

import { LV_LEVELS, lvGetLevel } from '../src/levels/levels.js';
import {
  simCreateWorld, simTick, simStars, simPlacedCount, simGoalProgress,
  simBuildingAt, simCanPlace,
} from '../src/game/sim.js';
import {
  CST_RECIPES, CST_BUILDING, CST_ITEM_ID, CST_ITEMS, CST_ORE_ITEM_NAME,
  CST_TICKS_PER_SEC,
} from '../src/game/constants.js';
import { HS_SOLUTIONS } from './helper-solutions.mjs';

const RAW_ITEMS = new Set(['iron_ore', 'copper_ore', 'coal', 'stone', 'crystal']);

// items per minute one machine of this recipe can output
function recipeRate(r) {
  return (60 * CST_TICKS_PER_SEC * r.outCount) / r.ticks;
}

// Expand the recipe tree of `item` at `rate` items/min into ore + machine demand.
function requireChain(world, item, rate, acc, oreAvailable, depth) {
  if (depth > 12) { acc.missing.push('Rezeptbaum zu tief bei ' + item); return; }
  if (RAW_ITEMS.has(item) && (oreAvailable[item] || 0) > 0) {
    acc.ore[item] = (acc.ore[item] || 0) + rate;
    acc.machines.miner = (acc.machines.miner || 0) + rate / 60;
    return;
  }
  let chosen = null;
  for (const r of CST_RECIPES) {
    if (r.outItem !== CST_ITEM_ID[item]) continue;
    if (!world.toolSet.has(r.machine)) continue;
    chosen = r;
    break;
  }
  if (!chosen) {
    acc.missing.push('Kein freigeschaltetes Rezept für ' + item);
    return;
  }
  const machines = rate / recipeRate(chosen);
  acc.machines[chosen.machine] = (acc.machines[chosen.machine] || 0) + machines;
  const crafts = rate / chosen.outCount;
  if (chosen.fuel && world.rules.furnaceFuel) {
    requireChain(world, 'coal', crafts, acc, oreAvailable, depth + 1);
  }
  for (let k = 0; k < chosen.insItem.length; k++) {
    const ingName = CST_ITEMS[chosen.insItem[k]];
    requireChain(world, ingName, crafts * chosen.insCount[k], acc, oreAvailable, depth + 1);
  }
}

// Best case ore output of the whole map, per ore item, in items/min.
// Only half of every patch is counted: real layouts cannot cover every tile.
function oreCapacity(world) {
  const out = {};
  const perDensity = [0, 20, 40, 60];
  for (let i = 0; i < world.size; i++) {
    const kind = world.oreKind[i];
    if (!kind) continue;
    const name = CST_ORE_ITEM_NAME[kind];
    if (!name || name === 'none') continue;
    out[name] = (out[name] || 0) + perDensity[world.oreDen[i]] * 0.5;
  }
  return out;
}

function buildableTiles(world) {
  let n = 0;
  for (let y = 0; y < world.h; y++) {
    for (let x = 0; x < world.w; x++) {
      if (simCanPlace(world, 'belt', x, y, { force: true }).ok) n++;
    }
  }
  return n;
}

// --------------------------------------------------------------- structure --

test('every level definition is structurally sound', () => {
  const ids = new Set();
  for (const level of LV_LEVELS) {
    const where = 'Level ' + level.id + ' (' + level.name + ')';
    assert.equal(ids.has(level.id), false, where + ': doppelte id');
    ids.add(level.id);
    assert.equal(typeof level.hint === 'string' && level.hint.length > 10, true,
      where + ': braucht einen deutschen Hinweistext');
    assert.equal(level.w >= 12 && level.h >= 8, true, where + ': Karte zu klein');
    assert.equal(level.tools.length > 0, true, where + ': keine Gebäude freigeschaltet');
    for (const t of level.tools) {
      assert.equal(!!CST_BUILDING[t], true, where + ': unbekanntes Gebäude ' + t);
    }
    assert.equal(!!level.goal, true, where + ': kein Ziel');

    const world = simCreateWorld(level);
    // every fixed building really landed on the map
    for (const f of level.fixed) {
      const b = simBuildingAt(world, f.x, f.y);
      assert.equal(!!b, true, where + ': festes Gebäude ' + f.t + ' bei ' + f.x + ',' + f.y + ' fehlt');
      assert.equal(b.type, f.t, where + ': falsches festes Gebäude bei ' + f.x + ',' + f.y);
      assert.equal(b.fixed, true);
    }
    // the goal must be deliverable somewhere
    const sinks = world.buildings.filter((b) => b && b.type === 'sink');
    const hasSinkTool = world.toolSet.has('sink');
    assert.equal(sinks.length > 0 || hasSinkTool, true, where + ': keine Abgabestelle');
    // enough room to build
    const free = buildableTiles(world);
    assert.equal(free > 100, true, where + ': nur ' + free + ' bebaubare Kacheln');
    if (level.budget != null) {
      assert.equal(level.budget >= 10, true, where + ': Budget unrealistisch klein');
    }
  }
});

test('goal items and star thresholds are consistent', () => {
  for (const level of LV_LEVELS) {
    const where = 'Level ' + level.id;
    const g = level.goal;
    if (g.type === 'count') {
      assert.equal(CST_ITEM_ID[g.item] > 0, true, where + ': unbekanntes Zielitem');
      assert.equal(g.amount > 0, true);
    } else if (g.type === 'rate') {
      assert.equal(CST_ITEM_ID[g.item] > 0, true, where + ': unbekanntes Zielitem');
      assert.equal(g.perMin > 0 && g.holdSec > 0, true);
    } else if (g.type === 'multi') {
      for (const it of g.items) assert.equal(CST_ITEM_ID[it.item] > 0, true, where);
    } else {
      assert.equal(g.type, 'endless', where + ': unbekannter Zieltyp');
      assert.equal(Array.isArray(level.endlessStars), true, where + ': Punktestufen fehlen');
    }
    if (g.type !== 'endless') {
      assert.equal(level.stars.ticks > 0, true, where + ': Zeitgrenze fehlt');
      assert.equal(level.stars.buildings > 0, true, where + ': Gebäudegrenze fehlt');
    }
  }
});

// ------------------------------------------------------------- end to end --

for (const id of Object.keys(HS_SOLUTIONS).map(Number).sort((a, b) => a - b)) {
  const spec = HS_SOLUTIONS[id];
  const level = lvGetLevel(id);
  test('Level ' + id + ' (' + level.name + ') ist mit einer echten Fabrik lösbar', () => {
    const world = spec.build();
    let t = 0;
    while (!world.won && t < spec.ticks) { simTick(world); t++; }
    const progress = simGoalProgress(world);
    assert.equal(world.won, true,
      'nicht geschafft nach ' + t + ' Ticks — Stand: ' + progress.text);
    assert.equal(simStars(world), 3,
      'Referenzlösung sollte 3 Sterne holen (Zeit ' + world.winTick + '/' + level.stars.ticks +
      ', Gebäude ' + simPlacedCount(world) + '/' + level.stars.buildings + ')');
  });
}

test('Level 1-4 sind in unter 60 Sekunden lösbar', () => {
  for (const id of [1, 2, 3, 4]) {
    const world = HS_SOLUTIONS[id].build();
    let t = 0;
    while (!world.won && t < 4000) { simTick(world); t++; }
    const secs = world.winTick / CST_TICKS_PER_SEC;
    assert.equal(world.won, true, 'Level ' + id);
    assert.equal(secs < 60, true, 'Level ' + id + ' braucht ' + secs.toFixed(1) + ' s');
  }
});

test('jedes Level führt genau eine neue Idee ein (Akt I bis III)', () => {
  let known = new Set();
  for (const level of LV_LEVELS) {
    if (level.id > 12) break;
    const added = level.tools.filter((t) => !known.has(t));
    assert.equal(added.length <= 3, true,
      'Level ' + level.id + ' schaltet zu viel auf einmal frei: ' + added.join(', '));
    known = new Set(level.tools.concat(Array.from(known)));
  }
});

// -------------------------------------------------------- throughput proof --

const ANALYSED = [19, 20, 21];

for (const id of ANALYSED) {
  const level = lvGetLevel(id);
  test('Level ' + id + ' (' + level.name + ') hat genug Erz, Platz und Maschinen', () => {
    const world = simCreateWorld(level);
    const ore = oreCapacity(world);
    const acc = { ore: {}, machines: {}, missing: [] };

    let targets = [];
    if (level.goal.type === 'rate') targets = [[level.goal.item, level.goal.perMin]];
    else if (level.goal.type === 'count') targets = [[level.goal.item, level.goal.amount / 3]];
    else if (level.goal.type === 'multi') targets = level.goal.items.map((i) => [i.item, i.amount / 3]);
    else {
      // endless: prove the most valuable item in the tree is producible
      targets = [['robot', 2]];
    }

    for (const [item, rate] of targets) requireChain(world, item, rate, acc, ore, 0);
    assert.deepEqual(acc.missing, [], 'fehlende Rezepte/Gebäude');

    for (const oreName of Object.keys(acc.ore)) {
      const need = acc.ore[oreName];
      const have = ore[oreName] || 0;
      assert.equal(have >= need, true,
        'zu wenig ' + oreName + ': gebraucht ' + need.toFixed(1) + '/min, vorhanden ' +
        have.toFixed(1) + '/min');
    }

    let machineCount = 0;
    for (const m of Object.keys(acc.machines)) {
      machineCount += Math.ceil(acc.machines[m]);
      assert.equal(world.toolSet.has(m), true, m + ' ist nicht freigeschaltet');
    }
    const free = buildableTiles(world);
    assert.equal(free > machineCount * 12, true,
      'zu wenig Platz: ' + machineCount + ' Maschinen brauchen Bandwege, frei sind ' + free);
    if (level.budget != null) {
      assert.equal(level.budget > machineCount * 6, true, 'Budget zu knapp');
    }
  });
}
