import { FamiliarDef, HairStyleId, PresetConfig, ShopItem } from '../types/game';

export const PLAYER_PRESETS: PresetConfig[] = [
  {
    id: 'explorer',
    name: 'Pemula Total',
    subtitle: 'Explorer • Nol Pengalaman',
    badge: 'Ramah Pemula',
    defaultMode: 'block',
    autoHint: true,
    description:
      'Cocok untuk anak-anak atau siapa pun yang belum pernah menyentuh kode. Fokus membangun pola pikir logika lewat Rune-Block visual!',
    perks: [
      'Mulai di mode Rune-Block penuh (bebas salah ketik)',
      'Petunjuk otomatis muncul lebih cepat saat macet',
      'Kapan saja bebas beralih ke mode Hybrid atau Python',
    ],
  },
  {
    id: 'learner',
    name: 'Pelajar & Umum',
    subtitle: 'Learner • Penjelajah Seimbang',
    badge: 'Rekomendasi',
    defaultMode: 'hybrid',
    autoHint: false,
    description:
      'Cocok untuk pelajar, mahasiswa, atau umum. Susun Rune-Block sambil langsung melihat kode Python aslinya terbentuk di sebelah kanan!',
    perks: [
      'Mulai di mode Hybrid (Block + Live Python Preview)',
      'Membiasakan mata membaca sintaks Python secara alami',
      'Level & quest tetap sama dengan akses Grimoire lengkap',
    ],
  },
  {
    id: 'coder',
    name: 'Sudah Pernah Ngoding',
    subtitle: 'Coder • Langsung Tulis Kode',
    badge: 'Tantangan',
    defaultMode: 'code',
    autoHint: false,
    description:
      'Cocok untuk kamu yang sudah mengenal logika dasar atau bahasa lain. Langsung kendalikan Familiar dengan mengetik Python!',
    perks: [
      'Mulai langsung di editor Python (plus tombol cepat)',
      'Langsung mengejar achievement Penyihir Python',
      'Rune-Block tetap bisa dibuka jika ingin mengecek logika',
    ],
  },
];

export const SKIN_TONES = [
  '#f8d9c0',
  '#f0c29e',
  '#d9a176',
  '#b87a4b',
  '#8c5530',
  '#633b22',
];

export const HAIR_STYLES: { id: HairStyleId; label: string }[] = [
  { id: 'spiky', label: 'Berdiri (Spiky)' },
  { id: 'bob', label: 'Pendek Rapi' },
  { id: 'long', label: 'Panjang' },
  { id: 'bun', label: 'Sanggul Mage' },
  { id: 'curly', label: 'Keriting' },
];

export const HAIR_COLORS = [
  '#2c221e',
  '#6b4226',
  '#d4a64a',
  '#b94a38',
  '#3e6ea8',
  '#7b4ca0',
  '#d6d9e4',
  '#357a5b',
];

export const FAMILIARS: FamiliarDef[] = [
  {
    id: 'ember_golem',
    name: 'Ignis',
    species: 'Ember Golem',
    element: 'Api',
    color: '#e85d26',
    accent: '#ffd166',
    description: 'Golem batu kecil berhati lava. Tahan banting dan penuh semangat di garis depan!',
  },
  {
    id: 'moss_sprite',
    name: 'Lumi',
    species: 'Moss Sprite',
    element: 'Alam',
    color: '#3ec76f',
    accent: '#dcfce7',
    description: 'Roh hutan lincah berdaun bercahaya. Gesit menelusuri lorong dan menyukai kristal.',
  },
  {
    id: 'crystal_owl',
    name: 'Aether',
    species: 'Crystal Owl',
    element: 'Arcane',
    color: '#4cc9f0',
    accent: '#e0f2fe',
    description: 'Burung hantu kristal yang cerdas. Simbol kebijaksanaan Akademi Kode.',
  },
];

