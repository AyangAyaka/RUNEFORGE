/**
 * Pure camera math helpers for Overworld smooth-follow & Free Cam panning
 * (desktop right-click drag and mobile single-finger touch drag).
 */

export interface CameraBounds {
  mapW: number;
  mapH: number;
  viewW: number;
  viewH: number;
}

/** Clamps camera top-left coordinate strictly within the map boundaries. */
export function clampCamera(
  x: number,
  y: number,
  bounds: CameraBounds
): { x: number; y: number } {
  const maxX = Math.max(0, bounds.mapW - bounds.viewW);
  const maxY = Math.max(0, bounds.mapH - bounds.viewH);
  return {
    x: Math.max(0, Math.min(maxX, x)),
    y: Math.max(0, Math.min(maxY, y)),
  };
}

/** Returns the clamped camera top-left coordinate centered on `(playerX, playerY)`. */
export function getFollowCameraTarget(
  playerX: number,
  playerY: number,
  tileSize: number,
  bounds: CameraBounds
): { x: number; y: number } {
  const rawX = (playerX + 0.5) * tileSize - bounds.viewW / 2;
  const rawY = (playerY + 0.5) * tileSize - bounds.viewH / 2;
  return clampCamera(rawX, rawY, bounds);
}

/** Applies a screen-space drag delta `(dx, dy)` using natural grab-and-drag panning. */
export function applyCameraPan(
  camX: number,
  camY: number,
  dxScreen: number,
  dyScreen: number,
  bounds: CameraBounds
): { x: number; y: number } {
  return clampCamera(camX - dxScreen, camY - dyScreen, bounds);
}

/** Smooth exponential follow step that snaps cleanly when within `0.75px` of target. */
export function stepCameraFollow(
  curX: number,
  curY: number,
  targetX: number,
  targetY: number,
  dt: number,
  speed = 10
): { x: number; y: number } {
  const dist = Math.hypot(targetX - curX, targetY - curY);
  if (dist <= 0.75) {
    return { x: targetX, y: targetY };
  }
  const t = 1 - Math.exp(-speed * Math.max(0, dt));
  return {
    x: curX + (targetX - curX) * t,
    y: curY + (targetY - curY) * t,
  };
}

/** Distinguishes a touch drag gesture from a quick tap. */
export function isDragGesture(
  startX: number,
  startY: number,
  curX: number,
  curY: number,
  thresholdPx = 10
): boolean {
  return Math.hypot(curX - startX, curY - startY) >= thresholdPx;
}

/**
 * Computes an integer tile pixel size so the world map always fills 100% of
 * any viewport width & height (no black bars on 1080p/2K/4K/ultrawide) while
 * maintaining cozy RPG zoom and panning room.
 */
export function computeWorldTileSize(
  viewW: number,
  viewH: number,
  worldCols: number,
  worldRows: number,
  baseTileSize = 44,
  maxVisibleCols = 30
): number {
  const safeCols = Math.max(1, worldCols);
  const safeRows = Math.max(1, worldRows);
  const safeMaxCols = Math.max(1, Math.min(safeCols, maxVisibleCols));
  const minForWidth = Math.ceil(viewW / safeCols);
  const minForHeight = Math.ceil(viewH / safeRows);
  const desiredForZoom = Math.ceil(viewW / safeMaxCols);
  return Math.max(baseTileSize, minForWidth, minForHeight, desiredForZoom);
}
