// PIXELWORKS — entry point: boots the art pack, owns the app state and runs
// the fixed-timestep loop (accumulator, max 5 catch-up ticks, interpolated
// rendering).

import { createArtPack } from './art/artpack.js';
import { CST_TICK_MS, CST_MAX_CATCHUP_TICKS, CST_SPEEDS } from './game/constants.js';
import {
  simCreateWorld, simTick, simStars, simPlacedCount, simPlace, simRemoveAt,
  simEnsureTopology,
} from './game/sim.js';
import { savSerializeWorld, savDeserializeWorld, SAV_VERSION } from './game/serialize.js';
import { lvGetLevel, LV_LEVELS } from './levels/levels.js';
import { camCreate, camFitMap, camClamp } from './game/camera.js';
import { rndrCreate, rndrResize, rndrDraw, rndrInvalidateTerrain } from './game/render.js';
import {
  inpCreate, inpKeyDown, inpKeyUp, inpUpdate, inpUndo, inpUpdateGhosts,
} from './game/input.js';
import {
  uiCreateHud, uiBuildToolbar, uiRefresh, uiToast, uiRefreshInspect,
} from './ui/hud.js';
import {
  menuShowLevels, menuShowWin, menuShowHelp, menuClose, menuIsOpen,
} from './ui/menu.js';
import {
  stgLoadProgress, stgSaveProgress, stgRecordResult, stgSaveGame, stgLoadGame,
  stgClearGame,
} from './ui/storage.js';

const MAIN_AUTOSAVE_MS = 5000;

function mainBoot() {
  const canvas = document.getElementById('canvas');
  const art = createArtPack();

  const app = {
    art,
    canvas,
    cam: camCreate(),
    view: { w: 1, h: 1 },
    world: null,
    renderer: null,
    hud: null,
    input: null,
    progress: stgLoadProgress(),
    tool: null,
    rot: 0,
    mode: 'build',
    ghosts: [],
    undoStack: [],
    hoverX: -1,
    hoverY: -1,
    paused: false,
    speedIndex: 0,
    accum: 0,
    alpha: 0,
    lastFrameMs: 0,
    frameDtMs: 16,
    frameNo: 0,
    autosaveAt: 0,
    winShown: false,
  };

  app.renderer = rndrCreate(canvas, art);
  app.hud = uiCreateHud(app);

  app.toast = (msg) => uiToast(app.hud, msg);
  // keep belt curves / tunnel links correct even while the game is paused
  app.notify = () => { simEnsureTopology(app.world); uiRefresh(app.hud); };

  app.setTool = (type) => {
    if (!app.world.toolSet.has(type)) { app.toast('In diesem Level gesperrt'); return; }
    app.tool = type;
    app.mode = 'build';
    if (app.input) inpUpdateGhosts(app.input);
    app.notify();
  };

  app.selectToolIndex = (i) => {
    const tools = app.world.tools;
    if (i < 0 || i >= tools.length) return;
    app.setTool(tools[i]);
  };

  app.setMode = (m) => {
    app.mode = m;
    if (app.input) inpUpdateGhosts(app.input);
    app.notify();
  };

  app.setPaused = (v) => { app.paused = !!v; app.notify(); };

  app.cycleSpeed = (d) => {
    app.speedIndex = Math.max(0, Math.min(CST_SPEEDS.length - 1, app.speedIndex + d));
    app.paused = false;
    app.notify();
  };

  app.toggleMenu = () => {
    if (menuIsOpen()) menuClose();
    else menuShowLevels(app);
  };

  app.loadLevel = (id, fresh) => mainLoadLevel(app, id, fresh);
  app.restart = () => { stgClearGame(app.world.level.id); mainLoadLevel(app, app.world.level.id, true); };

  app.input = inpCreate(app, canvas);

  mainWireButtons(app);
  mainWireKeys(app);
  window.addEventListener('resize', () => mainResize(app));

  mainResize(app);
  const start = app.progress.lastLevel && lvGetLevel(app.progress.lastLevel) ? app.progress.lastLevel : 1;
  mainLoadLevel(app, start, false);

  window.PIXELWORKS = {
    app,
    place: (type, x, y, rot) => simPlace(app.world, type, x, y, rot, {}),
    remove: (x, y) => simRemoveAt(app.world, x, y),
    tick: (n) => { for (let i = 0; i < n; i++) simTick(app.world); },
    state: () => ({
      level: app.world.level.id,
      tick: app.world.tick,
      won: app.world.won,
      delivered: app.world.totalDelivered,
      buildings: simPlacedCount(app.world),
    }),
    levels: LV_LEVELS.map((l) => l.id),
    // tile centre in CSS pixels — used by the headless browser check
    screenOf: (tx, ty) => ({
      x: ((tx + 0.5) * 32 - app.cam.x) * app.cam.zoom,
      y: ((ty + 0.5) * 32 - app.cam.y) * app.cam.zoom,
    }),
  };

  app.lastFrameMs = performance.now();
  window.requestAnimationFrame((t) => mainFrame(app, t));
}

