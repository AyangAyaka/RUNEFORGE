import { getFamiliarDef, getShopItem } from '../data/customization';
import {
  ArenaTileType,
  CharacterAppearance,
  Direction,
  FamiliarId,
  NpcDef,
  WorldTileType,
} from '../types/game';
import {
  computeCardinalMask,
  drawDirtSpriteTile,
  drawGrassSpriteTile,
  GrassVariant,
} from './tileAtlas';
import { drawVfxFrame } from './vfxSprites';

/** Helper to draw crisp pixel rects on a 16x16 virtual tile grid scaled to `size` */
function px(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  u: number,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(
    Math.floor(ox + x * u),
    Math.floor(oy + y * u),
    Math.ceil(w * u),
    Math.ceil(h * u)
  );
}

function getTileAt<T>(
  grid: readonly (readonly T[])[] | null | undefined,
  tx: number,
  ty: number
): T | undefined {
  if (!grid || ty < 0 || ty >= grid.length) return undefined;
  const row = grid[ty];
  if (!row || tx < 0 || tx >= row.length) return undefined;
  return row[tx];
}

function countCardinalNeighbors<T>(
  grid: readonly (readonly T[])[] | null | undefined,
  tx: number,
  ty: number,
  pred: (tile: T) => boolean
): number {
  if (!grid) return 0;
  let count = 0;
  const n = getTileAt(grid, tx, ty - 1);
  const e = getTileAt(grid, tx + 1, ty);
  const s = getTileAt(grid, tx, ty + 1);
  const w = getTileAt(grid, tx - 1, ty);
  if (n !== undefined && pred(n)) count++;
  if (e !== undefined && pred(e)) count++;
  if (s !== undefined && pred(s)) count++;
  if (w !== undefined && pred(w)) count++;
  return count;
}

function hasCardinalNeighbor<T>(
  grid: readonly (readonly T[])[] | null | undefined,
  tx: number,
  ty: number,
  pred: (tile: T) => boolean
): boolean {
  return countCardinalNeighbors(grid, tx, ty, pred) > 0;
}

const isCobbleTile = (t: WorldTileType): boolean =>
  t === 'cobble' || t === 'fountain';

const isWaterTile = (t: WorldTileType): boolean =>
  t === 'water' || t === 'bridge';

const isGrassConnected = (t: WorldTileType): boolean =>
  t !== 'cobble' && t !== 'water' && t !== 'bridge' && t !== 'fountain';

const isFenceConnected = (t: WorldTileType): boolean =>
  t === 'fence' || t === 'wall' || t === 'tree';

function drawCobbleBase(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  u: number,
  tx: number,
  ty: number,
  grid?: readonly (readonly WorldTileType[])[] | null
) {
  px(ctx, ox, oy, u, 0, 0, 16, 16, '#383b45');
  px(ctx, ox, oy, u, 1, 1, 6, 6, '#525763');
  px(ctx, ox, oy, u, 8, 1, 7, 6, '#4b505c');
  px(ctx, ox, oy, u, 1, 8, 4, 7, '#4b505c');
  px(ctx, ox, oy, u, 6, 8, 9, 7, '#5c6270');
  px(ctx, ox, oy, u, 2, 2, 3, 1, '#6f7585');
  px(ctx, ox, oy, u, 9, 2, 4, 1, '#676d7d');
  px(ctx, ox, oy, u, 7, 9, 5, 1, '#6f7585');
  // Subtle mossy mortar specks when bordering grassy ground
  if (hasCardinalNeighbor(grid, tx, ty, isGrassConnected)) {
    const h = Math.abs((tx * 31 + ty * 17) | 0);
    px(ctx, ox, oy, u, 7, 0, 2, 1, '#3b542a');
    px(ctx, ox, oy, u, 5, 7, 2, 1, '#3b542a');
    px(ctx, ox, oy, u, h % 2 === 0 ? 0 : 14, h % 3 === 0 ? 7 : 14, 2, 1, '#4f6d38');
  }
}

function drawWaterBase(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  u: number,
  tx: number,
  ty: number,
  time: number,
  grid?: readonly (readonly WorldTileType[])[] | null,
  drawBanks = true
) {
  const wave = Math.sin(time * 2.2 + tx * 0.7 + ty * 0.5) > 0;
  px(ctx, ox, oy, u, 0, 0, 16, 16, '#1c3d52');
  px(ctx, ox, oy, u, wave ? 1 : 3, 2, 6, 2, '#27546e');
  px(ctx, ox, oy, u, wave ? 8 : 6, 9, 6, 2, '#27546e');
  px(ctx, ox, oy, u, wave ? 2 : 4, 4, 5, 1, '#3e748f');
  px(ctx, ox, oy, u, wave ? 9 : 7, 11, 5, 1, '#6195ad');
  px(ctx, ox, oy, u, wave ? 1 : 3, 13, 4, 1, '#152e40');

  if (!drawBanks || !grid) return;
  const landN = (() => {
    const t = getTileAt(grid, tx, ty - 1);
    return t !== undefined && !isWaterTile(t);
  })();
  const landS = (() => {
    const t = getTileAt(grid, tx, ty + 1);
    return t !== undefined && !isWaterTile(t);
  })();
  const landW = (() => {
    const t = getTileAt(grid, tx - 1, ty);
    return t !== undefined && !isWaterTile(t);
  })();
  const landE = (() => {
    const t = getTileAt(grid, tx + 1, ty);
    return t !== undefined && !isWaterTile(t);
  })();

  if (landN) {
    px(ctx, ox, oy, u, 0, 0, 16, 1, '#59422b');
    px(ctx, ox, oy, u, 0, 1, 16, 1, '#876846');
    px(ctx, ox, oy, u, 0, 2, 16, 1, '#142c3d');
  }
  if (landS) {
    px(ctx, ox, oy, u, 0, 15, 16, 1, '#59422b');
    px(ctx, ox, oy, u, 0, 14, 16, 1, '#876846');
  }
  if (landW) {
    px(ctx, ox, oy, u, 0, 0, 1, 16, '#59422b');
    px(ctx, ox, oy, u, 1, 0, 1, 16, '#876846');
    px(ctx, ox, oy, u, 2, 0, 1, 16, '#142c3d');
  }
  if (landE) {
    px(ctx, ox, oy, u, 15, 0, 1, 16, '#59422b');
    px(ctx, ox, oy, u, 14, 0, 1, 16, '#876846');
  }
}

