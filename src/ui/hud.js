// DOM overlay: toolbar, goal display, live statistics, tile inspector.

import { ART_TILE } from '../art/artpack.js';
import {
  CST_BUILDING, CST_ITEM_COUNT, CST_ITEMS, cstItemDe, CST_SPEEDS, CST_TICKS_PER_SEC,
  CST_RECIPES,
} from '../game/constants.js';
import {
  simGoalProgress, simRatePerMin, simBuildingAt, simPlacedCount, simTileInfo,
} from '../game/sim.js';
import { lvGoalText } from '../levels/levels.js';

const UI_HOTKEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

export function uiCreateHud(app) {
  const hud = {
    app,
    el: {
      levelName: document.getElementById('level-name'),
      levelHint: document.getElementById('level-hint'),
      goalTitle: document.getElementById('goal-title'),
      goalFill: document.getElementById('goal-fill'),
      goalText: document.getElementById('goal-text'),
      statTime: document.getElementById('stat-time'),
      statBuildings: document.getElementById('stat-buildings'),
      statRate: document.getElementById('stat-rate'),
      toolbar: document.getElementById('toolbar'),
      inspect: document.getElementById('inspect'),
      toast: document.getElementById('toast'),
      btnPause: document.getElementById('btn-pause'),
      btnSpeed: document.getElementById('btn-speed'),
      btnUndo: document.getElementById('btn-undo'),
      btnRestart: document.getElementById('btn-restart'),
      btnLevels: document.getElementById('btn-levels'),
      btnHelp: document.getElementById('btn-help'),
    },
    toolButtons: [],
    eraseButton: null,
    toastTimer: 0,
    lastInspectKey: '',
  };
  return hud;
}

export function uiBuildToolbar(hud) {
  const app = hud.app;
  const bar = hud.el.toolbar;
  bar.innerHTML = '';
  hud.toolButtons = [];
  const tools = app.world.tools;
  for (let i = 0; i < tools.length; i++) {
    const type = tools[i];
    const def = CST_BUILDING[type];
    if (!def) continue;
    const btn = document.createElement('button');
    btn.className = 'tool';
    btn.type = 'button';
    btn.title = def.de + ' — ' + def.info;
    const key = document.createElement('span');
    key.className = 'tool-key';
    key.textContent = i < UI_HOTKEYS.length ? UI_HOTKEYS[i] : '';
    btn.appendChild(key);
    const cv = document.createElement('canvas');
    cv.width = ART_TILE;
    cv.height = ART_TILE;
    const cctx = cv.getContext('2d');
    cctx.imageSmoothingEnabled = false;
    app.art.draw(cctx, def.sprite, 0, 0, { rot: 0, frame: 0 });
    btn.appendChild(cv);
    const name = document.createElement('span');
    name.className = 'tool-name';
    name.textContent = def.de;
    btn.appendChild(name);
    btn.addEventListener('click', () => app.setTool(type));
    bar.appendChild(btn);
    hud.toolButtons.push({ type, btn });
  }
  const er = document.createElement('button');
  er.className = 'tool erase';
  er.type = 'button';
  er.title = 'Abriss — Taste X oder Rechtsklick';
  er.innerHTML = '<span class="tool-key">X</span>';
  const ic = document.createElement('canvas');
  ic.width = ART_TILE;
  ic.height = ART_TILE;
  const ictx = ic.getContext('2d');
  ictx.imageSmoothingEnabled = false;
  app.art.draw(ictx, 'ui.invalid', 0, 0, { rot: 0, frame: 0 });
  er.appendChild(ic);
  const en = document.createElement('span');
  en.className = 'tool-name';
  en.textContent = 'Abriss';
  er.appendChild(en);
  er.addEventListener('click', () => app.setMode(app.mode === 'erase' ? 'build' : 'erase'));
  bar.appendChild(er);
  hud.eraseButton = er;
  uiRefreshToolbar(hud);
}

export function uiRefreshToolbar(hud) {
  const app = hud.app;
  for (const t of hud.toolButtons) {
    const on = app.mode === 'build' && app.tool === t.type;
    t.btn.classList.toggle('selected', on);
  }
  if (hud.eraseButton) hud.eraseButton.classList.toggle('selected', app.mode === 'erase');
}

function uiFormatTime(ticks) {
  const s = Math.floor(ticks / CST_TICKS_PER_SEC);
  const m = Math.floor(s / 60);
  return m + ':' + String(s % 60).padStart(2, '0');
}

