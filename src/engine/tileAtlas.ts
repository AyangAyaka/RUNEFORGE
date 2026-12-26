/**
 * Top-down 16x16 Grass & Dirt tileset atlas and neighbor-aware autotiler.
 *
 * Asset credit: "Stylized Grass Tileset – 112 Tiles (16x16)" & Dirt Tiles Vol.1
 * by Victoria77 (free for personal & commercial use; no redistribution).
 *
 * Source spritesheets are remapped on load (native 16px-grid offscreen canvas)
 * into RUNEFORGE's desaturated dark-fantasy olive moss / twilight dungeon moss
 * and weathered medieval packed-earth palettes so they integrate seamlessly
 * with the carved-stone GUI kit.
 */

export const TILE_SRC_SIZE = 16;
export const GRASS_SHEET_COLS = 12;
export const GRASS_SHEET_ROWS = 16;
export const DIRT_SHEET_COLS = 12;
export const DIRT_SHEET_ROWS = 7;

export const BIT_N = 1;
export const BIT_E = 2;
export const BIT_S = 4;
export const BIT_W = 8;

export interface TileCell {
  col: number;
  row: number;
}

export type GrassVariant = 'standard' | 'lush';
export type GrassPaletteMode = 'overworld' | 'arena';

type RGB = readonly [number, number, number];
type PalettePair = readonly [RGB, RGB];

const GRASS_SRC_OW_PALETTE: readonly PalettePair[] = [
  [[181, 214, 41], [108, 138, 71]], // #B5D629 -> #6c8a47
  [[162, 196, 19], [93, 123, 61]], // #A2C413 -> #5d7b3d
  [[155, 188, 15], [79, 109, 56]], // #9BBC0F -> #4f6d38
  [[139, 172, 15], [69, 97, 49]], // #8BAC0F -> #456131
  [[136, 168, 16], [59, 84, 42]], // #88A810 -> #3b542a
  [[48, 98, 48], [33, 54, 31]], // #306230 -> #21361f
];

const GRASS_SRC_ARENA_PALETTE: readonly PalettePair[] = [
  [[181, 214, 41], [81, 107, 55]], // #B5D629 -> #516b37
  [[162, 196, 19], [70, 94, 48]], // #A2C413 -> #465e30
  [[155, 188, 15], [58, 82, 42]], // #9BBC0F -> #3a522a
  [[139, 172, 15], [50, 71, 36]], // #8BAC0F -> #324724
  [[136, 168, 16], [42, 61, 31]], // #88A810 -> #2a3d1f
  [[48, 98, 48], [23, 38, 23]], // #306230 -> #172617
];

const DIRT_SRC_OW_PALETTE: readonly PalettePair[] = [
  [[255, 210, 166], [196, 164, 124]], // #FFD2A6 -> #c4a47c
  [[250, 205, 161], [181, 147, 106]], // #FACDA1 -> #b5936a
  [[238, 195, 154], [156, 123, 85]], // #EEC39A -> #9c7b55
  [[219, 171, 126], [135, 104, 70]], // #DBAB7E -> #876846
  [[200, 166, 132], [120, 93, 64]], // #C8A684 -> #785d40
  [[173, 144, 116], [89, 66, 43]], // #AD9074 -> #59422b
];

/** Deterministic non-negative hash from tile coordinates */
function tileHash(tx: number, ty: number): number {
  return Math.abs(((tx * 73856093) ^ (ty * 19349663)) | 0);
}

