// Performance budget: the simulation must stay far below the 50 ms tick budget
// even with ~5000 items in flight, so the render thread keeps its 60 FPS.

import test from 'node:test';
import assert from 'node:assert/strict';

import { simTick, simBuildingAt, simAcceptItem, simCountItems } from '../src/game/sim.js';
import { cstItem } from '../src/game/constants.js';
import { hbBlankWorld, hbRoute, hbPlace } from './helper-build.mjs';

const IRON = cstItem('iron_ore');

test('~5000 items on belts stay well under the 50 ms tick budget', () => {
  const lines = 24;
  const len = 90;
  const w = hbBlankWorld(len + 8, lines * 2 + 4);
  const heads = [];
  for (let i = 0; i < lines; i++) {
    const y = 2 + i * 2;
    hbRoute(w, [[2, y], [2 + len, y]]);
    heads.push(simBuildingAt(w, 2, y));
  }
  // saturate every line (no exit, so they fill and stall — worst case)
  for (let t = 0; t < 2200; t++) {
    for (const h of heads) simAcceptItem(w, h, IRON, 0);
    simTick(w);
  }
  const items = simCountItems(w);
  assert.equal(items >= 5000, true, 'Testaufbau hat nur ' + items + ' Items');

  const rounds = 400;
  const t0 = process.hrtime.bigint();
  for (let t = 0; t < rounds; t++) simTick(w);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / rounds;
  assert.equal(ms < 10, true, 'Tick dauert ' + ms.toFixed(3) + ' ms (Budget 50 ms)');
  // eslint-disable-next-line no-console
  console.log('    ' + items + ' Items, ' + ms.toFixed(3) + ' ms pro Tick (Stau)');
});

test('a busy factory with many machines is still cheap per tick', () => {
  const w = hbBlankWorld(120, 90, {
    rules: { furnaceFuel: false },
    patches: (() => {
      const out = [];
      for (let i = 0; i < 20; i++) out.push({ ore: 'iron', x: 3, y: 3 + i * 4, r: 1, d: 3 });
      return out;
    })(),
  });
  for (let i = 0; i < 20; i++) {
    const y = 3 + i * 4;
    hbPlace(w, 'miner', 3, y, 0);
    hbRoute(w, [[4, y], [40, y]]);
    hbPlace(w, 'furnace', 40, y, 0);
    hbRoute(w, [[41, y], [100, y]]);
    hbPlace(w, 'sink', 100, y, 0);
  }
  for (let t = 0; t < 1500; t++) simTick(w);
  const items = simCountItems(w);
  const rounds = 400;
  const t0 = process.hrtime.bigint();
  for (let t = 0; t < rounds; t++) simTick(w);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / rounds;
  assert.equal(ms < 10, true, 'Tick dauert ' + ms.toFixed(3) + ' ms');
  assert.equal(w.totalDelivered > 0, true);
  // eslint-disable-next-line no-console
  console.log('    ' + items + ' Items, ' + w.stats.machines + ' Maschinen, ' +
    ms.toFixed(3) + ' ms pro Tick (fließend)');
});
