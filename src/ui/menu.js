// Modal screens: level select, victory, help / recipe book.

import { LV_LEVELS, lvGoalText, lvItemLabel } from '../levels/levels.js';
import { CST_RECIPES, CST_BUILDING, CST_TICKS_PER_SEC, cstItemDe, cstItem } from '../game/constants.js';
import { stgIsUnlocked, stgLevelRecord, stgTotalStars, stgResetAll } from './storage.js';
import { simStarInfo, simPlacedCount } from '../game/sim.js';

function menuCard() { return document.getElementById('overlay-card'); }
function menuRoot() { return document.getElementById('overlay'); }

export function menuIsOpen() { return !menuRoot().classList.contains('hidden'); }

export function menuClose() {
  menuRoot().classList.add('hidden');
  menuCard().innerHTML = '';
}

function menuOpen(html) {
  const card = menuCard();
  card.innerHTML = html;
  menuRoot().classList.remove('hidden');
  return card;
}

function menuStars(n, total) {
  let s = '';
  for (let i = 0; i < (total || 3); i++) s += i < n ? '★' : '<span class="dim">★</span>';
  return s;
}

// ------------------------------------------------------------ level select

export function menuShowLevels(app) {
  const progress = app.progress;
  const cards = LV_LEVELS.map((l) => {
    const rec = stgLevelRecord(progress, l.id);
    const unlocked = stgIsUnlocked(progress, l.id);
    const label = l.id === 21 ? 'Sandkasten' : 'Level ' + l.id;
    return (
      '<button class="level-card' + (unlocked ? '' : ' locked') + '" data-level="' + l.id + '"' +
      (unlocked ? '' : ' disabled') + '>' +
      '<div class="lc-top"><span class="lc-num">' + label + '</span><span class="lc-num">Akt ' + l.act + '</span></div>' +
      '<div class="lc-name">' + l.name + '</div>' +
      '<div class="lc-goal">' + (unlocked ? lvGoalText(l) : 'Erst das vorherige Level schaffen') + '</div>' +
      '<div class="lc-stars">' + menuStars(rec.stars) + '</div>' +
      '</button>'
    );
  }).join('');

  const card = menuOpen(
    '<h1>PIXELWORKS</h1>' +
    '<h2>' + stgTotalStars(progress) + ' von ' + (LV_LEVELS.length * 3) + ' Sternen</h2>' +
    '<div class="level-grid">' + cards + '</div>' +
    '<div class="row">' +
    '<button class="btn" id="menu-close">Zurück zum Spiel</button>' +
    '<button class="btn" id="menu-help">Hilfe &amp; Rezepte</button>' +
    '<button class="btn" id="menu-reset">Fortschritt löschen</button>' +
    '</div>'
  );

  card.querySelectorAll('.level-card').forEach((el) => {
    el.addEventListener('click', () => {
      const id = Number(el.getAttribute('data-level'));
      menuClose();
      app.loadLevel(id, true);
    });
  });
  card.querySelector('#menu-close').addEventListener('click', () => menuClose());
  card.querySelector('#menu-help').addEventListener('click', () => menuShowHelp(app));
  card.querySelector('#menu-reset').addEventListener('click', () => {
    if (window.confirm('Wirklich den gesamten Fortschritt löschen?')) {
      stgResetAll();
      app.progress = { levels: {}, lastLevel: 1 };
      menuShowLevels(app);
    }
  });
}

// ------------------------------------------------------------------- victory