/** Computes a 4-bit cardinal connection mask (N=1, E=2, S=4, W=8) */
export function computeCardinalMask<T>(
  grid: readonly (readonly T[])[] | null | undefined,
  tx: number,
  ty: number,
  isMatch: (tile: T) => boolean,
  outOfBoundsMatches = true
): number {
  if (!grid || grid.length === 0) return 15;
  const rows = grid.length;
  const matches = (x: number, y: number): boolean => {
    if (y < 0 || y >= rows) return outOfBoundsMatches;
    const row = grid[y];
    if (!row || x < 0 || x >= row.length) return outOfBoundsMatches;
    return isMatch(row[x]);
  };
  let mask = 0;
  if (matches(tx, ty - 1)) mask |= BIT_N;
  if (matches(tx + 1, ty)) mask |= BIT_E;
  if (matches(tx, ty + 1)) mask |= BIT_S;
  if (matches(tx - 1, ty)) mask |= BIT_W;
  return mask;
}

const DIRT_VERT_STRIPS: readonly TileCell[] = [
  { col: 9, row: 5 },
  { col: 10, row: 4 },
  { col: 10, row: 5 },
];

const DIRT_HORIZ_STRIPS: readonly TileCell[] = [
  { col: 1, row: 4 },
  { col: 2, row: 4 },
  { col: 1, row: 5 },
  { col: 2, row: 5 },
];

const DIRT_SMOOTH_INTERIORS: readonly TileCell[] = [
  { col: 10, row: 1 },
  { col: 6, row: 1 },
  { col: 3, row: 2 },
];

const DIRT_TEXTURED_INTERIORS: readonly TileCell[] = [
  { col: 0, row: 0 },
  { col: 1, row: 0 },
  { col: 2, row: 0 },
  { col: 3, row: 0 },
  { col: 0, row: 1 },
  { col: 1, row: 1 },
  { col: 2, row: 1 },
  { col: 3, row: 1 },
  { col: 0, row: 2 },
  { col: 1, row: 2 },
  { col: 2, row: 2 },
];

/** Maps a 4-bit cardinal mask onto a verified cell in `dirt-tiles.png` (12x7). */
export function resolveDirtTileCell(mask: number, tx: number, ty: number): TileCell {
  const h = tileHash(tx, ty);
  const bCol = h % 5 < 3 ? 9 : 5; // 60% smooth block (c=9..11), 40% pebbled (c=5..7)

  switch (mask & 15) {
    case 0:
      return { col: 6, row: 5 };
    case 1: // N only (bottom cap)
      return h % 2 === 0 ? { col: 9, row: 6 } : { col: 6, row: 6 };
    case 2: // E only (left cap)
      return h % 2 === 0 ? { col: 0, row: 4 } : { col: 5, row: 5 };
    case 3: // N+E (bottom-left corner)
      return { col: bCol, row: 2 };
    case 4: // S only (top cap)
      return h % 2 === 0 ? { col: 9, row: 4 } : { col: 6, row: 4 };
    case 5: // N+S (vertical strip)
      return DIRT_VERT_STRIPS[h % DIRT_VERT_STRIPS.length];
    case 6: // E+S (top-left corner)
      return { col: bCol, row: 0 };
    case 7: // N+E+S (left edge)
      return { col: bCol, row: 1 };
    case 8: // W only (right cap)
      return h % 2 === 0 ? { col: 3, row: 4 } : { col: 7, row: 5 };
    case 9: // N+W (bottom-right corner)
      return { col: bCol + 2, row: 2 };
    case 10: // E+W (horizontal strip)
      return DIRT_HORIZ_STRIPS[h % DIRT_HORIZ_STRIPS.length];
    case 11: // N+E+W (bottom edge)
      return { col: bCol + 1, row: 2 };
    case 12: // S+W (top-right corner)
      return { col: bCol + 2, row: 0 };
    case 13: // N+S+W (right edge)
      return { col: bCol + 2, row: 1 };
    case 14: // E+S+W (top edge)
      return { col: bCol + 1, row: 0 };
    case 15:
    default: {
      const bucket = (h >>> 3) % 100;
      if (bucket < 45) {
        return DIRT_SMOOTH_INTERIORS[h % DIRT_SMOOTH_INTERIORS.length];
      }
      return DIRT_TEXTURED_INTERIORS[(h >>> 5) % DIRT_TEXTURED_INTERIORS.length];
    }
  }
}