/* ===========================
   Overworld Tile Renderer
   =========================== */
export function drawWorldTile(
  ctx: CanvasRenderingContext2D,
  tile: WorldTileType,
  ox: number,
  oy: number,
  size: number,
  tx: number,
  ty: number,
  time: number,
  grid?: readonly (readonly WorldTileType[])[] | null
) {
  const u = size / 16;
  const hash = Math.abs((tx * 37 + ty * 17) % 11);

  const drawGrassLayer = (variant: GrassVariant, allowAutotile: boolean) => {
    const mask = allowAutotile
      ? computeCardinalMask(grid, tx, ty, isGrassConnected, true)
      : 15;

    // Draw matching underlay behind transparent scalloped edge notches
    if (mask !== 15) {
      if (hasCardinalNeighbor(grid, tx, ty, isWaterTile)) {
        drawWaterBase(ctx, ox, oy, u, tx, ty, time, grid, false);
      } else {
        drawCobbleBase(ctx, ox, oy, u, tx, ty, grid);
      }
    }

    const drawnFromSheet = drawGrassSpriteTile(
      ctx,
      ox,
      oy,
      size,
      mask,
      tx,
      ty,
      variant,
      'overworld'
    );
    if (!drawnFromSheet) {
      px(
        ctx,
        ox,
        oy,
        u,
        0,
        0,
        16,
        16,
        variant === 'lush' ? '#456131' : '#4f6d38'
      );
      if (mask !== 15) {
        if ((mask & 1) === 0) px(ctx, ox, oy, u, 0, 0, 16, 1, '#21361f');
        if ((mask & 4) === 0) px(ctx, ox, oy, u, 0, 15, 16, 1, '#21361f');
        if ((mask & 8) === 0) px(ctx, ox, oy, u, 0, 0, 1, 16, '#21361f');
        if ((mask & 2) === 0) px(ctx, ox, oy, u, 15, 0, 1, 16, '#21361f');
      }
      if (hash % 2 === 0) {
        px(ctx, ox, oy, u, 3, 5, 1, 2, '#5d7b3d');
        px(ctx, ox, oy, u, 11, 10, 1, 2, '#3b542a');
      } else {
        px(ctx, ox, oy, u, 12, 3, 1, 2, '#5d7b3d');
        px(ctx, ox, oy, u, 4, 12, 1, 2, '#3b542a');
      }
      if (hash === 3) px(ctx, ox, oy, u, 8, 7, 2, 1, '#6c8a47');
    }
  };

  switch (tile) {
    case 'grass':
      drawGrassLayer('standard', true);
      break;
    case 'grass2':
      drawGrassLayer('lush', true);
      break;
    case 'flower':
      drawGrassLayer('standard', true);
      px(ctx, ox, oy, u, 3, 11, 2, 1, '#2d4a26');
      px(ctx, ox, oy, u, 10, 11, 2, 1, '#2d4a26');
      px(ctx, ox, oy, u, 4, 4, 2, 2, '#dfc57b');
      px(ctx, ox, oy, u, 5, 5, 1, 1, '#b57536');
      px(ctx, ox, oy, u, 10, 9, 2, 2, hash % 2 === 0 ? '#8ca9c9' : '#c98989');
      px(ctx, ox, oy, u, 11, 10, 1, 1, '#e8e2d5');
      if (hash % 3 === 0) {
        px(ctx, ox, oy, u, 6, 11, 1, 1, '#e8e2d5');
        px(ctx, ox, oy, u, 11, 4, 1, 1, '#dfc57b');
      }
      break;
    case 'path': {
      const dirtMask = computeCardinalMask(
        grid,
        tx,
        ty,
        (t) => t === 'path',
        true
      );
      if (dirtMask !== 15) {
        if (countCardinalNeighbors(grid, tx, ty, isCobbleTile) >= 3) {
          drawCobbleBase(ctx, ox, oy, u, tx, ty, grid);
        } else {
          drawGrassLayer('standard', false);
        }
      }
      const drawnDirt = drawDirtSpriteTile(ctx, ox, oy, size, dirtMask, tx, ty);
      if (!drawnDirt) {
        px(ctx, ox, oy, u, 0, 0, 16, 16, '#9c7b55');
        if (dirtMask !== 15) {
          if ((dirtMask & 1) === 0) px(ctx, ox, oy, u, 0, 0, 16, 1, '#59422b');
          if ((dirtMask & 4) === 0) px(ctx, ox, oy, u, 0, 15, 16, 1, '#59422b');
          if ((dirtMask & 8) === 0) px(ctx, ox, oy, u, 0, 0, 1, 16, '#59422b');
          if ((dirtMask & 2) === 0) px(ctx, ox, oy, u, 15, 0, 1, 16, '#59422b');
        }
        px(ctx, ox, oy, u, 2, 2, 4, 3, '#b5936a');
        px(ctx, ox, oy, u, 10, 6, 4, 3, '#876846');
        px(ctx, ox, oy, u, 4, 11, 3, 2, '#c4a47c');
        px(ctx, ox, oy, u, 11, 12, 2, 2, '#59422b');
      }
      break;
    }
    case 'cobble':
      drawCobbleBase(ctx, ox, oy, u, tx, ty, grid);
      break;
    case 'water':
      drawWaterBase(ctx, ox, oy, u, tx, ty, time, grid, true);
      break;
    case 'bridge':
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#1c3d52');
      px(ctx, ox, oy, u, 0, 1, 16, 14, '#54361f');
      for (let i = 0; i < 4; i++) {
        px(ctx, ox, oy, u, i * 4, 2, 3, 12, i % 2 === 0 ? '#664428' : '#7d5634');
        px(ctx, ox, oy, u, i * 4, 2, 3, 1, '#966b43');
        px(ctx, ox, oy, u, i * 4 + 1, 3, 1, 1, '#2f3340');
        px(ctx, ox, oy, u, i * 4 + 1, 12, 1, 1, '#2f3340');
      }
      px(ctx, ox, oy, u, 0, 0, 16, 2, '#3d2716');
      px(ctx, ox, oy, u, 0, 14, 16, 2, '#3d2716');
      break;
    case 'tree': {
      drawGrassLayer('standard', true);
      // Ground shadow
      px(ctx, ox, oy, u, 2, 12, 12, 3, 'rgba(12,18,12,0.45)');
      // Trunk
      px(ctx, ox, oy, u, 6, 9, 4, 6, '#4a311e');
      px(ctx, ox, oy, u, 7, 9, 2, 6, '#66452b');
      // Layered dark-fantasy pine-olive canopy matching grass-tiles.png
      const shift = hash % 2 === 0 ? 0 : 1;
      px(ctx, ox, oy, u, 2, 5, 12, 5, '#1b2e1b');
      px(ctx, ox, oy, u, 2, 4, 12, 5, '#264225');
      px(ctx, ox, oy, u, 3, 2, 10, 5, '#35592f');
      px(ctx, ox, oy, u, 4, 1, 8, 4, '#4a7038');
      px(ctx, ox, oy, u, 5 + shift, 2, 3, 2, '#678746');
      px(ctx, ox, oy, u, 4, 6, 2, 1, '#4a7038');
      px(ctx, ox, oy, u, 10 - shift, 5, 2, 1, '#4a7038');
      break;
    }
    case 'wall': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#2b2e38');
      px(ctx, ox, oy, u, 1, 1, 6, 4, '#414654');
      px(ctx, ox, oy, u, 8, 1, 7, 4, '#393e4a');
      px(ctx, ox, oy, u, 0, 6, 9, 4, '#4a5060');
      px(ctx, ox, oy, u, 10, 6, 6, 4, '#393e4a');
      px(ctx, ox, oy, u, 1, 11, 6, 4, '#4a5060');
      px(ctx, ox, oy, u, 8, 11, 7, 4, '#414654');
      px(ctx, ox, oy, u, 1, 1, 5, 1, '#5d6475');
      px(ctx, ox, oy, u, 1, 6, 6, 1, '#5d6475');
      px(ctx, ox, oy, u, 8, 11, 6, 1, '#5d6475');
      const southTile = getTileAt(grid, tx, ty + 1);
      if (southTile !== undefined && (isGrassConnected(southTile) || isCobbleTile(southTile))) {
        px(ctx, ox, oy, u, 0, 15, 16, 1, '#35522c');
        px(ctx, ox, oy, u, 2 + (hash % 4), 14, 3, 1, '#35522c');
      }
      break;
    }
    case 'roof_blue':
    case 'roof_red':
    case 'roof_green': {
      const dark =
        tile === 'roof_blue' ? '#1c2742' : tile === 'roof_red' ? '#4d2020' : '#1c382c';
      const mid =
        tile === 'roof_blue' ? '#2a3b63' : tile === 'roof_red' ? '#73322e' : '#2b5241';
      const hi =
        tile === 'roof_blue' ? '#3d5382' : tile === 'roof_red' ? '#94473e' : '#3e6e58';
      px(ctx, ox, oy, u, 0, 0, 16, 16, dark);
      for (let r = 0; r < 4; r++) {
        px(ctx, ox, oy, u, 0, r * 4, 16, 3, mid);
        px(ctx, ox, oy, u, (r % 2) * 3, r * 4, 12, 1, hi);
        px(ctx, ox, oy, u, (r % 2) * 4 + 3, r * 4 + 1, 1, 2, dark);
        px(ctx, ox, oy, u, (r % 2) * 4 + 11, r * 4 + 1, 1, 2, dark);
      }
      break;
    }
    case 'door':
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#2b2e38');
      px(ctx, ox, oy, u, 2, 1, 12, 15, '#452815');
      px(ctx, ox, oy, u, 3, 2, 10, 14, '#633c20');
      px(ctx, ox, oy, u, 5, 3, 6, 12, '#523018');
      px(ctx, ox, oy, u, 10, 8, 2, 2, '#d4b26a');
      break;
    case 'fountain': {
      drawCobbleBase(ctx, ox, oy, u, tx, ty, grid);
      px(ctx, ox, oy, u, 1, 2, 14, 12, '#666c7d');
      px(ctx, ox, oy, u, 2, 2, 12, 1, '#81889c');
      px(ctx, ox, oy, u, 2, 3, 12, 10, '#27546e');
      const glow = Math.sin(time * 4 + tx) > 0;
      px(ctx, ox, oy, u, 5, 5, 6, 6, glow ? '#8cb4c9' : '#4f8fa8');
      px(ctx, ox, oy, u, 6, 3, 4, 6, '#d1e7f0');
      px(ctx, ox, oy, u, 7, 1, 2, 4, '#e6f2f5');
      break;
    }
    case 'torch': {
      if (countCardinalNeighbors(grid, tx, ty, isCobbleTile) >= 2) {
        drawCobbleBase(ctx, ox, oy, u, tx, ty, grid);
      } else {
        drawGrassLayer('standard', true);
      }
      // Subtle warm amber ground glow
      ctx.save();
      ctx.fillStyle = 'rgba(217, 152, 68, 0.2)';
      ctx.beginPath();
      ctx.arc(ox + 8 * u, oy + 7 * u, 7.5 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      px(ctx, ox, oy, u, 6, 7, 4, 8, '#4a2f1a');
      px(ctx, ox, oy, u, 5, 6, 6, 2, '#352011');
      const torchDrawn = drawVfxFrame(
        ctx,
        'wall-torch',
        ox + 8 * u,
        oy + 7.5 * u,
        size / 36,
        time * 1000 + ((tx * 173 + ty * 97) % 900)
      );
      if (!torchDrawn) {
        const flk = Math.sin(time * 10 + tx * 3) > 0;
        px(ctx, ox, oy, u, 5, flk ? 2 : 3, 6, 4, '#cc7229');
        px(ctx, ox, oy, u, 6, flk ? 1 : 2, 4, 3, '#e0b354');
        px(ctx, ox, oy, u, 7, 2, 2, 2, '#f5ebd1');
      }
      break;
    }
    case 'sign':
      drawGrassLayer('standard', true);
      px(ctx, ox, oy, u, 4, 13, 8, 2, 'rgba(12,18,12,0.4)');
      px(ctx, ox, oy, u, 7, 8, 2, 7, '#4a2f1a');
      px(ctx, ox, oy, u, 2, 2, 12, 7, '#734c2b');
      px(ctx, ox, oy, u, 3, 3, 10, 5, '#94673d');
      px(ctx, ox, oy, u, 4, 4, 7, 1, '#dfd5be');
      px(ctx, ox, oy, u, 4, 6, 5, 1, '#dfd5be');
      break;
    case 'ruin':
      drawGrassLayer('lush', true);
      px(ctx, ox, oy, u, 2, 12, 12, 3, 'rgba(12,18,12,0.45)');
      px(ctx, ox, oy, u, 2, 4, 12, 10, '#3b404d');
      px(ctx, ox, oy, u, 3, 5, 10, 8, '#545a6b');
      px(ctx, ox, oy, u, 3, 4, 5, 1, '#6d7487');
      px(ctx, ox, oy, u, 10, 5, 2, 2, '#3b404d');
      px(ctx, ox, oy, u, 6, 7, 4, 4, '#5fa8c4');
      px(ctx, ox, oy, u, 7, 8, 2, 2, '#b8dce8');
      break;
    case 'fence': {
      drawGrassLayer('standard', true);
      const connW = (() => {
        const t = getTileAt(grid, tx - 1, ty);
        return t === undefined || isFenceConnected(t);
      })();
      const connE = (() => {
        const t = getTileAt(grid, tx + 1, ty);
        return t === undefined || isFenceConnected(t);
      })();
      const connN = (() => {
        const t = getTileAt(grid, tx, ty - 1);
        return t !== undefined && isFenceConnected(t);
      })();
      const connS = (() => {
        const t = getTileAt(grid, tx, ty + 1);
        return t !== undefined && isFenceConnected(t);
      })();

      if (connN) px(ctx, ox, oy, u, 7, 0, 2, 6, '#734c2b');
      if (connS) px(ctx, ox, oy, u, 7, 10, 2, 6, '#734c2b');
      if (connW) {
        px(ctx, ox, oy, u, 0, 5, 8, 2, '#734c2b');
        px(ctx, ox, oy, u, 0, 10, 8, 2, '#4a2f1a');
      }
      if (connE) {
        px(ctx, ox, oy, u, 8, 5, 8, 2, '#734c2b');
        px(ctx, ox, oy, u, 8, 10, 8, 2, '#4a2f1a');
      }
      if (!connW && !connE) {
        px(ctx, ox, oy, u, 2, 5, 12, 2, '#734c2b');
        px(ctx, ox, oy, u, 2, 10, 12, 2, '#4a2f1a');
      }
      px(ctx, ox, oy, u, 2, 3, 2, 11, '#8c5f37');
      px(ctx, ox, oy, u, 12, 3, 2, 11, '#8c5f37');
      px(ctx, ox, oy, u, 2, 3, 2, 1, '#a67549');
      px(ctx, ox, oy, u, 12, 3, 2, 1, '#a67549');
      break;
    }
  }
}

