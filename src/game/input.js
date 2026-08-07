// Mouse / touch / keyboard input. Translates gestures into simulation commands.
//
// Gestures
//   left drag           build (belts follow the drag as a line / L)
//   right or middle drag pan   ·  right click (no move) demolish
//   wheel               zoom at cursor
//   one finger          build   ·  two fingers  pinch zoom + pan
//   WASD / arrows       pan     ·  see inpHandleKey for the rest

import { ART_TILE } from '../art/artpack.js';
import {
  simCanPlace, simPlace, simRemoveAt, simBuildingAt, simCaptureTile, simRestoreTile,
} from './sim.js';
import { cstIsTransport, CST_DIR_DX, CST_DIR_DY } from './constants.js';
import { camZoomAt, camClamp, camTileAtScreen } from './camera.js';

const INP_PAN_SPEED = 900; // css px per second at zoom 1

export function inpCreate(app, canvas) {
  const inp = {
    app,
    canvas,
    pointers: new Map(),
    keys: new Set(),
    dragging: false,
    dragKind: null,       // 'build' | 'erase' | 'pan'
    path: [],
    panLastX: 0,
    panLastY: 0,
    pinchDist: 0,
    moved: false,
    downButton: 0,
    downTile: null,
  };
  inpAttach(inp);
  return inp;
}

function inpLocal(inp, e) {
  const rect = inp.canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function inpTileAt(inp, sx, sy) {
  return camTileAtScreen(inp.app.cam, sx, sy);
}

// --- path building ---------------------------------------------------------

function inpPathIndexOf(path, x, y) {
  for (let i = path.length - 1; i >= 0; i--) {
    if (path[i][0] === x && path[i][1] === y) return i;
  }
  return -1;
}

function inpAppendPath(path, x, y) {
  if (!path.length) { path.push([x, y]); return; }
  const last = path[path.length - 1];
  if (last[0] === x && last[1] === y) return;
  const hit = inpPathIndexOf(path, x, y);
  if (hit >= 0) { path.length = hit + 1; return; }
  let cx = last[0];
  let cy = last[1];
  const dx = x - cx;
  const dy = y - cy;
  if (Math.abs(dx) >= Math.abs(dy)) {
    while (cx !== x) { cx += Math.sign(dx); path.push([cx, cy]); }
    while (cy !== y) { cy += Math.sign(dy); path.push([cx, cy]); }
  } else {
    while (cy !== y) { cy += Math.sign(dy); path.push([cx, cy]); }
    while (cx !== x) { cx += Math.sign(dx); path.push([cx, cy]); }
  }
}

function inpDirBetween(a, b) {
  if (b[0] > a[0]) return 0;
  if (b[1] > a[1]) return 1;
  if (b[0] < a[0]) return 2;
  return 3;
}

// Turn the current drag path into ghost previews.
export function inpUpdateGhosts(inp) {
  const app = inp.app;
  const ghosts = app.ghosts;
  ghosts.length = 0;
  if (app.mode === 'erase') {
    const tiles = inp.dragging ? inp.path : (app.hoverX >= 0 ? [[app.hoverX, app.hoverY]] : []);
    for (const t of tiles) {
      const b = simBuildingAt(app.world, t[0], t[1]);
      ghosts.push({ x: t[0], y: t[1], type: null, rot: 0, ok: !!b && !b.fixed });
    }
    return;
  }
  if (!app.tool) return;
  const type = app.tool;
  const linear = type === 'belt' || type === 'belt_fast';
  const tiles = inp.dragging ? inp.path : (app.hoverX >= 0 ? [[app.hoverX, app.hoverY]] : []);
  const multi = tiles.length > 1;
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    let rot = app.rot;
    if (linear && multi) {
      rot = i < tiles.length - 1
        ? inpDirBetween(t, tiles[i + 1])
        : inpDirBetween(tiles[i - 1], t);
    }
    // A long drag must never bulldoze a machine you spent time placing —
    // it flows around it. A deliberate single click still replaces.
    const existing = simBuildingAt(app.world, t[0], t[1]);
    if (multi && existing && existing.kind !== 'transport') {
      ghosts.push({ x: t[0], y: t[1], type: null, rot, ok: false, skip: true });
      continue;
    }
    const ok = simCanPlace(app.world, type, t[0], t[1], {}).ok;
    ghosts.push({ x: t[0], y: t[1], type, rot, ok });
  }
}

// --- commit ---------------------------------------------------------------

