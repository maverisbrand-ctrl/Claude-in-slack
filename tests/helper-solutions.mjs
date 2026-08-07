// Reference solutions. Every entry builds a real, working factory on the level
// map; the solvability test then runs the simulation until the level is won.

import { hbWorld, hbRoute, hbPlace } from './helper-build.mjs';

// Levels 8, 9 and 15 share one map shape: miner -> splitter -> two furnaces
// -> merger -> sink, with a coal miner per furnace.
function hsTwinFurnace(levelId) {
  const w = hbWorld(levelId);
  hbPlace(w, 'miner', 3, 10, 0);
  hbRoute(w, [[4, 10], [8, 10]]);
  hbPlace(w, 'splitter', 8, 10, 0);
  hbRoute(w, [[8, 9], [8, 6], [13, 6]]);
  hbRoute(w, [[8, 11], [8, 14], [13, 14]]);
  hbPlace(w, 'furnace', 13, 6, 0);
  hbPlace(w, 'furnace', 13, 14, 0);
  hbRoute(w, [[14, 6], [20, 6], [20, 10]]);
  hbRoute(w, [[14, 14], [20, 14], [20, 10]]);
  hbPlace(w, 'merger', 20, 10, 0);
  hbRoute(w, [[21, 10], [27, 10]]);
  hbPlace(w, 'miner', 13, 3, 1);
  hbRoute(w, [[13, 4], [13, 6]]);
  hbPlace(w, 'miner', 13, 18, 3);
  hbRoute(w, [[13, 17], [13, 14]]);
  return w;
}

