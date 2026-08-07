// PIXELWORKS — UI overlays, 32x32, transparent background.
// These sit on top of the world, so they are high contrast and outlined.

import {
  ART_RGBA, artPx, artRect, artFrameRect, artHLine, artVLine, artLine,
  artDisc, artPoly, artOutline,
} from './pixel-buffer.js';

const artPU = ART_RGBA;

export function artDrawUi(buf, kind, dir) {
  if (kind === 'select') artUiSelect(buf);
  else if (kind === 'valid') artUiValid(buf);
  else if (kind === 'invalid') artUiInvalid(buf);
  else if (kind === 'arrow') artUiArrow(buf, dir);
  else if (kind === 'lock') artUiLock(buf);
  else if (kind === 'star') artUiStar(buf);
  else artRect(buf, 8, 8, 16, 16, artPU.uiBad);
  artOutline(buf, artPU.shadow);
}

function artCorners(buf, len, c) {
  const pts = [[0, 0, 1, 1], [31, 0, -1, 1], [0, 31, 1, -1], [31, 31, -1, -1]];
  for (const [x, y, sx, sy] of pts) {
    for (let i = 0; i < len; i++) {
      artPx(buf, x + sx * i, y, c);
      artPx(buf, x, y + sy * i, c);
      artPx(buf, x + sx * i, y + sy, c);
      artPx(buf, x + sx, y + sy * i, c);
    }
  }
}

function artUiSelect(buf) {
  artCorners(buf, 8, artPU.uiSelect);
  // faint inner tick marks so the cursor reads even over bright terrain
  artHLine(buf, 14, 17, 0, artPU.uiSelect);
  artHLine(buf, 14, 17, 31, artPU.uiSelect);
  artVLine(buf, 0, 14, 17, artPU.uiSelect);
  artVLine(buf, 31, 14, 17, artPU.uiSelect);
}

function artUiValid(buf) {
  // frame + corner ticks; only a light dot grid inside so the building below
  // stays visible through the overlay
  artFrameRect(buf, 0, 0, 32, 32, artPU.uiGood);
  artFrameRect(buf, 1, 1, 30, 30, artPU.uiGood);
  for (let y = 3; y < 30; y += 4) for (let x = 3; x < 30; x += 4) artPx(buf, x, y, artPU.uiGood);
  // check mark
  artLine(buf, 10, 17, 14, 21, artPU.white);
  artLine(buf, 11, 17, 15, 21, artPU.white);
  artLine(buf, 14, 21, 22, 11, artPU.white);
  artLine(buf, 15, 21, 23, 11, artPU.white);
  artLine(buf, 10, 18, 14, 22, artPU.uiGood);
  artLine(buf, 14, 22, 22, 12, artPU.uiGood);
}

function artUiInvalid(buf) {
  artFrameRect(buf, 0, 0, 32, 32, artPU.uiBad);
  artFrameRect(buf, 1, 1, 30, 30, artPU.uiBad);
  // sparse diagonal hatch (must not hide what is underneath)
  for (let y = 2; y < 30; y++) {
    for (let x = 2; x < 30; x++) if ((x + y) % 7 === 0) artPx(buf, x, y, artPU.uiBad);
  }
  artLine(buf, 10, 10, 21, 21, artPU.white);
  artLine(buf, 11, 10, 22, 21, artPU.white);
  artLine(buf, 21, 10, 10, 21, artPU.white);
  artLine(buf, 22, 10, 11, 21, artPU.white);
}

function artUiArrow(buf, dir) {
  const pts = [[6, 12], [18, 12], [18, 7], [27, 16], [18, 25], [18, 20], [6, 20]];
  const rot = (p) => {
    const [x, y] = p;
    switch (dir & 3) {
      case 0: return [x, y];
      case 1: return [31 - y, x];
      case 2: return [31 - x, 31 - y];
      default: return [y, 31 - x];
    }
  };
  artPoly(buf, pts.map(rot), artPU.uiSelect);
  artPoly(buf, [[6, 12], [18, 12], [18, 14], [6, 14]].map(rot), artPU.white);
  artPoly(buf, [[19, 9], [24, 14], [21, 14], [19, 12]].map(rot), artPU.white);
}

function artUiLock(buf) {
  // shackle
  for (let a = Math.PI; a <= Math.PI * 2; a += 0.08) {
    const x = 16 + Math.cos(a) * 6, y = 14 + Math.sin(a) * 6;
    artPx(buf, x, y, artPU.metalLite);
    artPx(buf, x + 1, y, artPU.metalMid);
  }
  artRect(buf, 9, 14, 3, 3, artPU.metalLite);
  artRect(buf, 21, 14, 3, 3, artPU.metalMid);
  // body
  artRect(buf, 7, 15, 18, 13, artPU.brassMid);
  artHLine(buf, 7, 24, 15, artPU.brassLite);
  artVLine(buf, 7, 15, 27, artPU.brassLite);
  artHLine(buf, 7, 24, 27, artPU.brassDark);
  artVLine(buf, 24, 15, 27, artPU.brassDark);
  artDisc(buf, 16, 20, 2.4, artPU.shadow);
  artRect(buf, 15, 20, 2, 5, artPU.shadow);
}

function artUiStar(buf) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * (Math.PI / 5);
    const r = i % 2 === 0 ? 14 : 6;
    pts.push([16 + Math.cos(a) * r, 16 + Math.sin(a) * r]);
  }
  artPoly(buf, pts, artPU.brassMid);
  const inner = pts.map(([x, y]) => [16 + (x - 16) * 0.72, 16 + (y - 16) * 0.72]);
  artPoly(buf, inner, artPU.brassLite);
  artPoly(buf, [[16, 4], [20, 14], [16, 16], [12, 14]], artPU.uiSelect);
  artPx(buf, 15, 9, artPU.white);
  artPx(buf, 16, 8, artPU.white);
  // bottom half slightly darker (light from top-left)
  for (let y = 18; y < 30; y++) {
    for (let x = 2; x < 30; x++) {
      if (buf.data[y * 32 + x] === artPU.brassLite && ((x + y) & 1) === 0) artPx(buf, x, y, artPU.brassMid);
    }
  }
}
