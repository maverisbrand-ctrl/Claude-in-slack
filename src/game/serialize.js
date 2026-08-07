// Save / load of the whole simulation state. DOM-free — the localStorage
// plumbing lives in src/ui/storage.js.

import { CST_ITEM_COUNT, CST_ITEMS } from './constants.js';
import { simCreateWorld, simPlace, simRebuildTopology } from './sim.js';

export const SAV_VERSION = 3;

function savPackInv(inv) {
  if (!inv) return null;
  const out = [];
  for (let i = 1; i < CST_ITEM_COUNT; i++) if (inv[i]) out.push(i, inv[i]);
  return out;
}

function savPackArray(arr, len) {
  if (!arr) return null;
  const out = new Array(len);
  for (let i = 0; i < len; i++) out[i] = arr[i];
  return out;
}

export function savSerializeWorld(world) {
  const buildings = [];
  for (const b of world.buildings) {
    if (!b) continue;
    buildings.push({
      t: b.type, x: b.x, y: b.y, r: b.rot, f: b.fixed ? 1 : 0,
      s: b.slots ? savPackArray(b.slots, b.nslots) : null,
      mv: b.moved ? savPackArray(b.moved, b.nslots) : null,
      iv: savPackInv(b.inv),
      fu: b.fuel, ri: b.recipeIdx, tm: b.timer,
      oi: b.outItem, oc: b.outCount,
      q: b.q ? savPackArray(b.q, b.q.length) : null,
      qh: b.qHead, ql: b.qLen,
      mq: b.mq ? savPackArray(b.mq, b.mq.length) : null,
      mql: b.mqLen ? savPackArray(b.mqLen, 3) : null,
      rr: b.rrIndex,
      acc: b.accept ? Array.from(b.accept).map((id) => CST_ITEMS[id]) : null,
      dl: b.delivered,
    });
  }
  return {
    v: SAV_VERSION,
    level: world.levelId,
    tick: world.tick,
    score: world.score,
    total: world.totalDelivered,
    sink: savPackArray(world.sinkCounts, CST_ITEM_COUNT),
    prod: savPackArray(world.producedCounts, CST_ITEM_COUNT),
    ring: savPackArray(world.rateRing, world.rateRing.length),
    ri: world.rateIndex,
    rf: world.rateFilled,
    rs: world.rateSum,
    hold: world.holdTicks,
    won: world.won ? 1 : 0,
    winTick: world.winTick,
    buildings,
  };
}

export function savDeserializeWorld(data, level) {
  const world = simCreateWorld(level);
  // wipe pre-placed fixed buildings — the save carries the authoritative list
  for (let i = 0; i < world.buildings.length; i++) {
    const b = world.buildings[i];
    if (!b) continue;
    const idx = b.y * world.w + b.x;
    world.tile[idx] = -1;
    world.buildings[i] = null;
  }
  world.buildings.length = 0;
  world.freeIds.length = 0;
  world.placedCount = 0;

  for (const s of data.buildings) {
    const id = simPlace(world, s.t, s.x, s.y, s.r, {
      force: true, fixed: !!s.f, accept: s.acc || null,
    });
    if (id < 0) continue;
    const b = world.buildings[id];
    if (s.s && b.slots) {
      if (b.nslots !== s.s.length) {
        b.slots = new Int16Array(s.s.length);
        b.moved = new Int8Array(s.s.length);
        b.nslots = s.s.length;
      }
      for (let i = 0; i < s.s.length; i++) b.slots[i] = s.s[i];
      if (s.mv) for (let i = 0; i < s.mv.length; i++) b.moved[i] = s.mv[i];
    }
    if (s.iv && b.inv) for (let i = 0; i < s.iv.length; i += 2) b.inv[s.iv[i]] = s.iv[i + 1];
    b.fuel = s.fu | 0;
    b.recipeIdx = s.ri == null ? -1 : s.ri | 0;
    b.timer = s.tm | 0;
    b.outItem = s.oi | 0;
    b.outCount = s.oc | 0;
    if (s.q && b.q) for (let i = 0; i < Math.min(s.q.length, b.q.length); i++) b.q[i] = s.q[i];
    b.qHead = s.qh | 0;
    b.qLen = s.ql | 0;
    if (s.mq && b.mq) for (let i = 0; i < Math.min(s.mq.length, b.mq.length); i++) b.mq[i] = s.mq[i];
    if (s.mql && b.mqLen) for (let i = 0; i < 3; i++) b.mqLen[i] = s.mql[i];
    b.rrIndex = s.rr | 0;
    b.delivered = s.dl | 0;
  }

  world.tick = data.tick | 0;
  world.score = data.score | 0;
  world.totalDelivered = data.total | 0;
  if (data.sink) for (let i = 0; i < CST_ITEM_COUNT; i++) world.sinkCounts[i] = data.sink[i] || 0;
  if (data.prod) for (let i = 0; i < CST_ITEM_COUNT; i++) world.producedCounts[i] = data.prod[i] || 0;
  if (data.ring) for (let i = 0; i < world.rateRing.length; i++) world.rateRing[i] = data.ring[i] || 0;
  world.rateIndex = data.ri | 0;
  world.rateFilled = data.rf | 0;
  world.rateSum = data.rs | 0;
  world.holdTicks = data.hold | 0;
  world.won = !!data.won;
  world.winTick = data.winTick == null ? -1 : data.winTick | 0;
  simRebuildTopology(world);
  return world;
}

// Only the layout, used by the "share/restart with same blueprint" path.
export function savSerializeBlueprint(world) {
  const out = [];
  for (const b of world.buildings) {
    if (!b || b.fixed) continue;
    out.push([b.type, b.x, b.y, b.rot]);
  }
  return out;
}

export function savApplyBlueprint(world, list) {
  for (const e of list) simPlace(world, e[0], e[1], e[2], e[3], {});
  simRebuildTopology(world);
}