export const HS_SOLUTIONS = {
  1: { ticks: 1200, build: () => {
    const w = hbWorld(1);
    hbRoute(w, [[7, 7], [14, 7]]);
    return w;
  } },

  2: { ticks: 1600, build: () => {
    const w = hbWorld(2);
    hbPlace(w, 'miner', 6, 8, 0);
    hbRoute(w, [[7, 8], [18, 8]]);
    return w;
  } },

  3: { ticks: 2200, build: () => {
    const w = hbWorld(3);
    hbPlace(w, 'miner', 5, 5, 0);
    hbRoute(w, [[6, 5], [11, 5], [11, 13], [22, 13]]);
    return w;
  } },

  4: { ticks: 2200, build: () => {
    const w = hbWorld(4);
    hbPlace(w, 'miner', 5, 4, 0);
    hbPlace(w, 'miner', 5, 15, 0);
    hbRoute(w, [[6, 4], [16, 4], [16, 10]]);
    hbRoute(w, [[6, 15], [16, 15], [16, 10]]);
    hbPlace(w, 'merger', 16, 10, 0);
    hbRoute(w, [[17, 10], [25, 10]]);
    return w;
  } },

  5: { ticks: 2200, build: () => {
    const w = hbWorld(5);
    hbPlace(w, 'miner', 4, 8, 0);
    hbRoute(w, [[5, 8], [12, 8]]);
    hbPlace(w, 'furnace', 12, 8, 0);
    hbRoute(w, [[13, 8], [22, 8]]);
    return w;
  } },

  6: { ticks: 2600, build: () => {
    const w = hbWorld(6);
    hbPlace(w, 'miner', 4, 10, 0);
    hbRoute(w, [[5, 10], [13, 10]]);
    hbPlace(w, 'furnace', 13, 10, 0);
    hbRoute(w, [[14, 10], [24, 10]]);
    hbPlace(w, 'miner', 13, 3, 1);
    hbRoute(w, [[13, 4], [13, 10]]);
    return w;
  } },

  7: { ticks: 3000, build: () => {
    const w = hbWorld(7);
    hbPlace(w, 'miner', 4, 10, 0);
    hbRoute(w, [[5, 10], [13, 10]]);
    hbPlace(w, 'furnace', 13, 10, 0);
    hbRoute(w, [[14, 10], [17, 10]]);
    hbPlace(w, 'press', 17, 10, 0);
    hbRoute(w, [[18, 10], [28, 10]]);
    hbPlace(w, 'miner', 13, 3, 1);
    hbRoute(w, [[13, 4], [13, 10]]);
    return w;
  } },

  8: { ticks: 3600, build: () => hsTwinFurnace(8) },
  9: { ticks: 5000, build: () => hsTwinFurnace(9) },

  10: { ticks: 2200, build: () => {
    const w = hbWorld(10);
    hbPlace(w, 'miner', 12, 2, 1);
    hbRoute(w, [[12, 3], [12, 7]]);
    hbPlace(w, 'tunnel_in', 12, 7, 1);
    hbPlace(w, 'tunnel_out', 12, 9, 1);
    hbRoute(w, [[12, 10], [12, 16]]);
    return w;
  } },

  11: { ticks: 3400, build: () => {
    const w = hbWorld(11);
    hbPlace(w, 'miner', 4, 10, 0);
    hbRoute(w, [[5, 10], [13, 10]]);
    hbPlace(w, 'furnace', 13, 10, 0);
    hbRoute(w, [[14, 10], [17, 10]]);
    hbPlace(w, 'cutter', 17, 10, 0);
    hbRoute(w, [[18, 10], [28, 10]]);
    hbPlace(w, 'miner', 13, 3, 1);
    hbRoute(w, [[13, 4], [13, 10]]);
    return w;
  } },

  12: { ticks: 6000, build: () => {
    const w = hbWorld(12);
    // iron chain
    hbPlace(w, 'miner', 3, 6, 0);
    hbRoute(w, [[4, 6], [14, 6]]);
    hbPlace(w, 'furnace', 14, 6, 0);
    hbPlace(w, 'miner', 14, 2, 1);
    hbRoute(w, [[14, 3], [14, 6]]);
    // copper chain
    hbPlace(w, 'miner', 3, 18, 0);
    hbRoute(w, [[4, 18], [14, 18]]);
    hbPlace(w, 'furnace', 14, 18, 0);
    hbPlace(w, 'miner', 14, 22, 3);
    hbRoute(w, [[14, 21], [14, 18]]);
    hbRoute(w, [[15, 18], [18, 18]]);
    hbPlace(w, 'cutter', 18, 18, 0);
    // assembler
    hbPlace(w, 'assembler', 26, 12, 0);
    hbRoute(w, [[15, 6], [26, 6], [26, 12]]);
    hbRoute(w, [[19, 18], [26, 18], [26, 12]]);
    hbRoute(w, [[27, 12], [34, 12]]);
    return w;
  } },

  13: { ticks: 3600, build: () => {
    const w = hbWorld(13);
    hbPlace(w, 'miner', 7, 6, 0);
    hbRoute(w, [[8, 6], [11, 6], [11, 8]]);
    hbPlace(w, 'miner', 7, 11, 0);
    hbRoute(w, [[8, 11], [11, 11], [11, 8]]);
    hbPlace(w, 'furnace', 11, 8, 0);
    hbRoute(w, [[12, 8], [14, 8]]);
    hbPlace(w, 'press', 14, 8, 0);
    hbRoute(w, [[15, 8], [19, 8]]);
    return w;
  } },

  14: { ticks: 5000, build: () => {
    const w = hbWorld(14);
    // copper goes straight across the middle
    hbPlace(w, 'miner', 4, 11, 0);
    hbRoute(w, [[5, 11], [30, 11]]);
    // iron: east, then south under the copper line
    hbPlace(w, 'miner', 4, 4, 0);
    hbRoute(w, [[5, 4], [21, 4], [21, 10]]);
    hbPlace(w, 'tunnel_in', 21, 10, 1);
    hbPlace(w, 'tunnel_out', 21, 12, 1);
    hbRoute(w, [[21, 13], [21, 18], [30, 18]]);
    // coal: east, then north under the copper line and under the iron line
    hbPlace(w, 'miner', 4, 18, 0);
    hbRoute(w, [[5, 18], [18, 18], [18, 12]]);
    hbPlace(w, 'tunnel_in', 18, 12, 3);
    hbPlace(w, 'tunnel_out', 18, 10, 3);
    hbRoute(w, [[18, 9], [18, 5]]);
    hbPlace(w, 'tunnel_in', 18, 5, 3);
    hbPlace(w, 'tunnel_out', 18, 3, 3);
    hbRoute(w, [[18, 2], [30, 2]]);
    return w;
  } },

  15: { ticks: 5000, build: () => hsTwinFurnace(15) },

  16: { ticks: 8000, build: () => {
    const w = hbWorld(16);
    // two iron smelting lines merging into one plate bus
    hbPlace(w, 'miner', 4, 6, 0);
    hbRoute(w, [[5, 6], [14, 6]]);
    hbPlace(w, 'furnace', 14, 6, 0);
    hbPlace(w, 'miner', 14, 2, 1);
    hbRoute(w, [[14, 3], [14, 6]]);
    hbPlace(w, 'miner', 4, 19, 0);
    hbRoute(w, [[5, 19], [14, 19]]);
    hbPlace(w, 'furnace', 14, 19, 0);
    hbPlace(w, 'miner', 14, 23, 3);
    hbRoute(w, [[14, 22], [14, 19]]);
    hbRoute(w, [[15, 6], [20, 6], [20, 13]]);
    hbRoute(w, [[15, 19], [20, 19], [20, 13]]);
    hbPlace(w, 'merger', 20, 13, 0);
    hbRoute(w, [[21, 13], [22, 13]]);
    hbPlace(w, 'splitter', 22, 13, 0);
    // gear branch (north output of the splitter)
    hbRoute(w, [[22, 12], [22, 10], [25, 10]]);
    hbPlace(w, 'press', 25, 10, 0);
    hbRoute(w, [[26, 10], [32, 10], [32, 13]]);
    // rod branch (south output of the splitter)
    hbRoute(w, [[22, 14], [22, 16], [25, 16]]);
    hbPlace(w, 'cutter', 25, 16, 0);
    hbRoute(w, [[26, 16], [27, 16]]);
    hbPlace(w, 'splitter', 27, 16, 0);
    hbRoute(w, [[28, 16], [30, 16]]);
    hbPlace(w, 'press', 30, 16, 0);
    hbRoute(w, [[31, 16], [32, 16], [32, 13]]);
    hbRoute(w, [[27, 15], [27, 13], [32, 13]]);
    // assembler
    hbPlace(w, 'assembler', 32, 13, 0);
    hbRoute(w, [[33, 13], [38, 13]]);
    return w;
  } },

  17: { ticks: 8000, build: () => {
    const w = hbWorld(17);
    hbPlace(w, 'miner', 5, 4, 0);
    hbRoute(w, [[6, 4], [20, 4], [20, 13]]);
    hbPlace(w, 'miner', 5, 21, 0);
    hbRoute(w, [[6, 21], [14, 21]]);
    hbPlace(w, 'furnace', 14, 21, 0);
    hbPlace(w, 'miner', 14, 23, 3);
    hbRoute(w, [[14, 22], [14, 21]]);
    hbRoute(w, [[15, 21], [20, 21], [20, 13]]);
    hbPlace(w, 'mixer', 20, 13, 0);
    hbRoute(w, [[21, 13], [36, 13]]);
    return w;
  } },

  18: { ticks: 14000, build: () => {
    const w = hbWorld(18);
    // --- iron lane -> iron plates
    hbPlace(w, 'miner', 4, 5, 0);
    hbRoute(w, [[5, 5], [16, 5]]);
    hbPlace(w, 'furnace', 16, 5, 0);
    hbPlace(w, 'miner', 16, 2, 1);
    hbRoute(w, [[16, 3], [16, 5]]);
    // --- copper lane -> copper plates -> wire
    hbPlace(w, 'miner', 4, 14, 0);
    hbRoute(w, [[5, 14], [16, 14]]);
    hbPlace(w, 'furnace', 16, 14, 0);
    // its coal comes from the north patch and tunnels under the iron lane
    hbPlace(w, 'miner', 14, 2, 1);
    hbRoute(w, [[14, 3], [14, 4]]);
    hbPlace(w, 'tunnel_in', 14, 4, 1);
    hbPlace(w, 'tunnel_out', 14, 6, 1);
    hbRoute(w, [[14, 7], [14, 13], [16, 13], [16, 14]]);
    hbRoute(w, [[17, 14], [20, 14]]);
    hbPlace(w, 'cutter', 20, 14, 0);
    hbRoute(w, [[21, 14], [22, 14]]);
    hbPlace(w, 'splitter', 22, 14, 0);
    // --- sand lane -> glass
    hbPlace(w, 'miner', 4, 23, 0);
    hbRoute(w, [[5, 23], [16, 23]]);
    hbPlace(w, 'furnace', 16, 23, 0);
    hbPlace(w, 'miner', 16, 25, 3);
    hbRoute(w, [[16, 24], [16, 23]]);
    // --- circuit assembler
    hbPlace(w, 'assembler', 28, 8, 0);
    hbRoute(w, [[17, 5], [28, 5], [28, 8]]);
    hbRoute(w, [[22, 13], [22, 8], [28, 8]]);
    // --- computer assembler
    hbPlace(w, 'assembler', 34, 14, 0);
    hbRoute(w, [[29, 8], [34, 8], [34, 14]]);
    hbRoute(w, [[22, 15], [22, 18], [33, 18], [33, 14], [34, 14]]);
    hbRoute(w, [[17, 23], [34, 23], [34, 14]]);
    hbRoute(w, [[35, 14], [40, 14]]);
    return w;
  } },
};

export function hsHasSolution(id) {
  return Object.prototype.hasOwnProperty.call(HS_SOLUTIONS, id);
}
