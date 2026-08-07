// PIXELWORKS — deterministic, DOM-free simulation core.
//
// Everything in here (and everything it imports) must run in plain Node:
// no `document`, no `window`, no Math.random(). The renderer only *reads*
// this state, it never mutates it.
//
// Tick order (this order is what makes back-pressure behave):
//   1. transports advance, downstream tiles first
//   2. machines produce and push their output
//   3. goal bookkeeping
//
// Because a belt tile always advances *before* the belt feeding it, a full
// downstream tile is the only reason an item stops — that is the back-pressure
// the whole game is built around.

import {
  CST_BELT_SLOTS, CST_TUNNEL_MAX, CST_DIR_DX, CST_DIR_DY, cstOpposite,
  CST_GROUND_BLOCKED, cstGroundId, cstOreId, CST_ORE_ITEM,
  CST_ITEM_COUNT, CST_ITEM_ID, CST_ITEM_VALUE,
  CST_BUILDING, cstBuildingDef,
  CST_RECIPES, CST_MACHINE_RECIPES, CST_MACHINE_CAPS,
  CST_MACHINE_OUT_CAP, CST_MINER_BASE_TICKS, CST_FURNACE_FUEL_CAP,
  CST_SPLITTER_CAP, CST_MERGER_SIDE_CAP,
  CST_RATE_BUCKET_TICKS, CST_RATE_BUCKETS, CST_TICKS_PER_SEC,
} from './constants.js';
import { rngCreate, rngHash2, rngHashInit, rngHashStep, rngHashString } from './rng.js';

export const SIM_COAL_ITEM = CST_ITEM_ID.coal;

// ---------------------------------------------------------------------------
// world creation
// ---------------------------------------------------------------------------

export function simCreateWorld(level) {
  const w = level.w | 0;
  const h = level.h | 0;
  const size = w * h;
  const world = {
    level,
    levelId: level.id,
    w, h, size,
    seed: level.seed >>> 0,
    ground: new Uint8Array(size),
    variant: new Uint8Array(size),
    oreKind: new Uint8Array(size),
    oreDen: new Uint8Array(size),
    blocked: new Uint8Array(size),
    tile: new Int32Array(size),
    buildings: [],
    freeIds: [],
    transportOrder: [],
    machineOrder: [],
    topoDirty: true,
    tick: 0,
    rng: rngCreate(level.seed || 1),
    rules: {
      furnaceFuel: level.rules && level.rules.furnaceFuel === false ? false : true,
    },
    tools: level.tools ? level.tools.slice() : [],
    toolSet: new Set(level.tools || []),
    buildRect: level.buildRect || null,
    budget: level.budget == null ? -1 : level.budget | 0,
    placedCount: 0,
    sinkCounts: new Int32Array(CST_ITEM_COUNT),
    producedCounts: new Int32Array(CST_ITEM_COUNT),
    totalDelivered: 0,
    score: 0,
    goalItem: 0,
    rateRing: new Int32Array(CST_RATE_BUCKETS),
    rateIndex: 0,
    rateFilled: 0,
    rateSum: 0,
    holdTicks: 0,
    won: false,
    winTick: -1,
    fx: [],
    stats: { belts: 0, machines: 0, items: 0 },
  };
  world.tile.fill(-1);
  if (level.goal && level.goal.item) world.goalItem = CST_ITEM_ID[level.goal.item] || 0;
  else if (level.goal && level.goal.items && level.goal.items.length) {
    world.goalItem = CST_ITEM_ID[level.goal.items[0].item] || 0;
  }
  simApplyLevelMap(world, level);
  simApplyFixedBuildings(world, level);
  simRebuildTopology(world);
  return world;
}