export function menuShowWin(app, stars) {
  const world = app.world;
  const level = world.level;
  const info = simStarInfo(world);
  const secs = (world.winTick / CST_TICKS_PER_SEC).toFixed(1);
  const nextId = level.id + 1;
  const hasNext = nextId <= 20;

  const rows =
    '<div class="kv">' +
    '<span class="k">Ziel erreicht</span><span>nach ' + secs + ' s</span>' +
    '<span class="k">Zeitgrenze</span><span>' + (info.seconds || '—') + ' s → ' +
    (stars >= 2 ? '<span style="color:#63c76a">geschafft</span>' : '<span style="color:#e5484d">verpasst</span>') + '</span>' +
    '<span class="k">Gebäudegrenze</span><span>' + info.usedBuildings + ' / ' + (info.buildings || '—') + ' → ' +
    (stars >= 3 ? '<span style="color:#63c76a">geschafft</span>' : '<span style="color:#e5484d">verpasst</span>') + '</span>' +
    '</div>';

  const card = menuOpen(
    '<h1>Geschafft!</h1>' +
    '<h2>Level ' + level.id + ' — ' + level.name + '</h2>' +
    '<div class="stars-big">' + menuStars(stars) + '</div>' +
    rows +
    '<div class="row">' +
    (hasNext ? '<button class="btn primary" id="win-next">Nächstes Level</button>' : '') +
    '<button class="btn" id="win-again">Nochmal</button>' +
    '<button class="btn" id="win-keep">Weiterbauen</button>' +
    '<button class="btn" id="win-levels">Levelauswahl</button>' +
    '</div>'
  );

  if (hasNext) {
    card.querySelector('#win-next').addEventListener('click', () => {
      menuClose();
      app.loadLevel(nextId, true);
    });
  }
  card.querySelector('#win-again').addEventListener('click', () => {
    menuClose();
    app.loadLevel(level.id, true);
  });
  card.querySelector('#win-keep').addEventListener('click', () => menuClose());
  card.querySelector('#win-levels').addEventListener('click', () => menuShowLevels(app));
}

// ---------------------------------------------------------------------- help

const MENU_KEYS = [
  ['1 … 9, 0', 'Gebäude aus der Leiste wählen'],
  ['Ziehen', 'Band-Linie legen (Kurven entstehen automatisch)'],
  ['R / Shift+R', 'Gebäude drehen'],
  ['X oder Rechtsklick', 'Abreißen'],
  ['Q', 'Pipette — Gebäude unter dem Mauszeiger übernehmen'],
  ['Strg+Z', 'Rückgängig'],
  ['Leertaste', 'Pause'],
  ['+ / -', 'Geschwindigkeit 1× / 2× / 4×'],
  ['Mausrad', 'Zoomen auf den Mauszeiger'],
  ['Mittel-/Rechtsdrag, WASD', 'Karte verschieben'],
  ['Zwei Finger', 'Zoomen und verschieben (Touch)'],
  ['Esc', 'Menü / Levelauswahl'],
];

export function menuShowHelp(app) {
  const keys = MENU_KEYS.map((k) => '<kbd>' + k[0] + '</kbd><span>' + k[1] + '</span>').join('');
  const recipes = CST_RECIPES.map((r) => {
    const ins = [];
    for (let i = 0; i < r.insItem.length; i++) {
      ins.push(r.insCount[i] + '× ' + cstItemDe(r.insItem[i]));
    }
    if (r.fuel) ins.push('+ Kohle');
    return (
      '<div class="recipe"><div class="rm">' + CST_BUILDING[r.machine].de + ' · ' +
      (r.ticks / CST_TICKS_PER_SEC).toFixed(1) + ' s</div>' +
      ins.join(' + ') + ' → ' + r.outCount + '× ' + cstItemDe(r.outItem) + '</div>'
    );
  }).join('');

  const card = menuOpen(
    '<h1>Hilfe</h1>' +
    '<h2>Bänder stauen sich zurück — das ist der Kern des Spiels. Rote Markierung heißt „Ausgang voll“, gelbe heißt „Zutaten fehlen“.</h2>' +
    '<h3>Steuerung</h3><div class="keys">' + keys + '</div>' +
    '<h3>Rezepte</h3><div class="recipe-list">' + recipes + '</div>' +
    '<h3>Gut zu wissen</h3>' +
    '<p class="note">Ein normales Band schafft 300 Items/min, ein Schnellband 600. ' +
    'Ein Bohrer liefert 20 (dünn), 40 (mittel) oder 60 (dicht) Erz pro Minute. ' +
    'Der Verteiler gibt reihum an links, geradeaus und rechts ab — Ausgänge ohne Band werden übersprungen. ' +
    'Die Zusammenführung nimmt von hinten, links und rechts fair an.</p>' +
    '<div class="row">' +
    '<button class="btn primary" id="help-close">Schließen</button>' +
    '<button class="btn" id="help-levels">Levelauswahl</button>' +
    '</div>'
  );
  card.querySelector('#help-close').addEventListener('click', () => menuClose());
  card.querySelector('#help-levels').addEventListener('click', () => menuShowLevels(app));
}

export function menuItemLabel(name) { return lvItemLabel(name); }

export function menuGoalItemId(level) {
  if (level.goal && level.goal.item) return cstItem(level.goal.item);
  return 0;
}

export function menuBuildingsUsed(world) { return simPlacedCount(world); }
