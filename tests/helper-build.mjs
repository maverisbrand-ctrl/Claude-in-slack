// Shared test helpers: build belt routes and whole factories programmatically.
// Used by tests/solvability.test.mjs and the mechanic tests.

import { simCreateWorld, simPlace, simTick, simBuildingAt } from '../src/game/sim.js';
import { lvGetLevel } from '../src/levels/levels.js';

export function hbWorld(levelId) {
  return simCreateWorld(lvGetLevel(levelId));
}

const HB_ALL_TOOLS = [
  'belt', 'belt_fast', 'tunnel_in', 'tunnel_out', 'miner', 'furnace',
  'press', 'cutter', 'mixer', 'assembler', 'splitter', 'merger', 'sink', 'trash',
];

// Empty sandbox world for mechanic tests.
export function hbBlankWorld(w, h, opts) {
  const o = opts || {};
  return simCreateWorld({
    id: 99, name: 'test', act: 'T', hint: '',
    w, h, seed: o.seed || 7,
    ground: 'grass',
    terrain: o.terrain || [],
    patches: o.patches || [],
    fixed: o.fixed || [],
    tools: o.tools || HB_ALL_TOOLS,
    budget: o.budget == null ? null : o.budget,
    buildRect: o.buildRect || null,
    goal: o.goal || { type: 'endless' },
    stars: { ticks: 0, buildings: 0 },
    endlessStars: null,
    rules: o.rules || {},
  });
}

function hbDir(ax, ay, bx, by) {
  if (bx > ax) return 0;
  if (by > ay) return 1;
  if (bx < ax) return 2;
  return 3;
}

// Expand orthogonal waypoints into the full inclusive tile list.
export function hbExpand(points) {
  const tiles = [];
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    if (i === 0) { tiles.push([x, y]); continue; }
    let [px, py] = tiles[tiles.length - 1];
    if (px !== x && py !== y) throw new Error('waypoints must be orthogonal: ' + px + ',' + py + ' -> ' + x + ',' + y);
    while (px !== x || py !== y) {
      px += Math.sign(x - px);
      py += Math.sign(y - py);
      tiles.push([px, py]);
    }
  }
  return tiles;
}

// Build a belt run along `points`. The LAST waypoint is the target tile and is
// not built on — the last belt simply points at it.
export function hbRoute(world, points, type) {
  const tiles = hbExpand(points);
  const built = [];
  for (let i = 0; i < tiles.length - 1; i++) {
    const [x, y] = tiles[i];
    const [nx, ny] = tiles[i + 1];
    const id = simPlace(world, type || 'belt', x, y, hbDir(x, y, nx, ny), {});
    if (id < 0) throw new Error('could not place belt at ' + x + ',' + y);
    built.push(id);
  }
  return built;
}

// Same as hbRoute but skips tiles that are already occupied (used where two
// routes legitimately share a corner).
export function hbRouteSoft(world, points, type) {
  const tiles = hbExpand(points);
  for (let i = 0; i < tiles.length - 1; i++) {
    const [x, y] = tiles[i];
    const [nx, ny] = tiles[i + 1];
    if (simBuildingAt(world, x, y)) continue;
    simPlace(world, type || 'belt', x, y, hbDir(x, y, nx, ny), {});
  }
}

export function hbPlace(world, type, x, y, rot) {
  const id = simPlace(world, type, x, y, rot, {});
  if (id < 0) throw new Error('could not place ' + type + ' at ' + x + ',' + y);
  return id;
}

export function hbRun(world, maxTicks) {
  let t = 0;
  while (!world.won && t < maxTicks) { simTick(world); t++; }
  return world.won;
}

export function hbRunTicks(world, ticks) {
  for (let i = 0; i < ticks; i++) simTick(world);
}