export function simApplyLevelMap(world, level) {
  const base = cstGroundId(level.ground || 'grass');
  world.ground.fill(base);
  const seed = world.seed || 1;
  for (let y = 0; y < world.h; y++) {
    for (let x = 0; x < world.w; x++) {
      world.variant[y * world.w + x] = rngHash2(x, y, seed) % 3;
    }
  }
  const rects = level.terrain || [];
  for (const r of rects) {
    const g = cstGroundId(r.kind);
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (x < 0 || y < 0 || x >= world.w || y >= world.h) continue;
        world.ground[y * world.w + x] = g;
      }
    }
  }
  const patches = level.patches || [];
  for (const p of patches) {
    const kind = cstOreId(p.ore);
    const r = p.r == null ? 2 : p.r;
    const dens = p.d == null ? 2 : p.d;
    for (let y = p.y - r; y <= p.y + r; y++) {
      for (let x = p.x - r; x <= p.x + r; x++) {
        if (x < 0 || y < 0 || x >= world.w || y >= world.h) continue;
        const dx = x - p.x;
        const dy = y - p.y;
        if (dx * dx + dy * dy > r * r + r) continue;
        const idx = y * world.w + x;
        if (CST_GROUND_BLOCKED[world.ground[idx]]) continue;
        world.oreKind[idx] = kind;
        // core of the patch is denser than the rim
        const dist = Math.sqrt(dx * dx + dy * dy);
        let d = dens;
        if (r > 0 && dist > r * 0.66) d = Math.max(1, dens - 1);
        world.oreDen[idx] = Math.max(1, Math.min(3, d));
        if (p.ground) world.ground[idx] = cstGroundId(p.ground);
      }
    }
  }
  for (let i = 0; i < world.size; i++) {
    world.blocked[i] = CST_GROUND_BLOCKED[world.ground[i]] ? 1 : 0;
  }
}

function simApplyFixedBuildings(world, level) {
  const list = level.fixed || [];
  for (const f of list) {
    simPlace(world, f.t, f.x, f.y, f.r || 0, { force: true, fixed: true, accept: f.accept });
  }
}

// ---------------------------------------------------------------------------
// small helpers
// ---------------------------------------------------------------------------

export function simIndex(world, x, y) {
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return -1;
  return y * world.w + x;
}

export function simBuildingAt(world, x, y) {
  const i = simIndex(world, x, y);
  if (i < 0) return null;
  const id = world.tile[i];
  return id < 0 ? null : world.buildings[id];
}

export function simBuildingCount(world) {
  let n = 0;
  for (const b of world.buildings) if (b) n++;
  return n;
}

export function simPlacedCount(world) {
  return world.placedCount;
}

function simMakeBuilding(id, type, x, y, rot) {
  return {
    id, type, x, y, rot,
    fixed: false,
    kind: cstBuildingDef(type).kind,
    // transport state
    slots: null,
    moved: null,
    nslots: 0,
    period: 0,
    pathLen: 1,
    linkId: -1,
    curve: 0,
    inDir: -1,
    outTile: -1,
    outDir: 0,
    // machine state
    inv: null,
    fuel: 0,
    recipeIdx: -1,
    timer: 0,
    duration: 0,
    outItem: 0,
    outCount: 0,
    running: false,
    blocked: false,
    starved: true,
    // logistic state
    q: null,
    qHead: 0,
    qLen: 0,
    mq: null,
    mqLen: null,
    rrIndex: 0,
    // sink
    accept: null,
    delivered: 0,
  };
}

function simInitBuilding(world, b) {
  const def = cstBuildingDef(b.type);
  if (def.kind === 'transport') {
    b.period = def.period;
    b.nslots = def.slots;
    b.slots = new Int16Array(b.nslots);
    b.moved = new Int8Array(b.nslots);
  } else if (def.kind === 'machine') {
    b.inv = new Int16Array(CST_ITEM_COUNT);
  } else if (b.type === 'miner') {
    const idx = simIndex(world, b.x, b.y);
    const dens = idx >= 0 ? world.oreDen[idx] : 1;
    b.duration = Math.max(6, Math.round(CST_MINER_BASE_TICKS / Math.max(1, dens)));
    b.timer = b.duration;
  } else if (b.type === 'splitter') {
    b.q = new Int16Array(CST_SPLITTER_CAP);
  } else if (b.type === 'merger') {
    b.mq = new Int16Array(3 * CST_MERGER_SIDE_CAP);
    b.mqLen = new Uint8Array(3);
  }
}

// ---------------------------------------------------------------------------
// placement
// ---------------------------------------------------------------------------