export function uiRefresh(hud) {
  const app = hud.app;
  const world = app.world;
  const el = hud.el;
  const level = world.level;

  el.levelName.textContent = level.id === 21
    ? 'Sandkasten'
    : 'Level ' + level.id + ' — ' + level.name;
  el.levelHint.textContent = level.hint;

  const p = simGoalProgress(world);
  el.goalTitle.textContent = lvGoalText(level);
  el.goalFill.style.width = (p.pct * 100).toFixed(1) + '%';
  el.goalText.textContent = p.text;

  el.statTime.textContent = uiFormatTime(world.tick);
  const budget = world.budget >= 0 ? ' / ' + world.budget : '';
  el.statBuildings.textContent = simPlacedCount(world) + budget;
  el.statRate.textContent = Math.round(simRatePerMin(world)) + '/min';

  el.btnPause.textContent = app.paused ? '▶' : '⏸';
  el.btnPause.classList.toggle('active', app.paused);
  el.btnSpeed.textContent = CST_SPEEDS[app.speedIndex] + '×';
  el.btnSpeed.classList.toggle('active', app.speedIndex > 0);
  uiRefreshToolbar(hud);
}

export function uiToast(hud, msg) {
  const el = hud.el.toast;
  el.textContent = msg;
  el.classList.add('show');
  if (hud.toastTimer) window.clearTimeout(hud.toastTimer);
  hud.toastTimer = window.setTimeout(() => el.classList.remove('show'), 1600);
}

// ---------------------------------------------------------------- inspector

function uiInvText(b) {
  if (!b.inv) return '';
  const parts = [];
  for (let i = 1; i < CST_ITEM_COUNT; i++) {
    if (b.inv[i]) parts.push(cstItemDe(i) + ' ×' + b.inv[i]);
  }
  if (b.fuel) parts.push('Kohle ×' + b.fuel);
  if (b.outCount) parts.push('→ ' + cstItemDe(b.outItem) + ' ×' + b.outCount);
  return parts.join(', ');
}

function uiBeltFill(b) {
  let n = 0;
  for (let i = 0; i < b.nslots; i++) if (b.slots[i]) n++;
  return n + '/' + b.nslots;
}

export function uiRefreshInspect(hud) {
  const app = hud.app;
  const el = hud.el.inspect;
  const info = simTileInfo(app.world, app.hoverX, app.hoverY);
  if (!info) { el.classList.remove('show'); return; }
  const key = app.hoverX + ',' + app.hoverY + ':' + (app.world.tick >> 2);
  if (key === hud.lastInspectKey) return;
  hud.lastInspectKey = key;

  const b = info.building;
  const lines = [];
  if (b) {
    const def = CST_BUILDING[b.type];
    lines.push('<b>' + def.de + '</b>' + (b.fixed ? ' (fest)' : ''));
    if (b.kind === 'transport') {
      if (b.type === 'tunnel_in') {
        lines.push(b.linkId < 0
          ? '<span class="bad">Kein Tunnelausgang in Reichweite</span>'
          : 'Tunnel aktiv, ' + b.pathLen + ' Kacheln');
      }
      lines.push('Belegt: ' + uiBeltFill(b));
    } else if (b.type === 'sink') {
      lines.push('Geliefert: ' + b.delivered);
      if (b.accept) {
        const names = Array.from(b.accept).map((i) => cstItemDe(i)).join(', ');
        lines.push('Nimmt nur: ' + names);
      }
    } else if (b.type !== 'trash' && b.type !== 'tunnel_out') {
      if (b.blocked) lines.push('<span class="bad">Blockiert — Ausgang voll</span>');
      else if (b.starved) lines.push('<span class="warn">Hungert — Zutaten fehlen</span>');
      else lines.push('<span class="ok">Läuft</span>');
      const inv = uiInvText(b);
      if (inv) lines.push(inv);
      if (b.recipeIdx >= 0) {
        const r = CST_RECIPES[b.recipeIdx];
        lines.push('Baut ' + r.de + ' (' + Math.max(0, b.timer) + ' Ticks)');
      }
    }
  } else {
    lines.push('<b>Leer</b>');
  }
  if (info.oreKind) {
    lines.push('Erz: ' + cstItemDe(uiOreItem(info.oreKind)) + ' · Dichte ' + info.oreDen);
  }
  if (info.blocked) lines.push('<span class="bad">Nicht bebaubar</span>');
  el.innerHTML = lines.join('<br>');
  el.classList.add('show');
}

const UI_ORE_ITEM_NAMES = ['none', 'iron_ore', 'copper_ore', 'coal', 'stone', 'crystal', 'none'];

function uiOreItem(kind) {
  return CST_ITEMS.indexOf(UI_ORE_ITEM_NAMES[kind] || 'none');
}

export function uiHideInspect(hud) {
  hud.el.inspect.classList.remove('show');
  hud.lastInspectKey = '';
}

export function uiFindBuildingUnder(world, x, y) {
  return simBuildingAt(world, x, y);
}
