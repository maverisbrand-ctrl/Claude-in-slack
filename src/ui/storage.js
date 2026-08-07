// localStorage progress + autosave. The only module that touches storage.

const STG_KEY = 'pixelworks.progress.v1';
const STG_SAVE_PREFIX = 'pixelworks.save.v1.';

function stgSafeGet(key) {
  try { return window.localStorage.getItem(key); } catch (e) { return null; }
}

function stgSafeSet(key, value) {
  try { window.localStorage.setItem(key, value); return true; } catch (e) { return false; }
}

function stgSafeRemove(key) {
  try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ }
}

export function stgLoadProgress() {
  const raw = stgSafeGet(STG_KEY);
  if (!raw) return { levels: {}, lastLevel: 1 };
  try {
    const p = JSON.parse(raw);
    if (!p || typeof p !== 'object') return { levels: {}, lastLevel: 1 };
    if (!p.levels) p.levels = {};
    if (!p.lastLevel) p.lastLevel = 1;
    return p;
  } catch (e) {
    return { levels: {}, lastLevel: 1 };
  }
}

export function stgSaveProgress(progress) {
  stgSafeSet(STG_KEY, JSON.stringify(progress));
}

export function stgLevelRecord(progress, id) {
  return progress.levels[id] || { stars: 0, bestTicks: 0, bestScore: 0, bestBuildings: 0 };
}

export function stgRecordResult(progress, id, stars, ticks, buildings, score) {
  const cur = stgLevelRecord(progress, id);
  const rec = {
    stars: Math.max(cur.stars, stars),
    bestTicks: cur.bestTicks && ticks ? Math.min(cur.bestTicks, ticks) : (ticks || cur.bestTicks),
    bestBuildings: cur.bestBuildings && buildings
      ? Math.min(cur.bestBuildings, buildings) : (buildings || cur.bestBuildings),
    bestScore: Math.max(cur.bestScore || 0, score || 0),
  };
  progress.levels[id] = rec;
  stgSaveProgress(progress);
  return rec;
}

// A level is playable when the previous one has at least one star.
export function stgIsUnlocked(progress, id) {
  if (id <= 1) return true;
  if (id >= 21) return stgLevelRecord(progress, 4).stars > 0; // sandbox after act I
  return stgLevelRecord(progress, id - 1).stars > 0;
}

export function stgTotalStars(progress) {
  let n = 0;
  for (const k of Object.keys(progress.levels)) n += progress.levels[k].stars || 0;
  return n;
}

export function stgSaveGame(id, data) {
  stgSafeSet(STG_SAVE_PREFIX + id, JSON.stringify(data));
}

export function stgLoadGame(id) {
  const raw = stgSafeGet(STG_SAVE_PREFIX + id);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}

export function stgClearGame(id) {
  stgSafeRemove(STG_SAVE_PREFIX + id);
}

export function stgResetAll() {
  stgSafeRemove(STG_KEY);
  for (let i = 1; i <= 21; i++) stgClearGame(i);
}