export function simCanPlace(world, type, x, y, opts) {
  const o = opts || {};
  const def = cstBuildingDef(type);
  if (!def) return { ok: false, reason: 'Unbekanntes Gebäude' };
  const idx = simIndex(world, x, y);
  if (idx < 0) return { ok: false, reason: 'Außerhalb der Karte' };
  if (!o.force && !world.toolSet.has(type)) return { ok: false, reason: 'In diesem Level gesperrt' };
  if (world.blocked[idx]) return { ok: false, reason: 'Untergrund nicht bebaubar' };
  if (!o.force && world.buildRect) {
    const r = world.buildRect;
    if (x < r.x || y < r.y || x >= r.x + r.w || y >= r.y + r.h) {
      return { ok: false, reason: 'Außerhalb des Baufelds' };
    }
  }
  const existingId = world.tile[idx];
  const existing = existingId < 0 ? null : world.buildings[existingId];
  if (existing && existing.fixed) return { ok: false, reason: 'Belegt' };
  if (type === 'miner' && !world.oreKind[idx]) {
    return { ok: false, reason: 'Bohrer braucht ein Erzvorkommen' };
  }
  if (!o.force && world.budget >= 0) {
    const cost = existing ? 0 : 1;
    if (simPlacedCount(world) + cost > world.budget) {
      return { ok: false, reason: 'Budget erschöpft' };
    }
  }
  return { ok: true, reason: '' };
}

export function simPlace(world, type, x, y, rot, opts) {
  const o = opts || {};
  const check = simCanPlace(world, type, x, y, o);
  if (!check.ok) return -1;
  const idx = simIndex(world, x, y);
  const existingId = world.tile[idx];
  if (existingId >= 0) {
    const ex = world.buildings[existingId];
    if (ex.type === type && ex.rot === (rot & 3)) return existingId;
    simDestroyBuilding(world, existingId);
  }
  let id;
  if (world.freeIds.length) id = world.freeIds.pop();
  else id = world.buildings.length;
  const b = simMakeBuilding(id, type, x, y, rot & 3);
  b.fixed = !!o.fixed;
  if (o.accept) {
    b.accept = new Set();
    for (const n of o.accept) b.accept.add(CST_ITEM_ID[n] || 0);
  }
  world.buildings[id] = b;
  simInitBuilding(world, b);
  world.tile[idx] = id;
  if (!b.fixed) world.placedCount++;
  world.topoDirty = true;
  return id;
}

export function simRemoveAt(world, x, y) {
  const idx = simIndex(world, x, y);
  if (idx < 0) return false;
  const id = world.tile[idx];
  if (id < 0) return false;
  const b = world.buildings[id];
  if (b.fixed) return false;
  simDestroyBuilding(world, id);
  return true;
}

function simDestroyBuilding(world, id) {
  const b = world.buildings[id];
  if (!b) return;
  const idx = simIndex(world, b.x, b.y);
  if (idx >= 0 && world.tile[idx] === id) world.tile[idx] = -1;
  if (!b.fixed && world.placedCount > 0) world.placedCount--;
  world.buildings[id] = null;
  world.freeIds.push(id);
  world.topoDirty = true;
}

// --- undo support ----------------------------------------------------------

export function simCaptureTile(world, x, y) {
  const b = simBuildingAt(world, x, y);
  if (!b) return { x, y, type: null, rot: 0, fixed: false, accept: null };
  return {
    x, y, type: b.type, rot: b.rot, fixed: b.fixed,
    accept: b.accept ? Array.from(b.accept) : null,
  };
}

export function simRestoreTile(world, snap) {
  const idx = simIndex(world, snap.x, snap.y);
  if (idx < 0) return;
  const cur = world.tile[idx];
  if (cur >= 0) {
    const b = world.buildings[cur];
    if (b && b.fixed && !snap.type) return;
    simDestroyBuilding(world, cur);
  }
  if (!snap.type) return;
  const id = simPlace(world, snap.type, snap.x, snap.y, snap.rot, { force: true, fixed: snap.fixed });
  if (id >= 0 && snap.accept) {
    const b = world.buildings[id];
    b.accept = new Set(snap.accept);
  }
}

// ---------------------------------------------------------------------------
// topology
// ---------------------------------------------------------------------------

export function simEnsureTopology(world) {
  if (world.topoDirty) simRebuildTopology(world);
}