/* ===========================
   Arena Tile Renderer
   =========================== */
export function drawArenaTile(
  ctx: CanvasRenderingContext2D,
  tile: ArenaTileType,
  ox: number,
  oy: number,
  size: number,
  tx: number,
  ty: number,
  time: number,
  gateOpen: boolean,
  portalUnlocked: boolean,
  grid?: readonly (readonly ArenaTileType[])[]
) {
  const u = size / 16;
  const checker = (tx + ty) % 2 === 0;

  switch (tile) {
    case 'floor':
      px(ctx, ox, oy, u, 0, 0, 16, 16, checker ? '#262936' : '#222530');
      px(ctx, ox, oy, u, 1, 1, 14, 14, checker ? '#2c303f' : '#282c3a');
      px(ctx, ox, oy, u, 2, 2, 1, 1, 'rgba(232,224,208,0.05)');
      break;
    case 'stone':
      px(ctx, ox, oy, u, 0, 0, 16, 16, checker ? '#3e4252' : '#383c4a');
      px(ctx, ox, oy, u, 1, 1, 14, 14, checker ? '#474c5e' : '#404554');
      px(ctx, ox, oy, u, 2, 2, 12, 1, '#5a6073');
      px(ctx, ox, oy, u, 1, 14, 14, 1, '#2b2e3b');
      break;
    case 'grass': {
      const grassMask = computeCardinalMask(
        grid,
        tx,
        ty,
        (t) => t === 'grass',
        true
      );
      if (grassMask !== 15) {
        px(ctx, ox, oy, u, 0, 0, 16, 16, checker ? '#262936' : '#222530');
        px(ctx, ox, oy, u, 1, 1, 14, 14, checker ? '#2c303f' : '#282c3a');
      }
      const drawn = drawGrassSpriteTile(
        ctx,
        ox,
        oy,
        size,
        grassMask,
        tx,
        ty,
        'standard',
        'arena'
      );
      if (!drawn) {
        px(ctx, ox, oy, u, 0, 0, 16, 16, checker ? '#3a522a' : '#324724');
        px(ctx, ox, oy, u, 3, 5, 1, 2, '#465e30');
        px(ctx, ox, oy, u, 11, 10, 1, 2, '#465e30');
      }
      break;
    }
    case 'bridge':
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#1c3d52');
      px(ctx, ox, oy, u, 0, 1, 16, 14, '#54361f');
      for (let i = 0; i < 4; i++) {
        px(ctx, ox, oy, u, i * 4, 2, 3, 12, i % 2 === 0 ? '#664428' : '#7d5634');
        px(ctx, ox, oy, u, i * 4, 2, 3, 1, '#966b43');
      }
      px(ctx, ox, oy, u, 0, 0, 16, 2, '#3d2716');
      px(ctx, ox, oy, u, 0, 14, 16, 2, '#3d2716');
      break;
    case 'water': {
      const wave = Math.sin(time * 2.8 + tx * 0.6 + ty) > 0;
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#1c3d52');
      px(ctx, ox, oy, u, wave ? 2 : 5, 4, 5, 1, '#3e748f');
      px(ctx, ox, oy, u, wave ? 9 : 6, 11, 5, 1, '#6195ad');
      break;
    }
    case 'wall':
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#171924');
      px(ctx, ox, oy, u, 0, 0, 16, 11, '#2f3342');
      px(ctx, ox, oy, u, 1, 1, 6, 4, '#434859');
      px(ctx, ox, oy, u, 8, 1, 7, 4, '#3b4050');
      px(ctx, ox, oy, u, 0, 6, 9, 4, '#3b4050');
      px(ctx, ox, oy, u, 10, 6, 6, 4, '#484d60');
      px(ctx, ox, oy, u, 0, 11, 16, 5, '#212430');
      px(ctx, ox, oy, u, 0, 11, 16, 1, '#585e73');
      break;
    case 'gate':
      if (gateOpen) {
        px(ctx, ox, oy, u, 0, 0, 16, 16, '#2c303f');
        px(ctx, ox, oy, u, 1, 1, 14, 14, '#242733');
        px(ctx, ox, oy, u, 0, 0, 2, 16, '#b38e46');
        px(ctx, ox, oy, u, 14, 0, 2, 16, '#b38e46');
      } else {
        px(ctx, ox, oy, u, 0, 0, 16, 16, '#1d1a24');
        px(ctx, ox, oy, u, 1, 1, 14, 14, '#3d2c1c');
        for (let b = 2; b < 14; b += 4) {
          px(ctx, ox, oy, u, b, 1, 2, 14, '#b38e46');
          px(ctx, ox, oy, u, b, 1, 1, 14, '#d4b26a');
        }
        px(ctx, ox, oy, u, 1, 6, 14, 3, '#8f6d2e');
        px(ctx, ox, oy, u, 6, 5, 4, 5, '#a63a3a');
        px(ctx, ox, oy, u, 7, 6, 2, 3, '#d49494');
      }
      break;
    case 'trap':
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#272a38');
      px(ctx, ox, oy, u, 2, 2, 3, 5, '#9ea5b3');
      px(ctx, ox, oy, u, 6, 4, 3, 5, '#7c8291');
      px(ctx, ox, oy, u, 11, 2, 3, 5, '#9ea5b3');
      px(ctx, ox, oy, u, 3, 10, 3, 4, '#b8bec9');
      px(ctx, ox, oy, u, 10, 10, 3, 4, '#b8bec9');
      break;
    case 'portal': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#1d202e');
      if (portalUnlocked) {
        const portalDrawn = drawVfxFrame(
          ctx,
          'portal-idle',
          ox + size * 0.5,
          oy + size * 0.92,
          size / 76,
          time * 1000
        );
        if (!portalDrawn) {
          const pulse = Math.sin(time * 4.5) * 0.5 + 0.5;
          px(ctx, ox, oy, u, 1, 1, 14, 14, '#1b3145');
          px(ctx, ox, oy, u, 2, 2, 12, 12, pulse > 0.5 ? '#2c5d78' : '#4d8ba6');
          px(ctx, ox, oy, u, 4, 4, 8, 8, pulse > 0.5 ? '#6e4c8a' : '#8cb4c9');
          px(ctx, ox, oy, u, 6, 6, 4, 4, '#d9eef5');
        }
      } else {
        px(ctx, ox, oy, u, 2, 2, 12, 12, '#302c3d');
        px(ctx, ox, oy, u, 4, 4, 8, 8, '#454057');
        px(ctx, ox, oy, u, 6, 6, 4, 4, '#665f7a');
      }
      // Corner rune stones
      px(ctx, ox, oy, u, 1, 1, 2, 2, portalUnlocked ? '#c9a152' : '#52576b');
      px(ctx, ox, oy, u, 13, 1, 2, 2, portalUnlocked ? '#c9a152' : '#52576b');
      px(ctx, ox, oy, u, 1, 13, 2, 2, portalUnlocked ? '#c9a152' : '#52576b');
      px(ctx, ox, oy, u, 13, 13, 2, 2, portalUnlocked ? '#c9a152' : '#52576b');
      break;
    }
  }
}