export const SHOP_ITEMS: ShopItem[] = [
  // Starter Robes (owned by default)
  {
    id: 'robe_apprentice',
    name: 'Jubah Murid Biru',
    category: 'robe',
    price: 0,
    minLevel: 1,
    rarity: 'common',
    description: 'Seragam standar Akademi Rune. Nyaman dipakai jalan jauh.',
    previewColor: '#3a5ba0',
    accentColor: '#d4a64a',
  },
  {
    id: 'robe_forest',
    name: 'Jubah Penjelajah Hutan',
    category: 'robe',
    price: 0,
    minLevel: 1,
    rarity: 'common',
    description: 'Jubah hijau lumut ringan untuk bertualang di Hutan Rune.',
    previewColor: '#2f7a53',
    accentColor: '#e2c275',
  },
  // Purchasable Robes
  {
    id: 'robe_crimson',
    name: 'Jubah Pyromancer',
    category: 'robe',
    price: 240,
    minLevel: 3,
    rarity: 'rare',
    description: 'Jubah merah bara berlis emas. Favorit para penyihir perulangan!',
    previewColor: '#b53434',
    accentColor: '#f5cf74',
  },
  {
    id: 'robe_amethyst',
    name: 'Jubah Oracle Ungu',
    category: 'robe',
    price: 480,
    minLevel: 5,
    rarity: 'rare',
    description: 'Ditenun dengan benang kristal untuk mereka yang jago logika kondisi.',
    previewColor: '#6f3aa8',
    accentColor: '#7dd3fc',
  },
  {
    id: 'robe_archmage',
    name: 'Jubah Archmage Emas',
    category: 'robe',
    price: 1050,
    minLevel: 7,
    rarity: 'epic',
    description: 'Jubah kebesaran beraksen emas murni. Bukti kecintaan pada kode yang rapi.',
    previewColor: '#1f2847',
    accentColor: '#facc15',
  },

  // Starter Hats
  {
    id: 'hat_none',
    name: 'Tanpa Penutup Kepala',
    category: 'hat',
    price: 0,
    minLevel: 1,
    rarity: 'common',
    description: 'Biarkan gaya rambutmu terlihat jelas!',
    previewColor: 'transparent',
    accentColor: 'transparent',
  },
  {
    id: 'hat_band',
    name: 'Ikat Kepala Murid',
    category: 'hat',
    price: 0,
    minLevel: 1,
    rarity: 'common',
    description: 'Ikat kepala kain klasik agar fokus saat menyusun mantra.',
    previewColor: '#d4a64a',
    accentColor: '#fef3c7',
  },
  // Purchasable Hats
  {
    id: 'hat_wizard',
    name: 'Topi Penyihir Runic',
    category: 'hat',
    price: 180,
    minLevel: 2,
    rarity: 'rare',
    description: 'Topi runcing ikonik Akademi dengan pita emas berkilau.',
    previewColor: '#2c3d75',
    accentColor: '#f5cf74',
  },
  {
    id: 'hat_hood',
    name: 'Tudung Penjaga',
    category: 'hat',
    price: 360,
    minLevel: 4,
    rarity: 'rare',
    description: 'Tudung misterius untuk patroli malam di Hutan Slime.',
    previewColor: '#235943',
    accentColor: '#86efac',
  },
  {
    id: 'hat_crown',
    name: 'Mahkota Bintang',
    category: 'hat',
    price: 850,
    minLevel: 7,
    rarity: 'epic',
    description: 'Mahkota mungil bercahaya bintang bagi pemburu efisiensi 3★.',
    previewColor: '#eab308',
    accentColor: '#7dd3fc',
  },

  // Familiar Skins
  {
    id: 'skin_default',
    name: 'Warna Asli Familiar',
    category: 'familiar_skin',
    price: 0,
    minLevel: 1,
    rarity: 'common',
    description: 'Penampilan klasik sahabat setia pilihanmu.',
    previewColor: '#4cc9f0',
    accentColor: '#f5cf74',
    familiarId: 'all',
  },
  {
    id: 'skin_frost',
    name: 'Skin Es Arktik',
    category: 'familiar_skin',
    price: 260,
    minLevel: 3,
    rarity: 'rare',
    description: 'Aura kristal salju yang sejuk dan elegan untuk semua Familiar.',
    previewColor: '#38bdf8',
    accentColor: '#e0f2fe',
    familiarId: 'all',
  },
  {
    id: 'skin_astral',
    name: 'Skin Astral Nebula',
    category: 'familiar_skin',
    price: 420,
    minLevel: 5,
    rarity: 'rare',
    description: 'Balutan cahaya kosmik ungu-biru untuk semua jenis Familiar.',
    previewColor: '#8b5cf6',
    accentColor: '#67e8f9',
    familiarId: 'all',
  },
  {
    id: 'skin_gold',
    name: 'Skin Emas Legendaris',
    category: 'familiar_skin',
    price: 750,
    minLevel: 6,
    rarity: 'epic',
    description: 'Lapisan rune emas berkilauan yang membuat Familiar tampil mewah!',
    previewColor: '#f59e0b',
    accentColor: '#fef08a',
    familiarId: 'all',
  },
];

export const DEFAULT_OWNED_ITEMS = [
  'robe_apprentice',
  'robe_forest',
  'hat_none',
  'hat_band',
  'skin_default',
];

export const FANTASY_NAME_SUGGESTIONS = [
  'Arka',
  'Lyra',
  'Kael',
  'Nara',
  'Raka',
  'Sera',
  'Dion',
  'Tala',
  'Bima',
  'Zera',
  'Vino',
  'Mika',
];

export function getShopItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.id === id);
}

export function getFamiliarDef(id: string): FamiliarDef {
  return FAMILIARS.find((f) => f.id === id) ?? FAMILIARS[0];
}