export function simRebuildTopology(world) {
  world.topoDirty = false;
  const transports = [];
  const machines = [];
  for (const b of world.buildings) {
    if (!b) continue;
    if (b.kind === 'transport') transports.push(b.id);
    else machines.push(b.id);
  }
  machines.sort((a, c) => a - c);
  world.machineOrder = machines;

  // 1. tunnel pairing (lowest tunnel_in id claims a tunnel_out first)
  const claimed = new Set();
  const ins = [];
  for (const id of transports) {
    const b = world.buildings[id];
    if (b.type === 'tunnel_in') ins.push(id);
  }
  ins.sort((a, c) => a - c);
  for (const id of ins) {
    const b = world.buildings[id];
    b.linkId = -1;
    let found = -1;
    let steps = 0;
    for (let k = 1; k <= CST_TUNNEL_MAX; k++) {
      const nx = b.x + CST_DIR_DX[b.rot] * k;
      const ny = b.y + CST_DIR_DY[b.rot] * k;
      const n = simBuildingAt(world, nx, ny);
      if (!n) continue;
      if (n.type === 'tunnel_out' && n.rot === b.rot && !claimed.has(n.id)) {
        found = n.id;
        steps = k;
        break;
      }
    }
    if (found >= 0) {
      claimed.add(found);
      b.linkId = found;
      simResizeTunnel(b, steps + 1);
    } else {
      simResizeTunnel(b, 1);
    }
  }

  // 2. belt curve shapes + cached output tile
  for (const id of transports) {
    const b = world.buildings[id];
    simComputeOutTile(world, b);
    if (b.type === 'belt' || b.type === 'belt_fast') simComputeCurve(world, b);
    else { b.curve = 0; b.inDir = b.rot; }
  }

  // 3. downstream-first ordering (out-degree of a transport is always <= 1)
  const n = transports.length;
  const indexOf = new Map();
  for (let i = 0; i < n; i++) indexOf.set(transports[i], i);
  const next = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const b = world.buildings[transports[i]];
    if (b.outTile < 0) continue;
    const tid = world.tile[b.outTile];
    if (tid < 0) continue;
    const t = world.buildings[tid];
    if (!t || t.kind !== 'transport') continue;
    const j = indexOf.get(tid);
    if (j !== undefined) next[i] = j;
  }
  const depth = new Int32Array(n).fill(-1);
  const onPath = new Uint8Array(n);
  const path = [];
  for (let i = 0; i < n; i++) {
    if (depth[i] >= 0) continue;
    path.length = 0;
    let cur = i;
    while (cur >= 0 && depth[cur] < 0 && !onPath[cur]) {
      onPath[cur] = 1;
      path.push(cur);
      cur = next[cur];
    }
    let d = (cur >= 0 && depth[cur] >= 0) ? depth[cur] + 1 : 0;
    for (let k = path.length - 1; k >= 0; k--) {
      depth[path[k]] = d++;
      onPath[path[k]] = 0;
    }
  }
  const order = transports.slice();
  order.sort((a, c) => {
    const da = depth[indexOf.get(a)];
    const dc = depth[indexOf.get(c)];
    if (da !== dc) return da - dc;
    return a - c;
  });
  world.transportOrder = order;
  world.stats.belts = n;
  world.stats.machines = machines.length;
}

function simResizeTunnel(b, pathLen) {
  const want = pathLen * CST_BELT_SLOTS;
  if (b.nslots === want) { b.pathLen = pathLen; return; }
  const old = b.slots;
  const slots = new Int16Array(want);
  const moved = new Int8Array(want);
  if (old) {
    const m = Math.min(old.length, want);
    for (let i = 0; i < m; i++) slots[i] = old[i];
  }
  b.slots = slots;
  b.moved = moved;
  b.nslots = want;
  b.pathLen = pathLen;
}

function simComputeOutTile(world, b) {
  let ox = b.x;
  let oy = b.y;
  let dir = b.rot;
  if (b.type === 'tunnel_in') {
    if (b.linkId < 0) { b.outTile = -1; b.outDir = dir; return; }
    const out = world.buildings[b.linkId];
    ox = out.x; oy = out.y; dir = out.rot;
  }
  const tx = ox + CST_DIR_DX[dir];
  const ty = oy + CST_DIR_DY[dir];
  b.outTile = simIndex(world, tx, ty);
  b.outDir = dir;
}

// Does building `n`, sitting `dirFromB` away from b, push items into b?
function simFeedsInto(world, n, dirFromB) {
  const want = cstOpposite(dirFromB); // direction n must output towards
  if (!n) return false;
  if (n.kind === 'transport') {
    if (n.type === 'tunnel_in') return false; // tunnels emit at their exit
    return n.rot === want;
  }
  if (n.type === 'tunnel_out') return n.rot === want;
  if (n.type === 'splitter') {
    const d = n.rot;
    return want === d || want === ((d + 1) & 3) || want === ((d + 3) & 3);
  }
  if (n.kind === 'machine' || n.type === 'miner' || n.type === 'merger') return n.rot === want;
  return false;
}