const GRASS_BLOCKS: readonly { c: number; r: number }[] = [
  { c: 0, r: 0 },
  { c: 4, r: 0 },
  { c: 0, r: 4 },
  { c: 4, r: 4 },
  { c: 0, r: 8 },
  { c: 4, r: 8 },
];

const GRASS_LUSH_BLOCKS: readonly { c: number; r: number }[] = [
  { c: 4, r: 0 },
  { c: 0, r: 4 },
  { c: 4, r: 4 },
  { c: 0, r: 8 },
];

const GRASS_VERT_STRIPS: readonly TileCell[] = [
  { col: 0, row: 13 },
  { col: 1, row: 13 },
  { col: 0, row: 14 },
  { col: 1, row: 14 },
];

const GRASS_HORIZ_STRIPS: readonly TileCell[] = [
  { col: 5, row: 13 },
  { col: 6, row: 13 },
  { col: 5, row: 14 },
  { col: 6, row: 14 },
];

const GRASS_CLEAN_CENTERS: readonly TileCell[] = [
  { col: 1, row: 1 },
  { col: 5, row: 1 },
  { col: 1, row: 5 },
  { col: 5, row: 5 },
  { col: 1, row: 9 },
  { col: 5, row: 9 },
];

const GRASS_TEXTURED_INTERIORS: readonly TileCell[] = (() => {
  const list: TileCell[] = [];
  for (let row = 0; row <= 7; row++) {
    for (let col = 8; col <= 11; col++) {
      list.push({ col, row });
    }
  }
  return list;
})();

/** Maps a 4-bit cardinal mask onto a verified cell in `grass-tiles.png` (12x16). */
export function resolveGrassTileCell(
  mask: number,
  tx: number,
  ty: number,
  variant: GrassVariant = 'standard'
): TileCell {
  const h = tileHash(tx, ty);
  const blocks = variant === 'lush' ? GRASS_LUSH_BLOCKS : GRASS_BLOCKS;
  const blk = blocks[h % blocks.length];

  switch (mask & 15) {
    case 0:
      return { col: 10, row: 14 };
    case 1: // N only (bottom cap)
      return h % 2 === 0 ? { col: 0, row: 15 } : { col: 10, row: 15 };
    case 2: // E only (left cap)
      return h % 2 === 0 ? { col: 4, row: 13 } : { col: 9, row: 14 };
    case 3: // N+E (bottom-left corner)
      return { col: blk.c, row: blk.r + 2 };
    case 4: // S only (top cap)
      return h % 2 === 0 ? { col: 0, row: 12 } : { col: 10, row: 13 };
    case 5: // N+S (vertical strip)
      return GRASS_VERT_STRIPS[h % GRASS_VERT_STRIPS.length];
    case 6: // E+S (top-left corner)
      return { col: blk.c, row: blk.r };
    case 7: // N+E+S (left edge)
      return { col: blk.c, row: blk.r + 1 };
    case 8: // W only (right cap)
      return h % 2 === 0 ? { col: 7, row: 13 } : { col: 11, row: 14 };
    case 9: // N+W (bottom-right corner)
      return { col: blk.c + 2, row: blk.r + 2 };
    case 10: // E+W (horizontal strip)
      return GRASS_HORIZ_STRIPS[h % GRASS_HORIZ_STRIPS.length];
    case 11: // N+E+W (bottom edge)
      return { col: blk.c + 1, row: blk.r + 2 };
    case 12: // S+W (top-right corner)
      return { col: blk.c + 2, row: blk.r };
    case 13: // N+S+W (right edge)
      return { col: blk.c + 2, row: blk.r + 1 };
    case 14: // E+S+W (top edge)
      return { col: blk.c + 1, row: blk.r };
    case 15:
    default: {
      if (variant === 'lush') {
        return GRASS_TEXTURED_INTERIORS[(h >>> 3) % GRASS_TEXTURED_INTERIORS.length];
      }
      const bucket = (h >>> 3) % 100;
      if (bucket < 65) {
        return GRASS_CLEAN_CENTERS[h % GRASS_CLEAN_CENTERS.length];
      }
      return GRASS_TEXTURED_INTERIORS[(h >>> 5) % GRASS_TEXTURED_INTERIORS.length];
    }
  }
}

