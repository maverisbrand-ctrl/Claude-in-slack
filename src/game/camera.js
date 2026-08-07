// Camera: world pixels <-> screen (CSS) pixels. No DOM access.

import { ART_TILE } from '../art/artpack.js';

export const CAM_MIN_ZOOM = 0.35;
export const CAM_MAX_ZOOM = 3.5;

export function camCreate() {
  return { x: 0, y: 0, zoom: 1 };
}

export function camScreenToWorldX(cam, sx) { return sx / cam.zoom + cam.x; }
export function camScreenToWorldY(cam, sy) { return sy / cam.zoom + cam.y; }
export function camWorldToScreenX(cam, wx) { return (wx - cam.x) * cam.zoom; }
export function camWorldToScreenY(cam, wy) { return (wy - cam.y) * cam.zoom; }

export function camTileAtScreen(cam, sx, sy) {
  return {
    x: Math.floor(camScreenToWorldX(cam, sx) / ART_TILE),
    y: Math.floor(camScreenToWorldY(cam, sy) / ART_TILE),
  };
}

export function camZoomAt(cam, factor, sx, sy) {
  const wx = camScreenToWorldX(cam, sx);
  const wy = camScreenToWorldY(cam, sy);
  let z = cam.zoom * factor;
  if (z < CAM_MIN_ZOOM) z = CAM_MIN_ZOOM;
  if (z > CAM_MAX_ZOOM) z = CAM_MAX_ZOOM;
  cam.zoom = z;
  cam.x = wx - sx / z;
  cam.y = wy - sy / z;
}

export function camSetZoom(cam, z, viewW, viewH) {
  camZoomAt(cam, z / cam.zoom, viewW / 2, viewH / 2);
}

export function camCenterOnTile(cam, tx, ty, viewW, viewH) {
  cam.x = (tx + 0.5) * ART_TILE - viewW / (2 * cam.zoom);
  cam.y = (ty + 0.5) * ART_TILE - viewH / (2 * cam.zoom);
}

// Keep at least part of the map on screen; allow a small margin around it.
export function camClamp(cam, world, viewW, viewH) {
  const mapW = world.w * ART_TILE;
  const mapH = world.h * ART_TILE;
  const visW = viewW / cam.zoom;
  const visH = viewH / cam.zoom;
  const margin = ART_TILE * 4;
  const minX = -margin;
  const minY = -margin;
  const maxX = mapW + margin - visW;
  const maxY = mapH + margin - visH;
  cam.x = maxX < minX ? (mapW - visW) / 2 : Math.max(minX, Math.min(maxX, cam.x));
  cam.y = maxY < minY ? (mapH - visH) / 2 : Math.max(minY, Math.min(maxY, cam.y));
}

// Zoom so the whole map fits, then center it.
export function camFitMap(cam, world, viewW, viewH) {
  const zx = viewW / (world.w * ART_TILE);
  const zy = viewH / (world.h * ART_TILE);
  let z = Math.min(zx, zy) * 0.95;
  if (z < CAM_MIN_ZOOM) z = CAM_MIN_ZOOM;
  if (z > 1.6) z = 1.6;
  cam.zoom = z;
  cam.x = (world.w * ART_TILE - viewW / z) / 2;
  cam.y = (world.h * ART_TILE - viewH / z) / 2;
}