function simComputeCurve(world, b) {
  let source = -1;
  let count = 0;
  for (let d = 0; d < 4; d++) {
    if (d === b.rot) continue;
    const n = simBuildingAt(world, b.x + CST_DIR_DX[d], b.y + CST_DIR_DY[d]);
    if (!simFeedsInto(world, n, d)) continue;
    const inDir = cstOpposite(d);
    if (inDir === b.rot) { source = -2; break; } // straight feed wins
    count++;
    if (source < 0) source = inDir;
  }
  if (source === -2 || source < 0 || count > 1) {
    b.curve = 0;
    b.inDir = b.rot;
    return;
  }
  b.inDir = source;
  if (b.rot === ((source + 1) & 3)) b.curve = 1;
  else if (b.rot === ((source + 3) & 3)) b.curve = 2;
  else b.curve = 0;
}

// ---------------------------------------------------------------------------
// item acceptance — the single entry point for "put this item into that tile"
// ---------------------------------------------------------------------------

export function simAcceptItem(world, b, item, dir) {
  if (!b) return false;
  switch (b.type) {
    case 'belt':
    case 'belt_fast':
    case 'tunnel_in': {
      if (dir === cstOpposite(b.rot)) return false;
      if (b.slots[0] !== 0) return false;
      b.slots[0] = item;
      b.moved[0] = 1;
      return true;
    }
    case 'splitter': {
      if (dir !== b.rot) return false;
      if (b.qLen >= CST_SPLITTER_CAP) return false;
      b.q[(b.qHead + b.qLen) % CST_SPLITTER_CAP] = item;
      b.qLen++;
      return true;
    }
    case 'merger': {
      const k = (dir - b.rot + 4) & 3;
      if (k === 2) return false;
      const side = k === 0 ? 0 : (k === 1 ? 1 : 2);
      const len = b.mqLen[side];
      if (len >= CST_MERGER_SIDE_CAP) return false;
      b.mq[side * CST_MERGER_SIDE_CAP + len] = item;
      b.mqLen[side] = len + 1;
      return true;
    }
    case 'sink': {
      if (b.accept && !b.accept.has(item)) return false;
      simDeliver(world, b, item);
      return true;
    }
    case 'trash':
      return true;
    case 'furnace':
    case 'press':
    case 'cutter':
    case 'mixer':
    case 'assembler': {
      if (dir === cstOpposite(b.rot)) return false;
      if (b.type === 'furnace' && item === SIM_COAL_ITEM) {
        if (!world.rules.furnaceFuel) return false;
        if (b.fuel >= CST_FURNACE_FUEL_CAP) return false;
        b.fuel++;
        return true;
      }
      const caps = CST_MACHINE_CAPS[b.type];
      const cap = caps[item];
      if (cap <= 0) return false;
      if (b.inv[item] >= cap) return false;
      b.inv[item]++;
      return true;
    }
    default:
      return false; // miner, tunnel_out, pole, ...
  }
}

function simDeliver(world, b, item) {
  b.delivered++;
  world.sinkCounts[item]++;
  world.totalDelivered++;
  world.score += CST_ITEM_VALUE[item] || 1;
  if (item === world.goalItem) {
    world.rateRing[world.rateIndex]++;
    world.rateSum++;
  }
  if (world.fx.length < 48) world.fx.push({ kind: 'sparkle', x: b.x, y: b.y });
}

// ---------------------------------------------------------------------------
// tick
// ---------------------------------------------------------------------------

export function simTick(world) {
  if (world.topoDirty) simRebuildTopology(world);
  world.tick++;
  const t = world.tick;

  if (t % CST_RATE_BUCKET_TICKS === 0) {
    world.rateIndex = (world.rateIndex + 1) % CST_RATE_BUCKETS;
    world.rateSum -= world.rateRing[world.rateIndex];
    world.rateRing[world.rateIndex] = 0;
    if (world.rateFilled < CST_RATE_BUCKETS) world.rateFilled++;
  }

  const order = world.transportOrder;
  for (let i = 0; i < order.length; i++) {
    const b = world.buildings[order[i]];
    if (!b) continue;
    if (t % b.period === 0) simAdvanceTransport(world, b);
  }

  const mo = world.machineOrder;
  for (let i = 0; i < mo.length; i++) {
    const b = world.buildings[mo[i]];
    if (!b) continue;
    simTickMachine(world, b);
  }

  simTickGoal(world);
}