/* ===========================
   Arena Entities (Crystal, Switch, Slime)
   =========================== */
export function drawCrystal(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  time: number
) {
  const u = size / 16;
  px(ctx, ox, oy, u, 5, 13, 6, 2, 'rgba(0,0,0,0.4)');
  const crystalDrawn = drawVfxFrame(
    ctx,
    'crystal-glow',
    ox + size * 0.5,
    oy + size * 0.88,
    size / 36,
    time * 1000 + (Math.abs(Math.floor(ox * 7)) % 1920)
  );
  if (crystalDrawn) return;

  const bob = Math.sin(time * 4 + ox * 0.1) * 1.1;
  px(ctx, ox, oy + bob * u, u, 7, 2, 2, 2, '#d1e7f0');
  px(ctx, ox, oy + bob * u, u, 5, 4, 6, 5, '#5fa8c4');
  px(ctx, ox, oy + bob * u, u, 6, 4, 2, 5, '#9ad1e3');
  px(ctx, ox, oy + bob * u, u, 6, 9, 4, 3, '#2e647d');
  px(ctx, ox, oy + bob * u, u, 7, 12, 2, 1, '#1e4659');
}

export function drawSwitch(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  activated: boolean,
  time: number
) {
  const u = size / 16;
  px(ctx, ox, oy, u, 2, 2, 12, 12, '#302c3d');
  px(ctx, ox, oy, u, 3, 3, 10, 10, activated ? '#234a31' : '#592d19');
  const glow = Math.sin(time * 5) > 0;
  px(
    ctx,
    ox,
    oy,
    u,
    5,
    5,
    6,
    6,
    activated ? (glow ? '#5f9e6e' : '#85bd92') : glow ? '#c78238' : '#b37a32'
  );
  px(ctx, ox, oy, u, 7, 7, 2, 2, '#f0e8d5');
}

