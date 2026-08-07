// Save/load round trips, determinism, undo, budget and build-area rules.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  simTick, simPlace, simRemoveAt, simCanPlace, simStateHash, simBuildingAt,
  simCaptureTile, simRestoreTile, simPlacedCount, simGoalProgress, simStars,
  simCreateWorld, simEnsureTopology, simRatePerMin,
} from '../src/game/sim.js';
import { savSerializeWorld, savDeserializeWorld, SAV_VERSION } from '../src/game/serialize.js';
import { lvGetLevel } from '../src/levels/levels.js';
import { cstItem } from '../src/game/constants.js';
import { hbBlankWorld, hbPlace, hbRoute, hbRunTicks } from './helper-build.mjs';
import { HS_SOLUTIONS } from './helper-solutions.mjs';

test('save -> load reproduces the exact state, and keeps simulating identically', () => {
  const a = HS_SOLUTIONS[8].build();
  hbRunTicks(a, 700);
  const data = savSerializeWorld(a);
  assert.equal(data.v, SAV_VERSION);

  const b = savDeserializeWorld(JSON.parse(JSON.stringify(data)), lvGetLevel(8));
  assert.equal(simStateHash(b), simStateHash(a), 'the reloaded world is bit-identical');
  assert.equal(b.tick, a.tick);
  assert.equal(b.totalDelivered, a.totalDelivered);
  assert.equal(simPlacedCount(b), simPlacedCount(a));

  hbRunTicks(a, 300);
  hbRunTicks(b, 300);
  assert.equal(simStateHash(b), simStateHash(a), 'both continue in lockstep');
});

test('same seed + same actions gives the same state hash', () => {
  const build = () => {
    const w = hbBlankWorld(30, 20, {
      patches: [
        { ore: 'iron', x: 4, y: 10, r: 2, d: 3 },
        { ore: 'coal', x: 12, y: 4, r: 2, d: 3 },
      ],
      fixed: [{ t: 'sink', x: 24, y: 10, r: 2 }],
    });
    hbPlace(w, 'miner', 4, 10, 0);
    hbRoute(w, [[5, 10], [12, 10]]);
    hbPlace(w, 'furnace', 12, 10, 0);
    hbRoute(w, [[13, 10], [24, 10]]);
    hbPlace(w, 'miner', 12, 4, 1);
    hbRoute(w, [[12, 5], [12, 10]]);
    return w;
  };
  const a = build();
  const b = build();
  hbRunTicks(a, 2000);
  hbRunTicks(b, 2000);
  assert.equal(simStateHash(a), simStateHash(b));
  assert.equal(a.totalDelivered, b.totalDelivered);
  assert.equal(a.totalDelivered > 0, true);
});

test('the state hash actually notices a difference', () => {
  const a = HS_SOLUTIONS[5].build();
  const b = HS_SOLUTIONS[5].build();
  hbRunTicks(a, 200);
  hbRunTicks(b, 201);
  assert.notEqual(simStateHash(a), simStateHash(b));
});

test('undo restores the previous tile contents', () => {
  const w = hbBlankWorld(20, 12);
  hbPlace(w, 'belt', 5, 5, 0);
  const snap = simCaptureTile(w, 5, 5);
  assert.equal(snap.type, 'belt');
  simPlace(w, 'furnace', 5, 5, 1, {});
  assert.equal(simBuildingAt(w, 5, 5).type, 'furnace');
  simRestoreTile(w, snap);
  const back = simBuildingAt(w, 5, 5);
  assert.equal(back.type, 'belt');
  assert.equal(back.rot, 0);

  const empty = simCaptureTile(w, 9, 9);
  simPlace(w, 'belt', 9, 9, 2, {});
  simRestoreTile(w, empty);
  assert.equal(simBuildingAt(w, 9, 9), null);
});

