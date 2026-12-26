import { describe, expect, it } from 'vitest';
import { WORLD_TILES } from '../data/worldMap';
import {
  BIT_E,
  BIT_N,
  BIT_S,
  BIT_W,
  computeCardinalMask,
  DIRT_SHEET_COLS,
  DIRT_SHEET_ROWS,
  GRASS_SHEET_COLS,
  GRASS_SHEET_ROWS,
  resolveDirtTileCell,
  resolveGrassTileCell,
} from '../engine/tileAtlas';
import { WorldTileType } from '../types/game';

/** Exact occupied 16x16 cell maps verified from the PNG spritesheets */
const GRASS_VALID_ROWS: readonly string[] = [
  '+++.+++.####',
  '+#+.+#+.####',
  '+++.+++.####',
  '........####',
  '+++.+++.####',
  '+#+.+#+.####',
  '+++.+++.####',
  '........####',
  '+++.+++.....',
  '+#+.+#+.++++',
  '+++.+++.+..+',
  '........++++',
  '+...........',
  '++..++++..+.',
  '++...++..+++',
  '+.........+.',
];

const DIRT_VALID_ROWS: readonly string[] = [
  '####.+++.+++',
  '####.+#+.+#+',
  '####.+++.+++',
  '............',
  '++++..+..++.',
  '.++..+++.++.',
  '......+..+..',
];

const isGrassTileOccupied = (col: number, row: number): boolean =>
  row >= 0 &&
  row < GRASS_SHEET_ROWS &&
  col >= 0 &&
  col < GRASS_SHEET_COLS &&
  GRASS_VALID_ROWS[row][col] !== '.';

const isDirtTileOccupied = (col: number, row: number): boolean =>
  row >= 0 &&
  row < DIRT_SHEET_ROWS &&
  col >= 0 &&
  col < DIRT_SHEET_COLS &&
  DIRT_VALID_ROWS[row][col] !== '.';

const isGrassConnected = (t: WorldTileType): boolean =>
  t !== 'cobble' && t !== 'water' && t !== 'bridge' && t !== 'fountain';

describe('Tile Atlas & Neighbor Autotiler', () => {
  it('maps every grass mask (0..15) and variant to an occupied in-bounds cell', () => {
    for (const variant of ['standard', 'lush'] as const) {
      for (let mask = 0; mask <= 15; mask++) {
        for (let ty = 0; ty < 6; ty++) {
          for (let tx = 0; tx < 10; tx++) {
            const cell = resolveGrassTileCell(mask, tx, ty, variant);
            expect(
              isGrassTileOccupied(cell.col, cell.row),
              `Invalid grass cell (${cell.col},${cell.row}) for mask=${mask} variant=${variant} at (${tx},${ty})`
            ).toBe(true);
          }
        }
      }
    }
  });

  it('maps every dirt mask (0..15) to an occupied in-bounds cell', () => {
    for (let mask = 0; mask <= 15; mask++) {
      for (let ty = 0; ty < 6; ty++) {
        for (let tx = 0; tx < 10; tx++) {
          const cell = resolveDirtTileCell(mask, tx, ty);
          expect(
            isDirtTileOccupied(cell.col, cell.row),
            `Invalid dirt cell (${cell.col},${cell.row}) for mask=${mask} at (${tx},${ty})`
          ).toBe(true);
        }
      }
    }
  });

  it('returns deterministic tile selections for identical coordinates', () => {
    for (let mask = 0; mask <= 15; mask++) {
      expect(resolveGrassTileCell(mask, 7, 13, 'standard')).toEqual(
        resolveGrassTileCell(mask, 7, 13, 'standard')
      );
      expect(resolveGrassTileCell(mask, 7, 13, 'lush')).toEqual(
        resolveGrassTileCell(mask, 7, 13, 'lush')
      );
      expect(resolveDirtTileCell(mask, 17, 10)).toEqual(
        resolveDirtTileCell(mask, 17, 10)
      );
    }
  });

  it('computes accurate cardinal masks on real WORLD_TILES landmarks', () => {
    // Isolated ',' grass tuft inside cobble plaza at (15, 6) -> mask 0
    expect(WORLD_TILES[6][15]).toBe('grass2');
    expect(computeCardinalMask(WORLD_TILES, 15, 6, isGrassConnected, true)).toBe(0);

    // Vertical 2-tile-wide path boulevard: left edge (17,10) = N+E+S (7), right edge (18,10) = N+S+W (13)
    expect(WORLD_TILES[10][17]).toBe('path');
    expect(WORLD_TILES[10][18]).toBe('path');
    expect(computeCardinalMask(WORLD_TILES, 17, 10, (t) => t === 'path', true)).toBe(
      BIT_N | BIT_E | BIT_S
    );
    expect(computeCardinalMask(WORLD_TILES, 18, 10, (t) => t === 'path', true)).toBe(
      BIT_N | BIT_S | BIT_W
    );

    // Horizontal dirt path strip at (5,13) -> E+W (10)
    expect(WORLD_TILES[13][5]).toBe('path');
    expect(computeCardinalMask(WORLD_TILES, 5, 13, (t) => t === 'path', true)).toBe(
      BIT_E | BIT_W
    );

    // Null grid fallback yields full interior (15)
    expect(computeCardinalMask(null, 0, 0, isGrassConnected, true)).toBe(15);
  });
});