export function simRun(world, ticks) {
  for (let i = 0; i < ticks; i++) {
    simTick(world);
    if (world.won) return true;
  }
  return world.won;
}

function simAdvanceTransport(world, b) {
  const s = b.slots;
  const mv = b.moved;
  const last = b.nslots - 1;
  mv.fill(0);
  if (s[last] !== 0) {
    if (simPushOut(world, b, s[last])) s[last] = 0;
  }
  for (let i = last - 1; i >= 0; i--) {
    const v = s[i];
    if (v !== 0 && s[i + 1] === 0) {
      s[i + 1] = v;
      s[i] = 0;
      mv[i + 1] = 1;
    }
  }
}

function simPushOut(world, b, item) {
  if (b.outTile < 0) return false;
  const id = world.tile[b.outTile];
  if (id < 0) return false;
  return simAcceptItem(world, world.buildings[id], item, b.outDir);
}

function simTickMachine(world, b) {
  switch (b.type) {
    case 'miner': simTickMiner(world, b); break;
    case 'furnace':
    case 'press':
    case 'cutter':
    case 'mixer':
    case 'assembler': simTickProcessor(world, b); break;
    case 'splitter': simTickSplitter(world, b); break;
    case 'merger': simTickMerger(world, b); break;
    default: break;
  }
}

function simTickMiner(world, b) {
  const idx = simIndex(world, b.x, b.y);
  const ore = idx < 0 ? 0 : world.oreKind[idx];
  if (!ore) {
    b.running = false; b.starved = true; b.blocked = false;
    return;
  }
  b.starved = false;
  simPushMachineOutput(world, b);
  if (b.outCount >= CST_MACHINE_OUT_CAP) {
    b.blocked = true;
    b.running = false;
    return;
  }
  b.blocked = false;
  b.running = true;
  b.timer--;
  if (b.timer <= 0) {
    const item = CST_ORE_ITEM[ore];
    if (b.outCount === 0 || b.outItem === item) {
      b.outItem = item;
      b.outCount++;
      world.producedCounts[item]++;
    }
    b.timer = b.duration;
  }
}

function simTickProcessor(world, b) {
  simPushMachineOutput(world, b);
  if (b.recipeIdx >= 0) {
    b.timer--;
    if (b.timer > 0) {
      b.running = true;
      b.blocked = false;
      b.starved = false;
      return;
    }
    const r = CST_RECIPES[b.recipeIdx];
    b.outItem = r.outItem;
    b.outCount += r.outCount;
    world.producedCounts[r.outItem] += r.outCount;
    b.recipeIdx = -1;
    // fall through: starting the next craft in the same tick keeps the cycle
    // length exactly `r.ticks` instead of `r.ticks + 1`
  }
  const list = CST_MACHINE_RECIPES[b.type];
  let satisfiable = false;
  for (let i = 0; i < list.length; i++) {
    const r = CST_RECIPES[list[i]];
    if (!simHasInputs(world, b, r)) continue;
    satisfiable = true;
    if (b.outCount > 0 && b.outItem !== r.outItem) continue;
    if (b.outCount + r.outCount > CST_MACHINE_OUT_CAP) continue;
    simConsumeInputs(world, b, r);
    b.recipeIdx = r.index;
    b.timer = r.ticks;
    b.running = true;
    b.blocked = false;
    b.starved = false;
    return;
  }
  b.running = false;
  b.blocked = satisfiable;
  b.starved = !satisfiable;
}

function simHasInputs(world, b, r) {
  if (r.fuel && world.rules.furnaceFuel && b.fuel < 1) return false;
  const items = r.insItem;
  const counts = r.insCount;
  for (let k = 0; k < items.length; k++) {
    if (b.inv[items[k]] < counts[k]) return false;
  }
  return true;
}

function simConsumeInputs(world, b, r) {
  if (r.fuel && world.rules.furnaceFuel) b.fuel--;
  const items = r.insItem;
  const counts = r.insCount;
  for (let k = 0; k < items.length; k++) b.inv[items[k]] -= counts[k];
}

function simPushMachineOutput(world, b) {
  if (b.outCount <= 0) return;
  const tx = b.x + CST_DIR_DX[b.rot];
  const ty = b.y + CST_DIR_DY[b.rot];
  const target = simBuildingAt(world, tx, ty);
  if (!target) return;
  if (simAcceptItem(world, target, b.outItem, b.rot)) {
    b.outCount--;
    if (b.outCount === 0) b.outItem = 0;
  }
}

