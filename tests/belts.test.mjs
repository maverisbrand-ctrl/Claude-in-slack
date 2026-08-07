// Belt throughput, back-pressure, curves and tunnels.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  simTick, simPlace, simBuildingAt, simAcceptItem, simCountItems, simRemoveAt,
  simEnsureTopology,
} from '../src/game/sim.js';
import { cstItem, CST_BELT_SLOTS } from '../src/game/constants.js';
import { hbBlankWorld, hbRoute, hbPlace } from './helper-build.mjs';

const IRON = cstItem('iron_ore');
const COPPER = cstItem('copper_ore');
const COAL = cstItem('coal');

// Feed one item per tick into the first belt (fails harmlessly when full).
function feed(world, x, y, item, ticks) {
  for (let i = 0; i < ticks; i++) {
    const b = simBuildingAt(world, x, y);
    simAcceptItem(world, b, item, b.rot);
    simTick(world);
  }
}

test('a belt tile holds exactly CST_BELT_SLOTS items', () => {
  const w = hbBlankWorld(20, 10);
  hbPlace(w, 'belt', 2, 2, 0);
  const b = simBuildingAt(w, 2, 2);
  let accepted = 0;
  for (let i = 0; i < 40; i++) {
    if (simAcceptItem(w, b, IRON, 0)) accepted++;
    simTick(w);
  }
  assert.equal(b.nslots, CST_BELT_SLOTS);
  assert.equal(accepted, CST_BELT_SLOTS, 'a lone belt fills up and then refuses');
  assert.equal(simCountItems(w), CST_BELT_SLOTS);
});

test('normal belt sustains 300 items/min, fast belt 600', () => {
  const w = hbBlankWorld(24, 8);
  hbRoute(w, [[2, 3], [12, 3]]);
  hbPlace(w, 'sink', 12, 3, 0);
  feed(w, 2, 3, IRON, 400);              // fill the pipeline
  const before = w.totalDelivered;
  feed(w, 2, 3, IRON, 600);              // 600 ticks == 30 s
  const delivered = w.totalDelivered - before;
  assert.equal(delivered, 150, '600 ticks / period 4 == 150 items (300/min)');

  const f = hbBlankWorld(24, 8);
  hbRoute(f, [[2, 3], [12, 3]], 'belt_fast');
  hbPlace(f, 'sink', 12, 3, 0);
  feed(f, 2, 3, IRON, 400);
  const b2 = f.totalDelivered;
  feed(f, 2, 3, IRON, 600);
  assert.equal(f.totalDelivered - b2, 300, 'fast belt is exactly twice as fast');
});

test('back-pressure: a belt line with no exit fills up and stops accepting', () => {
  const w = hbBlankWorld(20, 8);
  hbRoute(w, [[2, 3], [8, 3]]);          // belts 2..7, nothing at 8
  feed(w, 2, 3, IRON, 500);
  const belts = 6;
  assert.equal(simCountItems(w), belts * CST_BELT_SLOTS, 'every slot is occupied');
  const head = simBuildingAt(w, 2, 3);
  assert.equal(simAcceptItem(w, head, IRON, 0), false, 'the line refuses more items');

  // opening the exit drains it again
  hbPlace(w, 'sink', 8, 3, 0);
  for (let i = 0; i < 400; i++) simTick(w);
  assert.equal(simCountItems(w), 0);
  assert.equal(w.totalDelivered, belts * CST_BELT_SLOTS);
});

test('back-pressure stalls the machine behind it', () => {
  const w = hbBlankWorld(20, 10, { patches: [{ ore: 'iron', x: 3, y: 5, r: 1, d: 3 }] });
  hbPlace(w, 'miner', 3, 5, 0);
  hbRoute(w, [[4, 5], [7, 5]]);          // dead end at 7
  for (let i = 0; i < 600; i++) simTick(w);
  const miner = simBuildingAt(w, 3, 5);
  assert.equal(miner.blocked, true, 'the miner reports "output full"');
  const belts = 3;
  assert.equal(simCountItems(w) >= belts * CST_BELT_SLOTS, true);
});

test('curves are derived from the neighbourhood', () => {
  const w = hbBlankWorld(20, 12);
  hbRoute(w, [[3, 3], [7, 3], [7, 7]]);
  simEnsureTopology(w);
  const corner = simBuildingAt(w, 7, 3);
  assert.equal(corner.rot, 1, 'the corner tile points south');
  assert.equal(corner.curve, 1, 'east -> south is a clockwise curve');
  assert.equal(corner.inDir, 0);
  const straight = simBuildingAt(w, 5, 3);
  assert.equal(straight.curve, 0);
  assert.equal(straight.inDir, straight.rot);
});

test('items travel through a tunnel and pass under a crossing belt', () => {
  const w = hbBlankWorld(20, 10);
  // the belt that must be crossed
  hbRoute(w, [[5, 1], [5, 8]]);
  // the tunnel line
  hbRoute(w, [[2, 4], [4, 4]]);
  hbPlace(w, 'tunnel_in', 4, 4, 0);
  hbPlace(w, 'tunnel_out', 6, 4, 0);
  hbRoute(w, [[7, 4], [9, 4]]);
  hbPlace(w, 'sink', 9, 4, 0);
  simEnsureTopology(w);
  const tin = simBuildingAt(w, 4, 4);
  assert.equal(tin.linkId, simBuildingAt(w, 6, 4).id, 'tunnel is linked');
  assert.equal(tin.pathLen, 3);
  feed(w, 2, 4, COPPER, 600);
  assert.equal(w.sinkCounts[COPPER] > 50, true, 'items arrive on the far side');
  // the crossing belt is untouched by the tunnel
  const crossing = simBuildingAt(w, 5, 4);
  assert.equal(crossing.type, 'belt');
});

test('an unpaired tunnel entrance swallows nothing', () => {
  const w = hbBlankWorld(20, 10);
  hbRoute(w, [[2, 4], [4, 4]]);
  hbPlace(w, 'tunnel_in', 4, 4, 0);
  feed(w, 2, 4, IRON, 400);
  simEnsureTopology(w);
  const tin = simBuildingAt(w, 4, 4);
  assert.equal(tin.linkId, -1);
  assert.equal(tin.nslots, CST_BELT_SLOTS);
  assert.equal(simCountItems(w) > 0, true);
  assert.equal(w.totalDelivered, 0);
});

test('a belt never accepts items coming from the tile it outputs into', () => {
  const w = hbBlankWorld(10, 10);
  hbPlace(w, 'belt', 4, 4, 0);           // points east
  const b = simBuildingAt(w, 4, 4);
  assert.equal(simAcceptItem(w, b, COAL, 2), false, 'no item can enter against the flow');
  assert.equal(simAcceptItem(w, b, COAL, 0), true);
});

test('removing a belt drops its cargo and re-links the network', () => {
  const w = hbBlankWorld(20, 8);
  hbRoute(w, [[2, 3], [10, 3]]);
  hbPlace(w, 'sink', 10, 3, 0);
  feed(w, 2, 3, IRON, 200);
  assert.equal(simRemoveAt(w, 6, 3), true);
  for (let i = 0; i < 300; i++) simTick(w);
  const before = w.totalDelivered;
  feed(w, 2, 3, IRON, 200);
  assert.equal(w.totalDelivered, before, 'the gap stops all deliveries');
});