export function drawSlime(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  kind: 'slime' | 'rune_slime',
  time: number
) {
  const u = size / 16;
  const squash = Math.sin(time * 6 + ox) > 0 ? 1 : 0;
  const body = kind === 'rune_slime' ? '#79529c' : '#4b8f55';
  const dark = kind === 'rune_slime' ? '#4d3266' : '#2f5e36';
  const hi = kind === 'rune_slime' ? '#c8b3de' : '#9cc9a2';

  px(ctx, ox, oy, u, 3, 13, 10, 2, 'rgba(0,0,0,0.4)');
  px(ctx, ox, oy, u, 3, 5 + squash, 10, 8 - squash, dark);
  px(ctx, ox, oy, u, 2, 7 + squash, 12, 5 - squash, body);
  px(ctx, ox, oy, u, 4, 4 + squash, 8, 8 - squash, body);
  px(ctx, ox, oy, u, 4, 5 + squash, 3, 2, hi);
  // Angry cute eyes
  px(ctx, ox, oy, u, 5, 8 + squash, 2, 2, '#11141c');
  px(ctx, ox, oy, u, 9, 8 + squash, 2, 2, '#11141c');
  px(ctx, ox, oy, u, 5, 8 + squash, 1, 1, '#f3ede0');
  px(ctx, ox, oy, u, 9, 8 + squash, 1, 1, '#f3ede0');
  if (kind === 'rune_slime') {
    px(ctx, ox, oy, u, 7, 2 + squash, 2, 2, '#d4b26a');
  }
}