/* ===========================
   Browser Image Loader & Palette Remapper
   =========================== */

type SheetSource = HTMLCanvasElement | HTMLImageElement;

interface AtlasState {
  started: boolean;
  grassOverworld: SheetSource | null;
  grassArena: SheetSource | null;
  dirtOverworld: SheetSource | null;
}

const atlasState: AtlasState = {
  started: false,
  grassOverworld: null,
  grassArena: null,
  dirtOverworld: null,
};

function remapSheetPalette(
  img: HTMLImageElement,
  palette: readonly PalettePair[]
): SheetSource {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return img;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] <= 10) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      let bestDst = palette[0][1];
      let bestDist = Infinity;
      for (let p = 0; p < palette.length; p++) {
        const src = palette[p][0];
        const dr = r - src[0];
        const dg = g - src[1];
        const db = b - src[2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bestDist) {
          bestDist = d;
          bestDst = palette[p][1];
        }
      }
      data[i] = bestDst[0];
      data[i + 1] = bestDst[1];
      data[i + 2] = bestDst[2];
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas;
  } catch {
    return img;
  }
}

export function ensureTileSheetsLoaded(): void {
  if (atlasState.started) return;
  if (
    typeof window === 'undefined' ||
    typeof Image === 'undefined' ||
    typeof document === 'undefined'
  ) {
    return;
  }
  atlasState.started = true;

  const grassImg = new Image();
  grassImg.onload = () => {
    atlasState.grassOverworld = remapSheetPalette(grassImg, GRASS_SRC_OW_PALETTE);
    atlasState.grassArena = remapSheetPalette(grassImg, GRASS_SRC_ARENA_PALETTE);
  };
  grassImg.src = '/assets/tiles/grass-tiles.png';

  const dirtImg = new Image();
  dirtImg.onload = () => {
    atlasState.dirtOverworld = remapSheetPalette(dirtImg, DIRT_SRC_OW_PALETTE);
  };
  dirtImg.src = '/assets/tiles/dirt-tiles.png';
}

export function drawGrassSpriteTile(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  mask: number,
  tx: number,
  ty: number,
  variant: GrassVariant = 'standard',
  paletteMode: GrassPaletteMode = 'overworld'
): boolean {
  ensureTileSheetsLoaded();
  const sheet =
    paletteMode === 'arena' ? atlasState.grassArena : atlasState.grassOverworld;
  if (!sheet) return false;

  const cell = resolveGrassTileCell(mask, tx, ty, variant);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    sheet,
    cell.col * TILE_SRC_SIZE,
    cell.row * TILE_SRC_SIZE,
    TILE_SRC_SIZE,
    TILE_SRC_SIZE,
    Math.floor(ox),
    Math.floor(oy),
    Math.ceil(size),
    Math.ceil(size)
  );
  return true;
}

export function drawDirtSpriteTile(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  mask: number,
  tx: number,
  ty: number
): boolean {
  ensureTileSheetsLoaded();
  const sheet = atlasState.dirtOverworld;
  if (!sheet) return false;

  const cell = resolveDirtTileCell(mask, tx, ty);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    sheet,
    cell.col * TILE_SRC_SIZE,
    cell.row * TILE_SRC_SIZE,
    TILE_SRC_SIZE,
    TILE_SRC_SIZE,
    Math.floor(ox),
    Math.floor(oy),
    Math.ceil(size),
    Math.ceil(size)
  );
  return true;
}
