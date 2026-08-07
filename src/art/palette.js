// PIXELWORKS — art palette.
// One coherent 48-colour industrial palette. Every pixel drawn by the art pack
// comes from this table; nothing is blended or gradient-filled at runtime.
//
// Design rules encoded here:
//   * Terrain is desaturated and mid-dark so that items and running machines
//     (warm metal + ember) pop out against it.
//   * Every material has a dark / mid / light triad: dark = outline-ish shadow,
//     mid = body, light = top-left lit edge (light source is top-left).
//   * `shadow` is the single 1px outline colour used everywhere.
//
// Colour budget: 48 entries, see ART_PALETTE_GROUPS for the documented grouping.

export const ART_PALETTE = {
  // --- neutral -------------------------------------------------------------
  shadow: '#0a0b0f', // universal 1px outline / deepest shade
  white: '#f2f4f8', // UI text, hottest sparkle core

  // --- grass (also doubles as circuit-board green) --------------------------
  grassDark: '#33502f',
  grassMid: '#416538',
  grassLite: '#517a45',

  // --- dirt ----------------------------------------------------------------
  dirtDark: '#43301f',
  dirtMid: '#5e452e',
  dirtLite: '#7b5b3c',

  // --- sand ----------------------------------------------------------------
  sandDark: '#8a6f3d',
  sandMid: '#b09659',
  sandLite: '#cfb87d',

  // --- stone ---------------------------------------------------------------
  stoneDark: '#3f414a',
  stoneMid: '#575a66',
  stoneLite: '#757988',

  // --- water ---------------------------------------------------------------
  waterDark: '#163353',
  waterMid: '#244d74',
  waterLite: '#3d7ba5',

  // --- iron ore / raw iron -------------------------------------------------
  ironDark: '#67757f',
  ironMid: '#8c99a5',
  ironLite: '#b9c5ce',

  // --- copper --------------------------------------------------------------
  copperDark: '#7a3d1e',
  copperMid: '#b96a30',
  copperLite: '#dda05c',

  // --- coal ----------------------------------------------------------------
  coalDark: '#141419',
  coalMid: '#24242c',

  // --- crystal -------------------------------------------------------------
  crystalMid: '#4fc3d4',
  crystalLite: '#a9f0f7',

  // --- oil -----------------------------------------------------------------
  oilMid: '#3a2b4c',

  // --- machine metal -------------------------------------------------------
  metalDark: '#2b2e36',
  metalMid: '#474c58',
  metalLite: '#6b7280',
  metalHi: '#99a1b0',
  rust: '#8a4a25', // warm machine accent stripe

  // --- brass (gear teeth, trims, direction markers) -------------------------
  brassDark: '#7a5a1f',
  brassMid: '#b3862f',
  brassLite: '#e6c25a',

  // --- belts ---------------------------------------------------------------
  beltDark: '#22232a',
  beltMid: '#34363f',
  beltLite: '#50535e', // moving chevrons on the normal belt
  fastMid: '#2b4a7d', // fast belt body tint
  fastLite: '#4f79b8', // fast belt chevrons

  // --- fire / energy -------------------------------------------------------
  emberMid: '#d4541b',
  emberLite: '#ff9a3c',
  emberHot: '#ffe2a8',

  // --- UI ------------------------------------------------------------------
  uiGood: '#5ad46b',
  uiBad: '#e04b3c',
  uiSelect: '#ffd94a',
  uiInfo: '#58a8ff',
};

// Documentation / preview grouping (purely informative).
export const ART_PALETTE_GROUPS = [
  ['neutral', ['shadow', 'white']],
  ['grass', ['grassDark', 'grassMid', 'grassLite']],
  ['dirt', ['dirtDark', 'dirtMid', 'dirtLite']],
  ['sand', ['sandDark', 'sandMid', 'sandLite']],
  ['stone', ['stoneDark', 'stoneMid', 'stoneLite']],
  ['water', ['waterDark', 'waterMid', 'waterLite']],
  ['iron', ['ironDark', 'ironMid', 'ironLite']],
  ['copper', ['copperDark', 'copperMid', 'copperLite']],
  ['coal', ['coalDark', 'coalMid']],
  ['crystal', ['crystalMid', 'crystalLite']],
  ['oil', ['oilMid']],
  ['metal', ['metalDark', 'metalMid', 'metalLite', 'metalHi', 'rust']],
  ['brass', ['brassDark', 'brassMid', 'brassLite']],
  ['belt', ['beltDark', 'beltMid', 'beltLite', 'fastMid', 'fastLite']],
  ['fire', ['emberMid', 'emberLite', 'emberHot']],
  ['ui', ['uiGood', 'uiBad', 'uiSelect', 'uiInfo']],
];

// Cold/dark partner for every colour — used to render the `.idle` variant of a
// building without leaving the palette. Hot colours collapse to dead grey so a
// stopped machine reads as "no fire, no power" at a glance.
export const ART_DIM_MAP = {
  shadow: 'shadow',
  white: 'metalLite',
  grassDark: 'shadow',
  grassMid: 'grassDark',
  grassLite: 'grassMid',
  dirtDark: 'shadow',
  dirtMid: 'dirtDark',
  dirtLite: 'dirtMid',
  sandDark: 'dirtDark',
  sandMid: 'sandDark',
  sandLite: 'dirtLite',
  stoneDark: 'shadow',
  stoneMid: 'stoneDark',
  stoneLite: 'stoneMid',
  waterDark: 'shadow',
  waterMid: 'waterDark',
  waterLite: 'waterMid',
  ironDark: 'metalDark',
  ironMid: 'metalMid',
  ironLite: 'metalLite',
  copperDark: 'coalMid',
  copperMid: 'copperDark',
  copperLite: 'rust',
  coalDark: 'coalDark',
  coalMid: 'coalDark',
  crystalMid: 'waterDark',
  crystalLite: 'waterMid',
  oilMid: 'coalDark',
  metalDark: 'coalDark',
  metalMid: 'metalDark',
  metalLite: 'metalMid',
  metalHi: 'metalLite',
  rust: 'coalMid',
  brassDark: 'coalMid',
  brassMid: 'brassDark',
  brassLite: 'brassMid',
  beltDark: 'coalDark',
  beltMid: 'beltDark',
  beltLite: 'beltMid',
  fastMid: 'oilDark',
  fastLite: 'fastMid',
  emberMid: 'coalMid',
  emberLite: 'metalDark',
  emberHot: 'metalMid',
  uiGood: 'grassDark',
  uiBad: 'copperDark',
  uiSelect: 'brassDark',
  uiInfo: 'waterMid',
};

export const ART_PALETTE_SIZE = Object.keys(ART_PALETTE).length;