function mainResize(app) {
  if (rndrResize(app.renderer)) {
    app.view.w = app.renderer.cssW;
    app.view.h = app.renderer.cssH;
    if (app.world) camClamp(app.cam, app.world, app.view.w, app.view.h);
  }
}

function mainLoadLevel(app, id, fresh) {
  const level = lvGetLevel(id);
  if (!level) return;
  let world = null;
  if (!fresh) {
    const data = stgLoadGame(id);
    if (data && data.v === SAV_VERSION) {
      try { world = savDeserializeWorld(data, level); } catch (e) { world = null; }
    }
  } else {
    stgClearGame(id);
  }
  if (!world) world = simCreateWorld(level);

  app.world = world;
  app.undoStack = [];
  app.ghosts.length = 0;
  app.winShown = world.won;
  app.accum = 0;
  app.paused = false;
  app.speedIndex = 0;
  app.mode = 'build';
  app.rot = 0;
  app.tool = world.tools.length ? world.tools[0] : null;
  app.autosaveAt = performance.now() + MAIN_AUTOSAVE_MS;

  rndrInvalidateTerrain(app.renderer);
  mainResize(app);
  camFitMap(app.cam, world, app.view.w, app.view.h);
  camClamp(app.cam, world, app.view.w, app.view.h);

  uiBuildToolbar(app.hud);
  uiRefresh(app.hud);

  app.progress.lastLevel = id;
  stgSaveProgress(app.progress);
}

function mainHandleWin(app) {
  if (app.winShown) return;
  app.winShown = true;
  const world = app.world;
  const stars = simStars(world);
  stgRecordResult(app.progress, world.level.id, stars, world.winTick, simPlacedCount(world), world.score);
  menuShowWin(app, stars);
}

function mainWireButtons(app) {
  document.getElementById('btn-pause').addEventListener('click', () => app.setPaused(!app.paused));
  document.getElementById('btn-speed').addEventListener('click', () => {
    app.speedIndex = (app.speedIndex + 1) % CST_SPEEDS.length;
    app.paused = false;
    app.notify();
  });
  document.getElementById('btn-undo').addEventListener('click', () => inpUndo(app));
  document.getElementById('btn-restart').addEventListener('click', () => {
    if (window.confirm('Level wirklich neu starten? Alle Gebäude gehen verloren.')) app.restart();
  });
  document.getElementById('btn-levels').addEventListener('click', () => app.toggleMenu());
  document.getElementById('btn-help').addEventListener('click', () => menuShowHelp(app));
}

function mainWireKeys(app) {
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (menuIsOpen()) {
      if (e.key === 'Escape') { menuClose(); e.preventDefault(); }
      return;
    }
    inpKeyDown(app.input, e);
  });
  window.addEventListener('keyup', (e) => inpKeyUp(app.input, e));
  window.addEventListener('blur', () => app.input.keys.clear());
}

function mainFrame(app, nowMs) {
  window.requestAnimationFrame((t) => mainFrame(app, t));
  let dt = nowMs - app.lastFrameMs;
  app.lastFrameMs = nowMs;
  if (!(dt >= 0)) dt = 16;
  if (dt > 250) dt = 250;
  app.frameDtMs = dt;
  app.frameNo++;

  inpUpdate(app.input, dt);

  const running = !app.paused && !menuIsOpen() && app.world;
  if (running) {
    app.accum += dt * CST_SPEEDS[app.speedIndex];
    let n = 0;
    while (app.accum >= CST_TICK_MS && n < CST_MAX_CATCHUP_TICKS) {
      simTick(app.world);
      app.accum -= CST_TICK_MS;
      n++;
      if (app.world.won && !app.winShown) { mainHandleWin(app); break; }
    }
    if (app.accum > CST_TICK_MS * CST_MAX_CATCHUP_TICKS) app.accum = CST_TICK_MS;
    app.alpha = Math.max(0, Math.min(1, app.accum / CST_TICK_MS));
  }

  mainResize(app);
  if (app.world) rndrDraw(app.renderer, app);

  if (app.frameNo % 6 === 0) {
    uiRefresh(app.hud);
    uiRefreshInspect(app.hud);
  }

  if (app.world && nowMs >= app.autosaveAt) {
    app.autosaveAt = nowMs + MAIN_AUTOSAVE_MS;
    try { stgSaveGame(app.world.level.id, savSerializeWorld(app.world)); } catch (e) { /* quota */ }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mainBoot);
} else {
  mainBoot();
}
