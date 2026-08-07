// Machines, recipes, splitter/merger fairness and sink accounting.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  simTick, simBuildingAt, simAcceptItem, simEnsureTopology, simMachineStatus,
} from '../src/game/sim.js';
import { cstItem, CST_TICKS_PER_SEC } from '../src/game/constants.js';
import { hbBlankWorld, hbPlace, hbRoute } from './helper-build.mjs';

const IRON_ORE = cstItem('iron_ore');
const COPPER_ORE = cstItem('copper_ore');
const COAL = cstItem('coal');
const SAND = cstItem('stone');
const CRYSTAL = cstItem('crystal');
const IRON_PLATE = cstItem('iron_plate');
const COPPER_PLATE = cstItem('copper_plate');
const GLASS = cstItem('glass');
const GEAR = cstItem('gear');
const WIRE = cstItem('wire');
const ROD = cstItem('rod');
const FRAME = cstItem('frame');
const CIRCUIT = cstItem('circuit');
const BATTERY = cstItem('battery');

// Put `machine` at 5,5 pointing east into a sink, then shove `inputs` at it
// from the west every tick for `ticks` ticks.
function runMachine(type, inputs, ticks, opts) {
  const w = hbBlankWorld(14, 12, opts || {});
  hbPlace(w, type, 5, 5, 0);
  hbPlace(w, 'sink', 6, 5, 0);
  const m = simBuildingAt(w, 5, 5);
  simEnsureTopology(w);
  // warm-up so we measure the steady state, then the measured window
  for (let i = 0; i < 60; i++) {
    for (const it of inputs) simAcceptItem(w, m, it, 0);
    simTick(w);
  }
  w.sinkCounts.fill(0);
  for (let i = 0; i < ticks; i++) {
    for (const it of inputs) simAcceptItem(w, m, it, 0);
    simTick(w);
  }
  for (let i = 0; i < 4; i++) simTick(w);   // let the last item reach the sink
  return w;
}

// Rates are exact up to the one craft that may straddle the measuring window.
function assertRate(actual, expected, msg, tol) {
  assert.equal(Math.abs(actual - expected) <= (tol || 1), true,
    msg + ' (erwartet ~' + expected + ', gemessen ' + actual + ')');
}

test('furnace smelts ore into plates and glass', () => {
  const a = runMachine('furnace', [IRON_ORE, COAL], 1200);
  assertRate(a.sinkCounts[IRON_PLATE], 30, '40 Ticks pro Platte == 30/min');
  const b = runMachine('furnace', [COPPER_ORE, COAL], 1200);
  assertRate(b.sinkCounts[COPPER_PLATE], 30, 'Kupferplatte 30/min');
  const c = runMachine('furnace', [SAND, COAL], 1200);
  assertRate(c.sinkCounts[GLASS], 24, '50 Ticks pro Glas == 24/min');
});

test('furnace without fuel starves, unless the level rules say otherwise', () => {
  const a = runMachine('furnace', [IRON_ORE], 600);
  assert.equal(a.sinkCounts[IRON_PLATE], 0, 'no coal, no plates');
  const m = simBuildingAt(a, 5, 5);
  assert.equal(simMachineStatus(m), 'starved');

  const b = runMachine('furnace', [IRON_ORE], 600, { rules: { furnaceFuel: false } });
  assert.equal(b.sinkCounts[IRON_PLATE] > 0, true, 'tutorial levels smelt without coal');
});

test('press, cutter, mixer and assembler recipes', () => {
  const p = runMachine('press', [IRON_PLATE, IRON_PLATE], 1200);
  assertRate(p.sinkCounts[GEAR], 24, '2 Platten -> 1 Zahnrad je 50 Ticks');
  const p2 = runMachine('press', [ROD, ROD], 1200);
  assertRate(p2.sinkCounts[FRAME], 20, '2 Staebe -> 1 Rahmen je 60 Ticks');

  const c = runMachine('cutter', [COPPER_PLATE], 1200);
  assertRate(c.sinkCounts[WIRE], 80, '1 Platte -> 2 Draht je 30 Ticks', 2);
  const c2 = runMachine('cutter', [IRON_PLATE], 1200);
  assertRate(c2.sinkCounts[ROD], 80, 'Staebe 80 je 1200 Ticks', 2);

  const m = runMachine('mixer', [CRYSTAL, COPPER_PLATE], 1200);
  assertRate(m.sinkCounts[BATTERY], 17, '70 Ticks pro Batterie');
  const m2 = runMachine('mixer', [GLASS, GLASS, COAL], 1800);
  assert.equal(m2.sinkCounts[CRYSTAL] > 0, true, '2 glass + coal -> synthetic crystal');

  const a = runMachine('assembler', [IRON_PLATE, WIRE, WIRE, WIRE], 1400);
  assertRate(a.sinkCounts[CIRCUIT], 20, '70 Ticks pro Schaltkreis');
});