const SIM_SPLIT_OFFSETS = [3, 0, 1]; // left, front, right (added to rot)

function simTickSplitter(world, b) {
  if (b.qLen === 0) {
    b.running = false; b.starved = true; b.blocked = false;
    return;
  }
  b.starved = false;
  const item = b.q[b.qHead];
  for (let k = 0; k < 3; k++) {
    const oi = (b.rrIndex + k) % 3;
    const d = (b.rot + SIM_SPLIT_OFFSETS[oi]) & 3;
    const target = simBuildingAt(world, b.x + CST_DIR_DX[d], b.y + CST_DIR_DY[d]);
    if (!target) continue;
    if (simAcceptItem(world, target, item, d)) {
      b.qHead = (b.qHead + 1) % CST_SPLITTER_CAP;
      b.qLen--;
      b.rrIndex = (oi + 1) % 3;
      b.running = true;
      b.blocked = false;
      return;
    }
  }
  b.running = false;
  b.blocked = true;
}

function simTickMerger(world, b) {
  let any = false;
  const tx = b.x + CST_DIR_DX[b.rot];
  const ty = b.y + CST_DIR_DY[b.rot];
  const target = simBuildingAt(world, tx, ty);
  for (let k = 0; k < 3; k++) {
    const s = (b.rrIndex + k) % 3;
    if (b.mqLen[s] === 0) continue;
    any = true;
    if (!target) break;
    const base = s * CST_MERGER_SIDE_CAP;
    if (simAcceptItem(world, target, b.mq[base], b.rot)) {
      const len = b.mqLen[s];
      for (let j = 0; j < len - 1; j++) b.mq[base + j] = b.mq[base + j + 1];
      b.mqLen[s] = len - 1;
      b.rrIndex = (s + 1) % 3;
      b.running = true;
      b.blocked = false;
      return;
    }
    break;
  }
  b.running = false;
  b.blocked = any;
  b.starved = !any;
}

// ---------------------------------------------------------------------------
// goals
// ---------------------------------------------------------------------------

function simTickGoal(world) {
  const goal = world.level.goal;
  if (!goal || world.won) return;
  if (goal.type === 'count') {
    if (world.sinkCounts[world.goalItem] >= goal.amount) simWin(world);
  } else if (goal.type === 'multi') {
    let ok = true;
    for (const g of goal.items) {
      if (world.sinkCounts[CST_ITEM_ID[g.item]] < g.amount) { ok = false; break; }
    }
    if (ok) simWin(world);
  } else if (goal.type === 'rate') {
    const ok = world.rateFilled >= CST_RATE_BUCKETS && simRatePerMin(world) >= goal.perMin;
    if (ok) {
      world.holdTicks++;
      if (world.holdTicks >= goal.holdSec * CST_TICKS_PER_SEC) simWin(world);
    } else {
      world.holdTicks = 0;
    }
  }
}

function simWin(world) {
  world.won = true;
  world.winTick = world.tick;
}

export function simRatePerMin(world) {
  return world.rateSum * (60 / CST_RATE_BUCKETS);
}

export function simGoalProgress(world) {
  const goal = world.level.goal;
  if (!goal) return { kind: 'none', value: 0, target: 1, text: '', pct: 0 };
  if (goal.type === 'count') {
    const have = world.sinkCounts[world.goalItem];
    return {
      kind: 'count',
      value: have,
      target: goal.amount,
      pct: Math.max(0, Math.min(1, have / goal.amount)),
      text: have + ' / ' + goal.amount,
    };
  }
  if (goal.type === 'multi') {
    let have = 0;
    let target = 0;
    const parts = [];
    for (const g of goal.items) {
      const id = CST_ITEM_ID[g.item];
      const n = Math.min(world.sinkCounts[id], g.amount);
      have += n;
      target += g.amount;
      parts.push(n + '/' + g.amount);
    }
    return {
      kind: 'multi', value: have, target,
      pct: Math.max(0, Math.min(1, have / target)),
      text: parts.join(' · '),
      items: goal.items.map((g) => ({
        item: g.item, amount: g.amount, have: world.sinkCounts[CST_ITEM_ID[g.item]],
      })),
    };
  }
  if (goal.type === 'rate') {
    const rate = simRatePerMin(world);
    const warm = world.rateFilled < CST_RATE_BUCKETS;
    const held = world.holdTicks / CST_TICKS_PER_SEC;
    return {
      kind: 'rate',
      value: rate,
      target: goal.perMin,
      hold: held,
      holdTarget: goal.holdSec,
      warmup: warm,
      pct: Math.max(0, Math.min(1, held / goal.holdSec)),
      text: warm
        ? 'Messung läuft an …'
        : rate.toFixed(0) + ' / ' + goal.perMin + ' pro min · ' + held.toFixed(0) + ' / ' + goal.holdSec + ' s',
    };
  }
  return {
    kind: 'endless',
    value: world.score,
    target: 0,
    pct: 0,
    text: world.score + ' Punkte',
  };
}