/* ===========================
   Layered Hero Sprite Renderer
   =========================== */
export function drawHeroSprite(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  appearance: CharacterAppearance,
  dir: Direction,
  walkPhase = 0
) {
  const u = size / 16;
  const robe = getShopItem(appearance.robeId);
  const robeColor = robe?.previewColor || '#3a5ba0';
  const robeAccent = robe?.accentColor || '#d4a64a';
  const step = Math.sin(walkPhase) * 0.9;
  const legL = step > 0.3 ? 1 : 0;
  const legR = step < -0.3 ? 1 : 0;

  // Shadow
  px(ctx, ox, oy, u, 4, 14, 8, 2, 'rgba(0,0,0,0.4)');

  // Boots
  px(ctx, ox, oy, u, 5, 13 - legL, 2, 2, '#3d2514');
  px(ctx, ox, oy, u, 9, 13 - legR, 2, 2, '#3d2514');

  // Robe / Body
  px(ctx, ox, oy, u, 4, 8, 8, 5, robeColor);
  px(ctx, ox, oy, u, 5, 8, 6, 5, robeColor);
  // Gold/Accent trim
  px(ctx, ox, oy, u, 7, 8, 2, 5, robeAccent);
  px(ctx, ox, oy, u, 4, 12, 8, 1, robeAccent);

  // Arms
  if (dir === 'E') {
    px(ctx, ox, oy, u, 11, 9, 2, 3, robeColor);
    px(ctx, ox, oy, u, 11, 11, 2, 1, appearance.skinColor);
  } else if (dir === 'W') {
    px(ctx, ox, oy, u, 3, 9, 2, 3, robeColor);
    px(ctx, ox, oy, u, 3, 11, 2, 1, appearance.skinColor);
  } else {
    px(ctx, ox, oy, u, 3, 9, 1, 3, robeColor);
    px(ctx, ox, oy, u, 12, 9, 1, 3, robeColor);
  }

  // Head
  px(ctx, ox, oy, u, 4, 3, 8, 5, appearance.skinColor);

  // Eyes depending on direction
  if (dir === 'S') {
    px(ctx, ox, oy, u, 5, 5, 2, 2, '#1f2937');
    px(ctx, ox, oy, u, 9, 5, 2, 2, '#1f2937');
    px(ctx, ox, oy, u, 5, 5, 1, 1, '#fff');
    px(ctx, ox, oy, u, 9, 5, 1, 1, '#fff');
  } else if (dir === 'E') {
    px(ctx, ox, oy, u, 9, 5, 2, 2, '#1f2937');
    px(ctx, ox, oy, u, 10, 5, 1, 1, '#fff');
  } else if (dir === 'W') {
    px(ctx, ox, oy, u, 5, 5, 2, 2, '#1f2937');
    px(ctx, ox, oy, u, 5, 5, 1, 1, '#fff');
  }

  // Hair
  const hc = appearance.hairColor;
  px(ctx, ox, oy, u, 4, 2, 8, 2, hc);
  if (dir === 'N') {
    px(ctx, ox, oy, u, 4, 2, 8, 6, hc);
  } else {
    if (appearance.hairStyle === 'spiky') {
      px(ctx, ox, oy, u, 4, 1, 2, 2, hc);
      px(ctx, ox, oy, u, 7, 1, 2, 2, hc);
      px(ctx, ox, oy, u, 10, 1, 2, 2, hc);
    } else if (appearance.hairStyle === 'bob') {
      px(ctx, ox, oy, u, 3, 3, 1, 4, hc);
      px(ctx, ox, oy, u, 12, 3, 1, 4, hc);
    } else if (appearance.hairStyle === 'long') {
      px(ctx, ox, oy, u, 3, 3, 1, 7, hc);
      px(ctx, ox, oy, u, 12, 3, 1, 7, hc);
    } else if (appearance.hairStyle === 'bun') {
      px(ctx, ox, oy, u, 6, 0, 4, 2, hc);
    } else if (appearance.hairStyle === 'curly') {
      px(ctx, ox, oy, u, 3, 2, 2, 4, hc);
      px(ctx, ox, oy, u, 11, 2, 2, 4, hc);
      px(ctx, ox, oy, u, 5, 1, 6, 1, hc);
    }
  }

  // Hat / Accessory
  const hat = getShopItem(appearance.hatId);
  if (appearance.hatId === 'hat_band') {
    px(ctx, ox, oy, u, 3, 3, 10, 1, hat?.previewColor || '#d4a64a');
  } else if (appearance.hatId === 'hat_wizard') {
    const c = hat?.previewColor || '#2c3d75';
    const a = hat?.accentColor || '#f5cf74';
    px(ctx, ox, oy, u, 2, 3, 12, 1, c);
    px(ctx, ox, oy, u, 4, 1, 8, 2, c);
    px(ctx, ox, oy, u, 5, -1, 6, 2, c);
    px(ctx, ox, oy, u, 7, -3, 3, 2, c);
    px(ctx, ox, oy, u, 4, 2, 8, 1, a);
  } else if (appearance.hatId === 'hat_hood') {
    const c = hat?.previewColor || '#235943';
    px(ctx, ox, oy, u, 3, 1, 10, 3, c);
    px(ctx, ox, oy, u, 3, 3, 2, 4, c);
    px(ctx, ox, oy, u, 11, 3, 2, 4, c);
  } else if (appearance.hatId === 'hat_crown') {
    px(ctx, ox, oy, u, 4, 1, 8, 2, '#eab308');
    px(ctx, ox, oy, u, 4, -1, 2, 2, '#facc15');
    px(ctx, ox, oy, u, 7, -1, 2, 2, '#facc15');
    px(ctx, ox, oy, u, 10, -1, 2, 2, '#facc15');
    px(ctx, ox, oy, u, 7, 1, 2, 1, '#7dd3fc');
  }
}