test('a craft cycle is exactly as long as the recipe says', () => {
  const w = hbBlankWorld(14, 12);
  hbPlace(w, 'furnace', 5, 5, 0);
  hbPlace(w, 'sink', 6, 5, 0);
  const m = simBuildingAt(w, 5, 5);
  simEnsureTopology(w);
  const stamps = [];
  let seen = 0;
  for (let i = 0; i < 400; i++) {
    simAcceptItem(w, m, IRON_ORE, 0);
    simAcceptItem(w, m, COAL, 0);
    simTick(w);
    if (w.producedCounts[IRON_PLATE] > seen) {
      seen = w.producedCounts[IRON_PLATE];
      stamps.push(w.tick);
    }
  }
  assert.equal(stamps.length > 5, true);
  for (let i = 2; i < stamps.length; i++) {
    assert.equal(stamps[i] - stamps[i - 1], 40, 'kein verlorener Tick zwischen zwei Schmelzvorgaengen');
  }
});

test('a machine reports "blocked" when its output has nowhere to go', () => {
  const w = hbBlankWorld(14, 12);
  hbPlace(w, 'furnace', 5, 5, 0);   // no sink, no belt in front
  const m = simBuildingAt(w, 5, 5);
  simEnsureTopology(w);
  for (let i = 0; i < 600; i++) {
    simAcceptItem(w, m, IRON_ORE, 0);
    simAcceptItem(w, m, COAL, 0);
    simTick(w);
  }
  assert.equal(simMachineStatus(m), 'blocked');
  assert.equal(m.outCount, 4, 'the output buffer is full');
});

test('miner rate scales with ore density', () => {
  const rates = [];
  for (const d of [1, 2, 3]) {
    const w = hbBlankWorld(12, 10, { patches: [{ ore: 'iron', x: 4, y: 4, r: 0, d }] });
    hbPlace(w, 'miner', 4, 4, 0);
    hbPlace(w, 'sink', 5, 4, 0);
    for (let i = 0; i < 60 * CST_TICKS_PER_SEC + 4; i++) simTick(w);
    rates.push(w.sinkCounts[IRON_ORE]);
  }
  assert.deepEqual(rates, [20, 40, 60], 'dünn/mittel/dicht = 20/40/60 pro Minute');
});

test('splitter is fair round-robin over the outputs that can take items', () => {
  const w = hbBlankWorld(14, 14);
  hbPlace(w, 'splitter', 5, 5, 0);
  hbPlace(w, 'sink', 5, 4, 0);   // left / north
  hbPlace(w, 'sink', 5, 6, 0);   // right / south
  const sp = simBuildingAt(w, 5, 5);
  const north = simBuildingAt(w, 5, 4);
  const south = simBuildingAt(w, 5, 6);
  simEnsureTopology(w);
  for (let i = 0; i < 400; i++) {
    simAcceptItem(w, sp, IRON_ORE, 0);
    simTick(w);
  }
  assert.equal(north.delivered + south.delivered > 100, true);
  assert.equal(Math.abs(north.delivered - south.delivered) <= 1, true,
    'two outputs split 50/50, got ' + north.delivered + '/' + south.delivered);

  // with three outputs it becomes thirds
  const w3 = hbBlankWorld(14, 14);
  hbPlace(w3, 'splitter', 5, 5, 0);
  hbPlace(w3, 'sink', 5, 4, 0);
  hbPlace(w3, 'sink', 6, 5, 0);
  hbPlace(w3, 'sink', 5, 6, 0);
  const sp3 = simBuildingAt(w3, 5, 5);
  simEnsureTopology(w3);
  for (let i = 0; i < 300; i++) { simAcceptItem(w3, sp3, IRON_ORE, 0); simTick(w3); }
  const counts = [
    simBuildingAt(w3, 5, 4).delivered,
    simBuildingAt(w3, 6, 5).delivered,
    simBuildingAt(w3, 5, 6).delivered,
  ];
  assert.equal(Math.max(...counts) - Math.min(...counts) <= 1, true,
    'three outputs split evenly, got ' + counts.join('/'));
});