function inpCommitBuild(inp) {
  const app = inp.app;
  inpUpdateGhosts(inp);
  const batch = [];
  let placed = 0;
  let lastReason = '';
  for (const g of app.ghosts) {
    if (!g.type) continue;
    const before = simCaptureTile(app.world, g.x, g.y);
    if (before.type === g.type && before.rot === g.rot) continue;
    const check = simCanPlace(app.world, g.type, g.x, g.y, {});
    if (!check.ok) { lastReason = check.reason; continue; }
    const id = simPlace(app.world, g.type, g.x, g.y, g.rot, {});
    if (id >= 0) { batch.push(before); placed++; }
  }
  if (batch.length) inpPushUndo(app, batch);
  if (!placed && lastReason) app.toast(lastReason);
  app.notify();
}

function inpCommitErase(inp) {
  const app = inp.app;
  const batch = [];
  const tiles = inp.path.length ? inp.path : [];
  for (const t of tiles) {
    const b = simBuildingAt(app.world, t[0], t[1]);
    if (!b || b.fixed) continue;
    const before = simCaptureTile(app.world, t[0], t[1]);
    if (simRemoveAt(app.world, t[0], t[1])) batch.push(before);
  }
  if (batch.length) inpPushUndo(app, batch);
  app.notify();
}

export function inpPushUndo(app, batch) {
  app.undoStack.push(batch);
  if (app.undoStack.length > 120) app.undoStack.shift();
}

export function inpUndo(app) {
  const batch = app.undoStack.pop();
  if (!batch) { app.toast('Nichts zum Rückgängigmachen'); return; }
  for (let i = batch.length - 1; i >= 0; i--) simRestoreTile(app.world, batch[i]);
  app.notify();
}

// --- pointer handling ------------------------------------------------------

function inpAttach(inp) {
  const canvas = inp.canvas;
  const app = inp.app;

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const p = inpLocal(inp, e);
    inp.pointers.set(e.pointerId, { x: p.x, y: p.y, sx: p.x, sy: p.y });
    if (inp.pointers.size === 2) {
      inpCancelDrag(inp);
      const pts = Array.from(inp.pointers.values());
      inp.dragKind = 'pinch';
      inp.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      inp.panLastX = (pts[0].x + pts[1].x) / 2;
      inp.panLastY = (pts[0].y + pts[1].y) / 2;
      return;
    }
    if (inp.pointers.size > 2) return;
    inp.moved = false;
    inp.downButton = e.button;
    const t = inpTileAt(inp, p.x, p.y);
    inp.downTile = t;
    if (e.button === 1 || e.button === 2) {
      inp.dragKind = 'pan';
      inp.panLastX = p.x;
      inp.panLastY = p.y;
      return;
    }
    if (app.mode === 'erase') {
      inp.dragKind = 'erase';
      inp.dragging = true;
      inp.path = [[t.x, t.y]];
    } else if (app.tool) {
      inp.dragKind = 'build';
      inp.dragging = true;
      inp.path = [[t.x, t.y]];
    } else {
      inp.dragKind = 'pan';
      inp.panLastX = p.x;
      inp.panLastY = p.y;
    }
    inpUpdateGhosts(inp);
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = inpLocal(inp, e);
    const rec = inp.pointers.get(e.pointerId);
    if (rec) { rec.x = p.x; rec.y = p.y; }
    const t = inpTileAt(inp, p.x, p.y);
    app.hoverX = t.x;
    app.hoverY = t.y;

    if (inp.dragKind === 'pinch' && inp.pointers.size === 2) {
      const pts = Array.from(inp.pointers.values());
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mx = (pts[0].x + pts[1].x) / 2;
      const my = (pts[0].y + pts[1].y) / 2;
      if (inp.pinchDist > 4) camZoomAt(app.cam, d / inp.pinchDist, mx, my);
      app.cam.x -= (mx - inp.panLastX) / app.cam.zoom;
      app.cam.y -= (my - inp.panLastY) / app.cam.zoom;
      inp.pinchDist = d;
      inp.panLastX = mx;
      inp.panLastY = my;
      camClamp(app.cam, app.world, app.view.w, app.view.h);
      return;
    }
    if (!rec) { inpUpdateGhosts(inp); return; }
    if (Math.abs(p.x - rec.sx) > 3 || Math.abs(p.y - rec.sy) > 3) inp.moved = true;

    if (inp.dragKind === 'pan') {
      app.cam.x -= (p.x - inp.panLastX) / app.cam.zoom;
      app.cam.y -= (p.y - inp.panLastY) / app.cam.zoom;
      inp.panLastX = p.x;
      inp.panLastY = p.y;
      camClamp(app.cam, app.world, app.view.w, app.view.h);
      return;
    }
    if (inp.dragging) {
      inpAppendPath(inp.path, t.x, t.y);
    }
    inpUpdateGhosts(inp);
  });

  const finish = (e) => {
    const rec = inp.pointers.get(e.pointerId);
    inp.pointers.delete(e.pointerId);
    if (inp.dragKind === 'pinch') {
      if (inp.pointers.size < 2) inp.dragKind = null;
      return;
    }
    if (!rec) return;
    if (inp.dragKind === 'build') inpCommitBuild(inp);
    else if (inp.dragKind === 'erase') inpCommitErase(inp);
    else if (inp.dragKind === 'pan' && !inp.moved && inp.downButton === 2 && inp.downTile) {
      const before = simCaptureTile(app.world, inp.downTile.x, inp.downTile.y);
      if (simRemoveAt(app.world, inp.downTile.x, inp.downTile.y)) {
        inpPushUndo(app, [before]);
        app.notify();
      }
    }
    inp.dragging = false;
    inp.dragKind = null;
    inp.path = [];
    inpUpdateGhosts(inp);
  };

  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', (e) => {
    inp.pointers.delete(e.pointerId);
    inpCancelDrag(inp);
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = inpLocal(inp, e);
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    camZoomAt(app.cam, factor, p.x, p.y);
    camClamp(app.cam, app.world, app.view.w, app.view.h);
  }, { passive: false });
}