test('fixed buildings survive demolition and undo', () => {
  const w = hbBlankWorld(20, 12, { fixed: [{ t: 'sink', x: 10, y: 5, r: 2 }] });
  assert.equal(simRemoveAt(w, 10, 5), false);
  assert.equal(simCanPlace(w, 'belt', 10, 5, {}).ok, false);
  assert.equal(simBuildingAt(w, 10, 5).type, 'sink');
});

test('budget and build area are enforced', () => {
  const w = hbBlankWorld(20, 12, { budget: 3, buildRect: { x: 4, y: 4, w: 6, h: 4 } });
  assert.equal(simCanPlace(w, 'belt', 2, 2, {}).ok, false, 'outside the build rect');
  assert.equal(simCanPlace(w, 'belt', 5, 5, {}).ok, true);
  hbPlace(w, 'belt', 5, 5, 0);
  hbPlace(w, 'belt', 6, 5, 0);
  hbPlace(w, 'belt', 7, 5, 0);
  assert.equal(simPlacedCount(w), 3);
  assert.equal(simCanPlace(w, 'belt', 8, 5, {}).ok, false, 'budget exhausted');
  simRemoveAt(w, 7, 5);
  assert.equal(simCanPlace(w, 'belt', 8, 5, {}).ok, true, 'budget freed again');
});

test('locked buildings cannot be placed', () => {
  const w = hbBlankWorld(20, 12, { tools: ['belt'] });
  assert.equal(simCanPlace(w, 'belt', 5, 5, {}).ok, true);
  const r = simCanPlace(w, 'furnace', 5, 6, {});
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'In diesem Level gesperrt');
});

test('a miner needs ore beneath it', () => {
  const w = hbBlankWorld(20, 12, { patches: [{ ore: 'iron', x: 5, y: 5, r: 1, d: 2 }] });
  assert.equal(simCanPlace(w, 'miner', 5, 5, {}).ok, true);
  assert.equal(simCanPlace(w, 'miner', 15, 5, {}).ok, false);
});

test('water is not buildable', () => {
  const w = hbBlankWorld(20, 12, { terrain: [{ kind: 'water', x: 8, y: 0, w: 1, h: 12 }] });
  assert.equal(simCanPlace(w, 'belt', 8, 5, {}).ok, false);
  assert.equal(simCanPlace(w, 'belt', 7, 5, {}).ok, true);
});

test('a rate goal only counts once the measuring window is full', () => {
  const w = HS_SOLUTIONS[9].build();
  hbRunTicks(w, 200);
  const early = simGoalProgress(w);
  assert.equal(early.warmup, true, 'warm-up is reported honestly');
  assert.equal(w.holdTicks, 0);
  hbRunTicks(w, 800);
  assert.equal(simGoalProgress(w).warmup, false);
  assert.equal(simRatePerMin(w) >= 45, true, 'measured ' + simRatePerMin(w) + '/min');
});

test('three stars need the goal, the time limit and the building limit', () => {
  const w = HS_SOLUTIONS[7].build();
  hbRunTicks(w, 4000);
  assert.equal(w.won, true);
  assert.equal(simStars(w), 3);
  const level = lvGetLevel(7);
  assert.equal(w.winTick <= level.stars.ticks, true);
  assert.equal(simPlacedCount(w) <= level.stars.buildings, true);
});

test('endless levels score by item value instead of winning', () => {
  const w = simCreateWorld(lvGetLevel(21));
  simEnsureTopology(w);
  assert.equal(w.level.goal.type, 'endless');
  hbRunTicks(w, 50);
  assert.equal(w.won, false);
  assert.equal(simGoalProgress(w).kind, 'endless');
});

test('a saved multi-goal level reloads its per-item counters', () => {
  const a = HS_SOLUTIONS[14].build();
  hbRunTicks(a, 900);
  const b = savDeserializeWorld(JSON.parse(JSON.stringify(savSerializeWorld(a))), lvGetLevel(14));
  const IRON = cstItem('iron_ore');
  assert.equal(b.sinkCounts[IRON], a.sinkCounts[IRON]);
  assert.equal(simGoalProgress(b).text, simGoalProgress(a).text);
});