test('merger takes from its three inputs fairly', () => {
  const w = hbBlankWorld(14, 14);
  hbPlace(w, 'merger', 5, 5, 0);
  hbPlace(w, 'sink', 6, 5, 0);
  const mg = simBuildingAt(w, 5, 5);
  simEnsureTopology(w);
  // one distinct item per input side so we can tell them apart
  for (let i = 0; i < 900; i++) {
    simAcceptItem(w, mg, IRON_ORE, 0);    // from behind
    simAcceptItem(w, mg, COPPER_ORE, 1);  // from one side
    simAcceptItem(w, mg, COAL, 3);        // from the other side
    simTick(w);
  }
  const counts = [w.sinkCounts[IRON_ORE], w.sinkCounts[COPPER_ORE], w.sinkCounts[COAL]];
  assert.equal(counts[0] + counts[1] + counts[2] > 400, true);
  assert.equal(Math.max(...counts) - Math.min(...counts) <= 1, true,
    'merger is fair, got ' + counts.join('/'));
});

test('merger with only two supplied sides alternates between them', () => {
  const w = hbBlankWorld(14, 14);
  hbPlace(w, 'merger', 5, 5, 0);
  hbPlace(w, 'sink', 6, 5, 0);
  const mg = simBuildingAt(w, 5, 5);
  simEnsureTopology(w);
  for (let i = 0; i < 600; i++) {
    simAcceptItem(w, mg, IRON_ORE, 0);
    simAcceptItem(w, mg, COAL, 1);
    simTick(w);
  }
  assert.equal(Math.abs(w.sinkCounts[IRON_ORE] - w.sinkCounts[COAL]) <= 1, true);
});

test('a typed sink refuses the wrong item and jams the line', () => {
  const w = hbBlankWorld(16, 10, {
    fixed: [{ t: 'sink', x: 10, y: 4, r: 2, accept: ['coal'] }],
  });
  hbRoute(w, [[2, 4], [10, 4]]);
  const head = simBuildingAt(w, 2, 4);
  for (let i = 0; i < 400; i++) { simAcceptItem(w, head, IRON_ORE, 0); simTick(w); }
  assert.equal(w.sinkCounts[IRON_ORE], 0, 'iron is rejected');
  assert.equal(simAcceptItem(w, head, IRON_ORE, 0), false, 'the line is jammed');
  // coal still gets through once the jam is cleared
  const w2 = hbBlankWorld(16, 10, {
    fixed: [{ t: 'sink', x: 10, y: 4, r: 2, accept: ['coal'] }],
  });
  hbRoute(w2, [[2, 4], [10, 4]]);
  const head2 = simBuildingAt(w2, 2, 4);
  for (let i = 0; i < 400; i++) { simAcceptItem(w2, head2, COAL, 0); simTick(w2); }
  assert.equal(w2.sinkCounts[COAL] > 50, true);
});

test('trash silently destroys everything', () => {
  const w = hbBlankWorld(16, 10);
  hbRoute(w, [[2, 4], [8, 4]]);
  hbPlace(w, 'trash', 8, 4, 0);
  const head = simBuildingAt(w, 2, 4);
  for (let i = 0; i < 400; i++) { simAcceptItem(w, head, IRON_ORE, 0); simTick(w); }
  assert.equal(w.totalDelivered, 0, 'trash is not a delivery');
  assert.equal(simAcceptItem(w, head, IRON_ORE, 0), true, 'the line never jams');
});

test('machines do not accept items pushed in through their own output side', () => {
  const w = hbBlankWorld(12, 12);
  hbPlace(w, 'furnace', 5, 5, 0); // outputs east
  const f = simBuildingAt(w, 5, 5);
  assert.equal(simAcceptItem(w, f, IRON_ORE, 2), false, 'not from the output tile');
  assert.equal(simAcceptItem(w, f, IRON_ORE, 1), true);
});