function inpCancelDrag(inp) {
  inp.dragging = false;
  inp.dragKind = null;
  inp.path = [];
  inp.app.ghosts.length = 0;
}

// --- keyboard --------------------------------------------------------------

export function inpKeyDown(inp, e) {
  const app = inp.app;
  const k = e.key;
  const lower = typeof k === 'string' ? k.toLowerCase() : '';
  if ((e.ctrlKey || e.metaKey) && lower === 'z') {
    e.preventDefault();
    inpUndo(app);
    return true;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (k >= '1' && k <= '9') {
    app.selectToolIndex(Number(k) - 1);
    return true;
  }
  if (k === '0') { app.selectToolIndex(9); return true; }
  switch (lower) {
    case 'r':
      app.rot = (app.rot + (e.shiftKey ? 3 : 1)) & 3;
      inpUpdateGhosts(inp);
      app.notify();
      return true;
    case 'x':
      app.setMode(app.mode === 'erase' ? 'build' : 'erase');
      return true;
    case 'q': {
      const b = simBuildingAt(app.world, app.hoverX, app.hoverY);
      if (b) {
        app.setTool(b.type);
        app.rot = b.rot;
        app.toast('Pipette: ' + b.type);
      }
      return true;
    }
    case 'escape':
      app.toggleMenu();
      return true;
    case ' ':
      e.preventDefault();
      app.setPaused(!app.paused);
      return true;
    case '+':
    case '=':
      app.cycleSpeed(1);
      return true;
    case '-':
      app.cycleSpeed(-1);
      return true;
    case 'w': case 'a': case 's': case 'd':
    case 'arrowup': case 'arrowdown': case 'arrowleft': case 'arrowright':
      inp.keys.add(lower);
      return true;
    default:
      return false;
  }
}

export function inpKeyUp(inp, e) {
  const lower = typeof e.key === 'string' ? e.key.toLowerCase() : '';
  inp.keys.delete(lower);
}

export function inpUpdate(inp, dtMs) {
  const app = inp.app;
  const keys = inp.keys;
  if (!keys.size) return;
  const d = (INP_PAN_SPEED * dtMs) / 1000 / app.cam.zoom;
  if (keys.has('w') || keys.has('arrowup')) app.cam.y -= d;
  if (keys.has('s') || keys.has('arrowdown')) app.cam.y += d;
  if (keys.has('a') || keys.has('arrowleft')) app.cam.x -= d;
  if (keys.has('d') || keys.has('arrowright')) app.cam.x += d;
  camClamp(app.cam, app.world, app.view.w, app.view.h);
}

// Small helper used by the HUD: where does this building output to?
export function inpOutputTile(b) {
  return { x: b.x + CST_DIR_DX[b.rot], y: b.y + CST_DIR_DY[b.rot] };
}

export function inpIsLinearTool(type) {
  return cstIsTransport(type) && type !== 'tunnel_in';
}

export const INP_TILE = ART_TILE;