export function simStars(world) {
  const level = world.level;
  if (level.goal && level.goal.type === 'endless') {
    const th = level.endlessStars;
    if (!th) return 0;
    let s = 0;
    for (const t of th) if (world.score >= t) s++;
    return s;
  }
  if (!world.won) return 0;
  let stars = 1;
  const st = level.stars || {};
  if (st.ticks && world.winTick <= st.ticks) stars++;
  if (st.buildings && simPlacedCount(world) <= st.buildings) stars++;
  return stars;
}

export function simStarInfo(world) {
  const st = world.level.stars || {};
  return {
    ticks: st.ticks || 0,
    seconds: Math.round((st.ticks || 0) / CST_TICKS_PER_SEC),
    buildings: st.buildings || 0,
    usedBuildings: simPlacedCount(world),
    usedSeconds: world.tick / CST_TICKS_PER_SEC,
  };
}

// ---------------------------------------------------------------------------
// introspection helpers (renderer, HUD, tests)
// ---------------------------------------------------------------------------

export function simCountItems(world) {
  let n = 0;
  for (const b of world.buildings) {
    if (!b) continue;
    if (b.slots) {
      for (let i = 0; i < b.nslots; i++) if (b.slots[i] !== 0) n++;
    }
    if (b.inv) for (let i = 0; i < CST_ITEM_COUNT; i++) n += b.inv[i];
    n += b.outCount;
    n += b.qLen;
    if (b.mqLen) n += b.mqLen[0] + b.mqLen[1] + b.mqLen[2];
  }
  world.stats.items = n;
  return n;
}

export function simMachineStatus(b) {
  if (b.kind === 'transport' || b.type === 'sink' || b.type === 'trash' || b.type === 'tunnel_out') return 'ok';
  if (b.blocked) return 'blocked';
  if (b.starved) return 'starved';
  return 'ok';
}

export function simOreItemAt(world, x, y) {
  const i = simIndex(world, x, y);
  if (i < 0) return 0;
  return CST_ORE_ITEM[world.oreKind[i]] || 0;
}

export function simTileInfo(world, x, y) {
  const i = simIndex(world, x, y);
  if (i < 0) return null;
  return {
    x, y,
    ground: world.ground[i],
    oreKind: world.oreKind[i],
    oreDen: world.oreDen[i],
    blocked: world.blocked[i] === 1,
    building: simBuildingAt(world, x, y),
  };
}

// Deterministic fingerprint of the whole dynamic state.
export function simStateHash(world) {
  let h = rngHashInit();
  h = rngHashStep(h, world.tick);
  h = rngHashStep(h, world.totalDelivered);
  h = rngHashStep(h, world.score);
  h = rngHashStep(h, world.rateSum);
  for (let i = 0; i < CST_ITEM_COUNT; i++) h = rngHashStep(h, world.sinkCounts[i]);
  for (const b of world.buildings) {
    if (!b) continue;
    h = rngHashString(h, b.type);
    h = rngHashStep(h, b.x);
    h = rngHashStep(h, b.y);
    h = rngHashStep(h, b.rot);
    h = rngHashStep(h, b.outItem);
    h = rngHashStep(h, b.outCount);
    h = rngHashStep(h, b.recipeIdx);
    h = rngHashStep(h, b.timer);
    h = rngHashStep(h, b.fuel);
    h = rngHashStep(h, b.rrIndex);
    h = rngHashStep(h, b.qLen);
    if (b.slots) for (let i = 0; i < b.nslots; i++) h = rngHashStep(h, b.slots[i]);
    if (b.inv) for (let i = 0; i < CST_ITEM_COUNT; i++) h = rngHashStep(h, b.inv[i]);
    if (b.mqLen) for (let i = 0; i < 3; i++) h = rngHashStep(h, b.mqLen[i]);
  }
  return h >>> 0;
}