/* ===========================
   Familiar Sprite Renderer
   =========================== */
export function drawFamiliarSprite(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  familiarId: FamiliarId,
  skinId: string,
  dir: Direction,
  time: number,
  showDirArrow = false
) {
  const u = size / 16;
  const def = getFamiliarDef(familiarId);
  const skin = getShopItem(skinId);
  const primary =
    skin && skin.id !== 'skin_default' ? skin.previewColor : def.color;
  const accent =
    skin && skin.id !== 'skin_default' ? skin.accentColor : def.accent;

  const bob = Math.sin(time * 4.5) * 0.8 * u;

  // Shadow
  px(ctx, ox, oy, u, 4, 13, 8, 2, 'rgba(0,0,0,0.35)');

  if (familiarId === 'ember_golem') {
    // Sturdy little golem
    px(ctx, ox, oy + bob, u, 4, 4, 8, 7, '#475569');
    px(ctx, ox, oy + bob, u, 5, 5, 6, 5, primary);
    px(ctx, ox, oy + bob, u, 2, 6, 2, 4, '#334155');
    px(ctx, ox, oy + bob, u, 12, 6, 2, 4, '#334155');
    px(ctx, ox, oy + bob, u, 5, 11, 2, 2, '#334155');
    px(ctx, ox, oy + bob, u, 9, 11, 2, 2, '#334155');
    // Glowing rune core & eyes
    px(ctx, ox, oy + bob, u, 6, 6, 1, 2, accent);
    px(ctx, ox, oy + bob, u, 9, 6, 1, 2, accent);
    px(ctx, ox, oy + bob, u, 7, 9, 2, 1, accent);
    px(ctx, ox, oy + bob, u, 6, 2, 4, 2, primary);
  } else if (familiarId === 'moss_sprite') {
    // Leafy forest spirit
    px(ctx, ox, oy + bob, u, 4, 5, 8, 7, primary);
    px(ctx, ox, oy + bob, u, 3, 6, 10, 5, primary);
    px(ctx, ox, oy + bob, u, 5, 4, 6, 2, accent);
    px(ctx, ox, oy + bob, u, 7, 1, 2, 3, '#4ade80');
    px(ctx, ox, oy + bob, u, 9, 2, 2, 2, '#22c55e');
    // Eyes
    px(ctx, ox, oy + bob, u, 5, 7, 2, 2, '#14261c');
    px(ctx, ox, oy + bob, u, 9, 7, 2, 2, '#14261c');
    px(ctx, ox, oy + bob, u, 5, 7, 1, 1, '#fff');
    px(ctx, ox, oy + bob, u, 9, 7, 1, 1, '#fff');
  } else {
    // Crystal Owl
    px(ctx, ox, oy + bob, u, 4, 4, 8, 8, primary);
    px(ctx, ox, oy + bob, u, 3, 6, 2, 4, accent);
    px(ctx, ox, oy + bob, u, 11, 6, 2, 4, accent);
    px(ctx, ox, oy + bob, u, 4, 2, 2, 2, primary);
    px(ctx, ox, oy + bob, u, 10, 2, 2, 2, primary);
    // Big owl eyes + beak
    px(ctx, ox, oy + bob, u, 5, 5, 2, 2, '#fff');
    px(ctx, ox, oy + bob, u, 9, 5, 2, 2, '#fff');
    px(ctx, ox, oy + bob, u, 6, 6, 1, 1, '#0f172a');
    px(ctx, ox, oy + bob, u, 9, 6, 1, 1, '#0f172a');
    px(ctx, ox, oy + bob, u, 7, 7, 2, 2, '#f59e0b');
    px(ctx, ox, oy + bob, u, 6, 10, 4, 2, accent);
  }

  // Direction indicator arrow (super helpful QoL in Coding Arena!)
  if (showDirArrow) {
    const cx = ox + size / 2;
    const cy = oy + size / 2;
    const r = size * 0.44;
    ctx.save();
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = Math.max(1.5, u * 0.7);
    ctx.beginPath();
    if (dir === 'E') {
      ctx.moveTo(cx + r + u * 2.5, cy);
      ctx.lineTo(cx + r - u * 1.5, cy - u * 2.4);
      ctx.lineTo(cx + r - u * 1.5, cy + u * 2.4);
    } else if (dir === 'W') {
      ctx.moveTo(cx - r - u * 2.5, cy);
      ctx.lineTo(cx - r + u * 1.5, cy - u * 2.4);
      ctx.lineTo(cx - r + u * 1.5, cy + u * 2.4);
    } else if (dir === 'N') {
      ctx.moveTo(cx, cy - r - u * 2.5);
      ctx.lineTo(cx - u * 2.4, cy - r + u * 1.5);
      ctx.lineTo(cx + u * 2.4, cy - r + u * 1.5);
    } else {
      ctx.moveTo(cx, cy + r + u * 2.5);
      ctx.lineTo(cx - u * 2.4, cy + r - u * 1.5);
      ctx.lineTo(cx + u * 2.4, cy + r - u * 1.5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/* ===========================
   NPC Sprite Renderer
   =========================== */
export function drawNpcSprite(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  npc: NpcDef,
  time: number
) {
  const u = size / 16;
  const bob = Math.sin(time * 2.6 + npc.x) > 0.4 ? -0.4 * u : 0;
  px(ctx, ox, oy, u, 4, 14, 8, 2, 'rgba(0,0,0,0.4)');
  px(ctx, ox, oy + bob, u, 5, 13, 2, 2, '#3d2514');
  px(ctx, ox, oy + bob, u, 9, 13, 2, 2, '#3d2514');
  px(ctx, ox, oy + bob, u, 4, 8, 8, 5, npc.robeColor);
  px(ctx, ox, oy + bob, u, 7, 8, 2, 5, npc.accentColor);
  px(ctx, ox, oy + bob, u, 4, 3, 8, 5, npc.skinColor);
  px(ctx, ox, oy + bob, u, 5, 5, 2, 2, '#1f2937');
  px(ctx, ox, oy + bob, u, 9, 5, 2, 2, '#1f2937');
  // Hair/beard
  px(ctx, ox, oy + bob, u, 4, 2, 8, 2, npc.hairColor);
  if (npc.id === 'aldric') {
    px(ctx, ox, oy + bob, u, 5, 7, 6, 3, '#e2e8f0'); // wizard beard
  }

  if (npc.hatStyle === 'wizard') {
    px(ctx, ox, oy + bob, u, 2, 2, 12, 1, npc.robeColor);
    px(ctx, ox, oy + bob, u, 4, 0, 8, 2, npc.robeColor);
    px(ctx, ox, oy + bob, u, 6, -3, 4, 3, npc.robeColor);
    px(ctx, ox, oy + bob, u, 4, 1, 8, 1, npc.accentColor);
  } else if (npc.hatStyle === 'beret') {
    px(ctx, ox, oy + bob, u, 3, 1, 10, 2, '#991b1b');
    px(ctx, ox, oy + bob, u, 7, 0, 2, 1, npc.accentColor);
  } else if (npc.hatStyle === 'hood') {
    px(ctx, ox, oy + bob, u, 3, 1, 10, 3, npc.robeColor);
    px(ctx, ox, oy + bob, u, 3, 3, 1, 4, npc.robeColor);
    px(ctx, ox, oy + bob, u, 12, 3, 1, 4, npc.robeColor);
  } else if (npc.hatStyle === 'helm') {
    px(ctx, ox, oy + bob, u, 3, 1, 10, 3, '#94a3b8');
    px(ctx, ox, oy + bob, u, 7, -1, 2, 3, '#38bdf8');
  }
}
