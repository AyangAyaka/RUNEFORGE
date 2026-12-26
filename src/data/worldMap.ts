import { NpcDef, WorldTileType } from '../types/game';

export const WORLD_WIDTH = 36;
export const WORLD_HEIGHT = 28;
export const TILE_SIZE = 32;

const SYMBOL_TO_TILE: Record<string, WorldTileType> = {
  '.': 'grass',
  ',': 'grass2',
  'f': 'flower',
  'p': 'path',
  'c': 'cobble',
  'w': 'water',
  'b': 'bridge',
  'T': 'tree',
  '#': 'wall',
  'B': 'roof_blue',
  'R': 'roof_red',
  'G': 'roof_green',
  'D': 'door',
  'O': 'fountain',
  'i': 'torch',
  's': 'sign',
  'u': 'ruin',
  '=': 'fence',
};

// Exact 36 columns x 28 rows map for Desa Akademi & Hutan Rune
const RAW_MAP: string[] = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TT..,..f..TTTTBBBBBBBBTTTT..,..f..TT',
  'T..f..,...TTT.BBBBBBBB.TTT...,..f..T',
  'T.,..T..,..T..########..T..,..T.,..T',
  'T..,..f.,..T..###DD###..T..,..f.,..T',
  'T.f..,..,..i..cccccccc..i..,..,..f.T',
  'T..,..T..,....c,cccc,c....,..T..,..T',
  'TT..,..f..s...cciccicc...s..f..,..TT',
  'T..RRRRRR.....cccccccc.....GGGGGG..T',
  'T..RRRRRR.....c..pp..c.....GGGGGG..T',
  'T..##DD##.....c..pp..c.....##DD##..T',
  'T..cccccc..f..c..pp..c..f..cccccc..T',
  'T..c,cc,c.....c..pp..c.....c,cc,c..T',
  'T..ppppppppp..cccccccc..ppppppppp..T',
  'T..f..,.pppp..cc,cc,cc..pppp.,..f..T',
  'T..,..T..ppp..cccOOccc..ppp..T..,..T',
  'T.f..,..T..p..cc,cc,cc..p..T..,..f.T',
  'T..,..,..f.s..cccccccc..s.f..,..,..T',
  'T..====..www..===pp===..www..====..T',
  'TT.,..f.wwwww.c..pp..c.wwwww.f..,.TT',
  'T..f..,..www..c..pp..c..www..,..f..T',
  'T..,..T..www..b..pp..b..www..T..,..T',
  'T.f..,..f.w...c..pp..c...w.f..,..f.T',
  'T..T..u..,....i.cccc.i....,u..T..T.T',
  'T..,..u..f..u..cccccc..u..f..u..,..T',
  'T..T..,..u..T..c,uu,c..T..u..,..T..T',
  'TT..,..f..T...c..uu..c...T..f..,..TT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
];

export const WORLD_TILES: WorldTileType[][] = RAW_MAP.map((row) =>
  row.padEnd(WORLD_WIDTH, 'T').slice(0, WORLD_WIDTH).split('').map((ch) => SYMBOL_TO_TILE[ch] ?? 'grass')
);

const SOLID_TILES = new Set<WorldTileType>([
  'water',
  'tree',
  'wall',
  'roof_blue',
  'roof_red',
  'roof_green',
  'fountain',
  'fence',
  'sign',
]);

export const WORLD_NPCS: NpcDef[] = [
  {
    id: 'aldric',
    name: 'Archmage Aldric',
    role: 'Kepala Akademi Rune',
    x: 18,
    y: 7,
    dir: 'S',
    robeColor: '#3a4f9e',
    accentColor: '#f5cf74',
    hairColor: '#e2e8f0',
    skinColor: '#f0c29e',
    hatStyle: 'wizard',
    greeting: [
      'Selamat datang di Akademi Rune, calon penyihir kode!',
      'Di sini sihir bukan sekadar mantra—melainkan logika terstruktur yang memberi jiwa pada Familiar milikmu.',
    ],
    questIds: ['q1_langkah', 'q2_kristal', 'q3_jembatan', 'q4_tangga', 'q8_boss'],
  },
  {
    id: 'pip',
    name: 'Pedagang Pip',
    role: 'Pemilik Toko & Lemari',
    x: 6,
    y: 12,
    dir: 'S',
    robeColor: '#b55634',
    accentColor: '#fde68a',
    hairColor: '#6b4226',
    skinColor: '#d9a176',
    hatStyle: 'beret',
    greeting: [
      'Halo, petualang! Punya Gold dari hasil quest?',
      'Coba koleksi jubah, topi penyihir, dan skin Familiar terbaru di toko Pip!',
    ],
    questIds: [],
    isShop: true,
  },
  {
    id: 'lira',
    name: 'Mentor Lira',
    role: 'Instruktur Logika & Sensor',
    x: 29,
    y: 12,
    dir: 'S',
    robeColor: '#2f7a53',
    accentColor: '#86efac',
    hairColor: '#7b4ca0',
    skinColor: '#f8d9c0',
    hatStyle: 'hood',
    greeting: [
      'Hei! Familiar yang pintar bukan cuma hafal jalan, tapi bisa membaca situasi dengan sensor.',
      'Mari kita latih logika if/else dan variabel bersama!',
    ],
    questIds: ['q5_insting', 'q7_gerbang'],
  },
  {
    id: 'bram',
    name: 'Penjaga Bram',
    role: 'Pengawal Hutan Rune',
    x: 18,
    y: 23,
    dir: 'N',
    robeColor: '#64748b',
    accentColor: '#38bdf8',
    hairColor: '#2c221e',
    skinColor: '#b87a4b',
    hatStyle: 'helm',
    greeting: [
      'Hati-hati di selatan! Rune Slime mulai berkeliaran di sekitar reruntuhan kuno.',
      'Gunakan perulangan while dan perintah serang() untuk menjaga hutan kita—atau berlatih bebas di Arena Sandbox!',
    ],
    questIds: ['q6_slime', 'q_sandbox'],
  },
];

export const WORLD_SIGNS: { x: number; y: number; text: string }[] = [
  { x: 10, y: 7, text: 'Barat: Toko Kosmetik Pip • Utara: Akademi Rune' },
  { x: 25, y: 7, text: 'Timur: Taman Pelatihan Mentor Lira' },
  { x: 11, y: 17, text: 'Selatan: Gerbang Hutan Rune & Reruntuhan Kuno' },
  { x: 24, y: 17, text: 'Tips: Tekan [Q] untuk buka Daftar Quest & Fast-Launch!' },
];

export const DEFAULT_SPAWN = { x: 18, y: 13, dir: 'N' as const };

export function isWorldWalkable(x: number, y: number): boolean {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= WORLD_WIDTH || ty >= WORLD_HEIGHT) return false;
  const tile = WORLD_TILES[ty][tx];
  if (SOLID_TILES.has(tile)) return false;
  // Don't walk directly through NPC center tile
  if (WORLD_NPCS.some((n) => n.x === tx && n.y === ty)) return false;
  return true;
}

export function getZoneName(x: number, y: number): string {
  if (y <= 8 && x >= 11 && x <= 25) return 'Halaman Akademi Rune';
  if (x <= 11 && y >= 7 && y <= 16) return 'Toko Curios Pip';
  if (x >= 24 && y >= 7 && y <= 16) return 'Taman Pelatihan Familiar';
  if (y >= 19) return 'Hutan Rune & Reruntuhan';
  return 'Alun-Alun Desa Akademi';
}
