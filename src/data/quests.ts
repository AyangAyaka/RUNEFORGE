import { ArenaTileType, QuestDefinition, RuneBlock } from '../types/game';

const TILE_MAP: Record<string, ArenaTileType> = {
  '.': 'floor',
  's': 'stone',
  '#': 'wall',
  'w': 'water',
  'b': 'bridge',
  'g': 'grass',
  'P': 'portal',
  'G': 'gate',
  'x': 'trap',
};

function parseArena(rows: string[]): ArenaTileType[][] {
  return rows.map((r) => r.split('').map((ch) => TILE_MAP[ch] ?? 'floor'));
}

let uidCounter = 1;
const bid = (prefix = 'b') => `${prefix}_${uidCounter++}`;

const mk = (
  type: RuneBlock['type'],
  extra: Partial<RuneBlock> = {}
): RuneBlock => ({
  id: bid(type),
  type,
  ...extra,
});

export const QUESTS: QuestDefinition[] = [
  {
    id: 'q1_langkah',
    order: 1,
    chapter: 1,
    title: 'Langkah Pertama Familiar',
    conceptTag: 'Urutan (Sequence)',
    npcId: 'aldric',
    difficulty: 1,
    recommendedMode: 'block',
    narrativeIntro: [
      'Ujian pertamamu sangat sederhana: panggil Familiar milikmu dan arahkan menuju Portal Rune bercahaya di sudut timur laut!',
      'Ingat, komputer menjalankan perintah satu per satu dari atas ke bawah. Gunakan maju() dan belok_kiri().',
    ],
    objectiveSummary: 'Arahkan Familiar memasuki Portal Rune.',
    learningGoal: 'Memahami eksekusi berurutan (Sequence) dan arah hadap Familiar.',
    allowedBlocks: ['move', 'turn_left', 'turn_right'],
    starterBlocks: [mk('move'), mk('move')],
    starterCode: `# Arahkan Familiar ke Portal Rune!\nmaju()\nmaju()\n`,
    referenceBlocks: [
      mk('move'),
      mk('move'),
      mk('move'),
      mk('turn_left'),
      mk('move'),
      mk('move'),
    ],
    referenceCode: `maju()\nmaju()\nmaju()\nbelok_kiri()\nmaju()\nmaju()`,
    parLines: 6,
    grid: {
      width: 7,
      height: 5,
      tiles: parseArena([
        '#######',
        '#...P.#',
        '#.##..#',
        '#.....#',
        '#######',
      ]),
      start: { x: 1, y: 3, dir: 'E' },
      portal: { x: 4, y: 1 },
      crystals: [],
      enemies: [],
      switches: [],
    },
    hints: [
      {
        level: 1,
        title: 'Arah Awal Familiar',
        text: 'Familiar mulai menghadap ke Timur (kanan). Hitung berapa petak lurus sebelum harus berbelok ke atas!',
      },
      {
        level: 2,
        title: 'Berbelok ke Utara',
        text: 'Setelah 3 kali maju(), gunakan belok_kiri() agar menghadap ke atas, lalu maju 2 kali lagi ke Portal.',
      },
      {
        level: 3,
        title: 'Contoh Solusi Penuh',
        text: 'Berikut susunan perintah lengkap untuk mencapai Portal (6 baris):',
        snippet: `maju()\nmaju()\nmaju()\nbelok_kiri()\nmaju()\nmaju()`,
      },
    ],
    rewards: { xp: 60, gold: 40, unlockConcept: 'Urutan (Sequence)' },
  },
  {
    id: 'q2_kristal',
    order: 2,
    chapter: 1,
    title: 'Panen Kristal Pagi',
    conceptTag: 'Urutan + Aksi',
    npcId: 'aldric',
    difficulty: 1,
    recommendedMode: 'block',
    narrativeIntro: [
      'Bagus sekali! Sekarang Akademi membutuhkan 3 Kristal Rune untuk menyalakan menara utama.',
      'Portal tidak akan terbuka sebelum semua kristal terkumpul. Gunakan ambil() tepat saat berdiri di atas kristal!',
    ],
    objectiveSummary: 'Kumpulkan 3 Kristal Rune lalu masuki Portal.',
    learningGoal: 'Menggabungkan navigasi dengan perintah aksi ambil().',
    allowedBlocks: ['move', 'turn_left', 'turn_right', 'collect'],
    starterBlocks: [mk('move'), mk('collect')],
    starterCode: `# Kumpulkan semua 3 kristal sebelum masuk Portal!\nmaju()\nambil()\n`,
    referenceBlocks: [
      mk('move'),
      mk('collect'),
      mk('move'),
      mk('move'),
      mk('collect'),
      mk('move'),
      mk('turn_left'),
      mk('move'),
      mk('collect'),
      mk('turn_right'),
      mk('move'),
    ],
    referenceCode: `maju()\nambil()\nmaju()\nmaju()\nambil()\nmaju()\nbelok_kiri()\nmaju()\nambil()\nbelok_kanan()\nmaju()`,
    parLines: 11,
    grid: {
      width: 8,
      height: 5,
      tiles: parseArena([
        '########',
        '#....sP#',
        '#sssss##',
        '#......#',
        '########',
      ]),
      start: { x: 1, y: 2, dir: 'E' },
      portal: { x: 6, y: 1 },
      crystals: [
        { x: 2, y: 2 },
        { x: 4, y: 2 },
        { x: 5, y: 1 },
      ],
      enemies: [],
      switches: [],
      requireAllCrystals: true,
    },
    hints: [
      {
        level: 1,
        title: 'Cek Posisi Kristal',
        text: 'Kristal pertama hanya 1 langkah di depanmu, kristal kedua berjarak 2 langkah setelahnya.',
      },
      {
        level: 2,
        title: 'Tikungan Menuju Portal',
        text: 'Di ujung lorong (petak batu ke-5), belok_kiri() lalu maju() untuk mengambil kristal ke-3, kemudian belok_kanan() dan maju().',
      },
      {
        level: 3,
        title: 'Contoh Solusi Penuh',
        text: 'Gunakan urutan berikut untuk meraih 3★:',
        snippet: `maju()\nambil()\nmaju()\nmaju()\nambil()\nmaju()\nbelok_kiri()\nmaju()\nambil()\nbelok_kanan()\nmaju()`,
      },
    ],
    rewards: { xp: 80, gold: 55, unlockConcept: 'Aksi Familiar (ambil)' },
    requires: ['q1_langkah'],
  },
  {
    id: 'q3_jembatan',
    order: 3,
    chapter: 1,
    title: 'Jembatan Berulang',
    conceptTag: 'Perulangan for',
    npcId: 'aldric',
    difficulty: 1,
    recommendedMode: 'hybrid',
    narrativeIntro: [
      'Menulis maju() dan ambil() berulang kali itu melelahkan, bukan? Penyihir cerdas menggunakan Perulangan (for loop)!',
      'Kumpulkan 5 kristal di sepanjang Jembatan Rune dengan kode se-ringkas mungkin untuk meraih 3★ dan achievement Anti-Capek!',
    ],
    objectiveSummary: 'Kumpulkan 5 kristal di jembatan lalu masuk Portal (Target ≤ 4 baris!).',
    learningGoal: 'Menggunakan for i in range(N): untuk menghindari pengulangan manual.',
    allowedBlocks: ['move', 'collect', 'repeat'],
    starterBlocks: [
      mk('repeat', { count: 5, children: [mk('move')] }),
    ],
    starterCode: `# Gunakan for loop agar ringkas (maks 4 baris untuk 3★)!\nfor i in range(5):\n  maju()\n`,
    referenceBlocks: [
      mk('repeat', { count: 5, children: [mk('move'), mk('collect')] }),
      mk('move'),
    ],
    referenceCode: `for i in range(5):\n  maju()\n  ambil()\nmaju()`,
    parLines: 4,
    grid: {
      width: 9,
      height: 5,
      tiles: parseArena([
        'wwwwwwwww',
        'wwwwwwwww',
        'sbbbbbbbP',
        'wwwwwwwww',
        'wwwwwwwww',
      ]),
      start: { x: 1, y: 2, dir: 'E' },
      portal: { x: 7, y: 2 },
      crystals: [
        { x: 2, y: 2 },
        { x: 3, y: 2 },
        { x: 4, y: 2 },
        { x: 5, y: 2 },
        { x: 6, y: 2 },
      ],
      enemies: [],
      switches: [],
      requireAllCrystals: true,
    },
    hints: [
      {
        level: 1,
        title: 'Cari Pola Berulang',
        text: 'Ada 5 kristal berurutan tepat di depanmu. Polanya selalu sama: maju(), lalu ambil()!',
      },
      {
        level: 2,
        title: 'Masukkan ke Dalam Loop',
        text: 'Taruh maju() dan ambil() di dalam blok "Ulangi 5 kali" (for i in range(5):). Setelah loop selesai, tambah 1 maju() menuju Portal.',
      },
      {
        level: 3,
        title: 'Contoh Solusi Penuh',
        text: 'Hanya 4 baris untuk membersihkan seluruh jembatan:',
        snippet: `for i in range(5):\n  maju()\n  ambil()\nmaju()`,
      },
    ],
    rewards: { xp: 100, gold: 70, unlockConcept: 'Perulangan for' },
    requires: ['q2_kristal'],
  },
  {
    id: 'q4_tangga',
    order: 4,
    chapter: 1,
    title: 'Tangga Menara Akademi',
    conceptTag: 'Loop Majemuk',
    npcId: 'aldric',
    difficulty: 2,
    recommendedMode: 'hybrid',
    narrativeIntro: [
      'Menara Akademi berbentuk tangga batu bertingkat. Kamu tidak perlu menulis puluhan baris perintah!',
      'Temukan satu "pola satu anak tangga" lalu ulangi 4 kali di dalam perulangan for.',
    ],
    objectiveSummary: 'Naiki 4 anak tangga, ambil 4 kristal, dan capai Portal di puncak.',
    learningGoal: 'Mengenali pola geometris berulang dan membungkus multi-aksi dalam loop.',
    allowedBlocks: ['move', 'turn_left', 'turn_right', 'collect', 'repeat'],
    starterBlocks: [
      mk('repeat', {
        count: 4,
        children: [mk('move'), mk('collect')],
      }),
    ],
    starterCode: `# Temukan pola 1 anak tangga, lalu ulangi 4 kali!\nfor i in range(4):\n  maju()\n  ambil()\n`,
    referenceBlocks: [
      mk('repeat', {
        count: 4,
        children: [
          mk('move'),
          mk('collect'),
          mk('turn_left'),
          mk('move'),
          mk('turn_right'),
        ],
      }),
    ],
    referenceCode: `for i in range(4):\n  maju()\n  ambil()\n  belok_kiri()\n  maju()\n  belok_kanan()`,
    parLines: 6,
    grid: {
      width: 7,
      height: 7,
      tiles: parseArena([
        '#######',
        '#####P#',
        '####ss#',
        '###ss##',
        '##ss###',
        '#ss####',
        '#######',
      ]),
      start: { x: 1, y: 5, dir: 'E' },
      portal: { x: 5, y: 1 },
      crystals: [
        { x: 2, y: 5 },
        { x: 3, y: 4 },
        { x: 4, y: 3 },
        { x: 5, y: 2 },
      ],
      enemies: [],
      switches: [],
      requireAllCrystals: true,
    },
    hints: [
      {
        level: 1,
        title: 'Posisi Awal Setiap Tangga',
        text: 'Jika di awal langkahmu menghadap ke Timur, pastikan di akhir langkahmu juga menghadap ke Timur lagi!',
      },
      {
        level: 2,
        title: 'Urutan 1 Anak Tangga',
        text: 'maju() → ambil() → belok_kiri() → maju() → belok_kanan(). Ulangi pola itu 4 kali!',
      },
      {
        level: 3,
        title: 'Contoh Solusi Penuh',
        text: 'Cukup 6 baris untuk menaklukkan seluruh menara:',
        snippet: `for i in range(4):\n  maju()\n  ambil()\n  belok_kiri()\n  maju()\n  belok_kanan()`,
      },
    ],
    rewards: { xp: 120, gold: 85, unlockConcept: 'Pola Loop Majemuk' },
    requires: ['q3_jembatan'],
  },
  {
    id: 'q5_insting',
    order: 5,
    chapter: 1,
    title: 'Insting Si Familiar',
    conceptTag: 'while + if/else',
    npcId: 'lira',
    difficulty: 2,
    recommendedMode: 'hybrid',
    narrativeIntro: [
      'Selamat datang di Taman Pelatihan! Lorong ini penuh tikungan dan kristal yang tersebar acak.',
      'Gunakan while not di_portal(): agar Familiar berjalan terus, dan if/else agar ia otomatis mengambil kristal serta berbelok saat melihat tembok!',
    ],
    objectiveSummary: 'Navigasi otomatis hingga Portal sambil mengambil semua 4 kristal.',
    learningGoal: 'Menggabungkan perulangan while dengan percabangan if/else dan sensor.',
    allowedBlocks: ['move', 'turn_left', 'turn_right', 'collect', 'while', 'if', 'if_else'],
    starterBlocks: [
      mk('while', {
        condition: 'not di_portal()',
        children: [
          mk('if', { condition: 'ada_kristal()', children: [mk('collect')] }),
          mk('move'),
        ],
      }),
    ],
    starterCode: `# Ajari Familiar berbelok otomatis saat ada tembok!\nwhile not di_portal():\n  if ada_kristal():\n    ambil()\n  maju()\n`,
    referenceBlocks: [
      mk('while', {
        condition: 'not di_portal()',
        children: [
          mk('if', { condition: 'ada_kristal()', children: [mk('collect')] }),
          mk('if_else', {
            condition: 'ada_tembok()',
            children: [mk('turn_right')],
            elseChildren: [mk('move')],
          }),
        ],
      }),
    ],
    referenceCode: `while not di_portal():\n  if ada_kristal():\n    ambil()\n  if ada_tembok():\n    belok_kanan()\n  else:\n    maju()`,
    parLines: 7,
    grid: {
      width: 8,
      height: 7,
      tiles: parseArena([
        '########',
        '#......#',
        '######.#',
        '#gggg#.#',
        '#gggg#.#',
        '#gP....#',
        '########',
      ]),
      start: { x: 1, y: 1, dir: 'E' },
      portal: { x: 2, y: 5 },
      crystals: [
        { x: 2, y: 1 },
        { x: 5, y: 1 },
        { x: 6, y: 3 },
        { x: 4, y: 5 },
      ],
      enemies: [],
      switches: [],
      requireAllCrystals: true,
    },
    hints: [
      {
        level: 1,
        title: 'Perhatikan Arah Tikungan',
        text: 'Setiap kali lorong berakhir, belokannya selalu ke KANAN (Timur → Selatan → Barat).',
      },
      {
        level: 2,
        title: 'Gunakan Sensor Tembok',
        text: 'Tambahkan blok "Jika / Selain itu" (if ada_tembok():) — bila ada tembok, belok_kanan(); selain itu, maju()!',
      },
      {
        level: 3,
        title: 'Contoh Solusi Penuh',
        text: 'Skrip navigasi otomatis lengkap (7 baris):',
        snippet: `while not di_portal():\n  if ada_kristal():\n    ambil()\n  if ada_tembok():\n    belok_kanan()\n  else:\n    maju()`,
      },
    ],
    rewards: { xp: 140, gold: 100, unlockConcept: 'while & if/else' },
    requires: ['q4_tangga'],
  },
  {
    id: 'q6_slime',
    order: 6,
    chapter: 1,
    title: 'Patroli Hutan Slime',
    conceptTag: 'Sensor Musuh',
    npcId: 'bram',
    difficulty: 2,
    recommendedMode: 'hybrid',
    narrativeIntro: [
      'Awas! Dua Rune Slime menghalangi jalan patroli Hutan Rune dan mencuri kristal kita.',
      'Gunakan sensor ada_musuh() untuk mendeteksi Slime di petak depan, lalu serang() sebelum melangkah maju!',
    ],
    objectiveSummary: 'Kalahkan 2 Slime, ambil 2 kristal, dan capai Portal.',
    learningGoal: 'Menangani kejadian dinamis (musuh & item) di dalam loop while.',
    allowedBlocks: ['move', 'collect', 'attack', 'while', 'if', 'if_else'],
    starterBlocks: [
      mk('while', {
        condition: 'not di_portal()',
        children: [
          mk('if', { condition: 'ada_kristal()', children: [mk('collect')] }),
          mk('move'),
        ],
      }),
    ],
    starterCode: `# Tambahkan sensor ada_musuh() dan perintah serang()!\nwhile not di_portal():\n  if ada_kristal():\n    ambil()\n  maju()\n`,
    referenceBlocks: [
      mk('while', {
        condition: 'not di_portal()',
        children: [
          mk('if', { condition: 'ada_kristal()', children: [mk('collect')] }),
          mk('if_else', {
            condition: 'ada_musuh()',
            children: [mk('attack')],
            elseChildren: [mk('move')],
          }),
        ],
      }),
    ],
    referenceCode: `while not di_portal():\n  if ada_kristal():\n    ambil()\n  if ada_musuh():\n    serang()\n  else:\n    maju()`,
    parLines: 7,
    grid: {
      width: 9,
      height: 5,
      tiles: parseArena([
        'ggggggggg',
        '#########',
        '#gsggggP#',
        '#########',
        'ggggggggg',
      ]),
      start: { x: 1, y: 2, dir: 'E' },
      portal: { x: 7, y: 2 },
      crystals: [
        { x: 2, y: 2 },
        { x: 5, y: 2 },
      ],
      enemies: [
        { id: 'slime_1', x: 4, y: 2, kind: 'slime', hp: 1 },
        { id: 'slime_2', x: 6, y: 2, kind: 'rune_slime', hp: 1 },
      ],
      switches: [],
      requireAllCrystals: true,
      requireAllEnemies: true,
    },
    hints: [
      {
        level: 1,
        title: 'Cara Menyerang Slime',
        text: 'serang() menyerang 1 petak tepat di depan Familiar. Jika kamu maju() menabrak Slime hidup, misi gagal!',
      },
      {
        level: 2,
        title: 'Prioritaskan Musuh Dulu',
        text: 'Di dalam while, cek if ada_musuh(): serang(), lalu di else: maju(). Setelah Slime kalah, iterasi berikutnya akan maju dengan aman.',
      },
      {
        level: 3,
        title: 'Contoh Solusi Penuh',
        text: 'Kode patroli anti-Slime (7 baris):',
        snippet: `while not di_portal():\n  if ada_kristal():\n    ambil()\n  if ada_musuh():\n    serang()\n  else:\n    maju()`,
      },
    ],
    rewards: { xp: 160, gold: 120, unlockConcept: 'Tempur Otomatis (serang)' },
    requires: ['q5_insting'],
  },
  {
    id: 'q7_gerbang',
    order: 7,
    chapter: 1,
    title: 'Ritual Gerbang Kuno',
    conceptTag: 'Variabel & Saklar',
    npcId: 'lira',
    difficulty: 2,
    recommendedMode: 'code',
    narrativeIntro: [
      'Sekarang saatnya transisi penuh ke Python! Gerbang Sihir di depan Portal hanya boleh dibuka setelah kamu mengumpulkan 3 kristal.',
      'Buat variabel terkumpul = 0, tambahkan +1 setiap kali mengambil kristal, lalu aktifkan() Saklar Rune saat terkumpul >= 3!',
    ],
    objectiveSummary: 'Kumpulkan 3 kristal, aktifkan Saklar Rune dengan variabel, lalu masuk Portal.',
    learningGoal: 'Menggunakan variabel penghitung, operator +=, dan logika gabungan (and).',
    allowedBlocks: ['move', 'collect', 'activate', 'while', 'if', 'set_var', 'inc_var', 'print'],
    starterBlocks: [
      mk('set_var', { varName: 'terkumpul', value: '0' }),
      mk('while', {
        condition: 'not di_portal()',
        children: [
          mk('if', {
            condition: 'ada_kristal()',
            children: [mk('collect'), mk('inc_var', { varName: 'terkumpul', value: '1' })],
          }),
          mk('if', { condition: 'ada_saklar()', children: [mk('activate')] }),
          mk('move'),
        ],
      }),
    ],
    starterCode: `# Simpan jumlah kristal dalam variabel!\nterkumpul = 0\nwhile not di_portal():\n  if ada_kristal():\n    ambil()\n    terkumpul += 1\n  # Cek saklar di sini!\n  maju()\n`,
    referenceBlocks: [
      mk('set_var', { varName: 'terkumpul', value: '0' }),
      mk('while', {
        condition: 'not di_portal()',
        children: [
          mk('if', {
            condition: 'ada_kristal()',
            children: [mk('collect'), mk('inc_var', { varName: 'terkumpul', value: '1' })],
          }),
          mk('if', { condition: 'ada_saklar()', children: [mk('activate')] }),
          mk('move'),
        ],
      }),
    ],
    referenceCode: `terkumpul = 0\nwhile not di_portal():\n  if ada_kristal():\n    ambil()\n    terkumpul += 1\n  if ada_saklar() and terkumpul >= 3:\n    aktifkan()\n  maju()`,
    parLines: 9,
    grid: {
      width: 9,
      height: 5,
      tiles: parseArena([
        '#########',
        '#sssssss#',
        '#sssssGP#',
        '#sssssss#',
        '#########',
      ]),
      start: { x: 1, y: 2, dir: 'E' },
      portal: { x: 7, y: 2 },
      crystals: [
        { x: 2, y: 2 },
        { x: 3, y: 2 },
        { x: 4, y: 2 },
      ],
      enemies: [],
      switches: [
        { id: 'sw_1', x: 5, y: 2, opensGates: [{ x: 6, y: 2 }] },
      ],
      requireAllCrystals: true,
      requireAllSwitches: true,
    },
    hints: [
      {
        level: 1,
        title: 'Peran Saklar Rune',
        text: 'Gerbang Sihir berwarna emas akan terbuka begitu kamu memanggil aktifkan() di petak Saklar.',
      },
      {
        level: 2,
        title: 'Cek Variabel dengan and',
        text: 'Gunakan kondisi: if ada_saklar() and terkumpul >= 3: diikuti aktifkan() (perhatikan spasi indentasi dan titik dua!).',
      },
      {
        level: 3,
        title: 'Contoh Solusi Penuh',
        text: 'Kode ritual gerbang kuno (9 baris):',
        snippet: `terkumpul = 0\nwhile not di_portal():\n  if ada_kristal():\n    ambil()\n    terkumpul += 1\n  if ada_saklar() and terkumpul >= 3:\n    aktifkan()\n  maju()`,
      },
    ],
    rewards: { xp: 180, gold: 140, unlockConcept: 'Variabel & Saklar' },
    requires: ['q6_slime'],
  },
  {
    id: 'q8_boss',
    order: 8,
    chapter: 1,
    title: 'Penjaga Reruntuhan Rune',
    conceptTag: 'Fungsi (def) Finale',
    npcId: 'aldric',
    difficulty: 3,
    recommendedMode: 'code',
    narrativeIntro: [
      'Inilah ujian puncak Chapter 1! Reruntuhan Kuno dipenuhi 2 Slime Penjaga, 2 Saklar Pembuka Gerbang, dan 4 Kristal Suci.',
      'Rangkum semua keahlianmu—buat fungsi pembantu dengan def, lalu kendalikan Familiar menaklukkan seluruh reruntuhan secara otomatis!',
    ],
    objectiveSummary: 'Kalahkan 2 Slime, aktifkan 2 Saklar, kumpulkan 4 kristal, & masuki Portal!',
    learningGoal: 'Menggabungkan def, while, if, sensor aksi, dan navigasi otomatis.',
    allowedBlocks: ['move', 'turn_left', 'turn_right', 'collect', 'attack', 'activate', 'while', 'if', 'if_else'],
    starterBlocks: [
      mk('while', {
        condition: 'not di_portal()',
        children: [
          mk('if', { condition: 'ada_kristal()', children: [mk('collect')] }),
          mk('if', { condition: 'ada_saklar()', children: [mk('activate')] }),
          mk('if', { condition: 'ada_musuh()', children: [mk('attack')] }),
          mk('if_else', {
            condition: 'ada_tembok()',
            children: [mk('turn_right')],
            elseChildren: [mk('move')],
          }),
        ],
      }),
    ],
    starterCode: `# Ujian Puncak Chapter 1!\n# Tips: Bungkus pemeriksaan dalam fungsi def bereskan():\ndef bereskan():\n  if ada_kristal():\n    ambil()\n  # lengkapi saklar & musuh!\n\nwhile not di_portal():\n  bereskan()\n  if ada_tembok():\n    belok_kanan()\n  else:\n    maju()\n`,
    referenceCode: `def bereskan():\n  if ada_kristal():\n    ambil()\n  if ada_saklar():\n    aktifkan()\n  if ada_musuh():\n    serang()\nwhile not di_portal():\n  bereskan()\n  if ada_tembok():\n    belok_kanan()\n  else:\n    maju()`,
    parLines: 14,
    grid: {
      width: 9,
      height: 7,
      tiles: parseArena([
        '#########',
        '#sssssss#',
        '#w#####s#',
        '#w#####s#',
        '#w#####G#',
        '#wPGGsss#',
        '#########',
      ]),
      start: { x: 1, y: 1, dir: 'E' },
      portal: { x: 2, y: 5 },
      crystals: [
        { x: 2, y: 1 },
        { x: 5, y: 1 },
        { x: 7, y: 2 },
        { x: 5, y: 5 },
      ],
      enemies: [
        { id: 'boss_s1', x: 3, y: 1, kind: 'rune_slime', hp: 1 },
        { id: 'boss_s2', x: 7, y: 3, kind: 'rune_slime', hp: 1 },
      ],
      switches: [
        { id: 'bsw_1', x: 4, y: 1, opensGates: [{ x: 7, y: 4 }] },
        { id: 'bsw_2', x: 7, y: 5, opensGates: [{ x: 3, y: 5 }, { x: 4, y: 5 }] },
      ],
      requireAllCrystals: true,
      requireAllEnemies: true,
      requireAllSwitches: true,
    },
    hints: [
      {
        level: 1,
        title: 'Pola Jalur Reruntuhan',
        text: 'Jalur mengelilingi reruntuhan searah jarum jam: Timur → Selatan → Barat. Sama seperti Quest 5!',
      },
      {
        level: 2,
        title: 'Fungsi Pemeriksaan',
        text: 'Di dalam def bereskan(): periksa ada_kristal() → ambil(), ada_saklar() → aktifkan(), dan ada_musuh() → serang().',
      },
      {
        level: 3,
        title: 'Contoh Solusi Penuh',
        text: 'Skrip sang Juara Chapter 1 (13 baris ≤ target 14):',
        snippet: `def bereskan():\n  if ada_kristal():\n    ambil()\n  if ada_saklar():\n    aktifkan()\n  if ada_musuh():\n    serang()\nwhile not di_portal():\n  bereskan()\n  if ada_tembok():\n    belok_kanan()\n  else:\n    maju()`,
      },
    ],
    rewards: { xp: 280, gold: 220, unlockConcept: 'Fungsi (def) & Master Chapter 1' },
    requires: ['q7_gerbang'],
  },
  {
    id: 'q_sandbox',
    order: 9,
    chapter: 1,
    title: 'Arena Latihan Bebas',
    conceptTag: 'Sandbox',
    npcId: 'bram',
    difficulty: 1,
    isSandbox: true,
    recommendedMode: 'hybrid',
    narrativeIntro: [
      'Selamat datang di Arena Latihan Bebas! Di sini kamu bisa bereksperimen tanpa takut gagal.',
      'Coba kombinasi for, while, if/else, variabel, dan cetak() sesukamu!',
    ],
    objectiveSummary: 'Bereksperimen bebas! Ambil kristal, lawan slime, aktifkan saklar, & masuk portal.',
    learningGoal: 'Latihan bebas tanpa tekanan batas baris.',
    allowedBlocks: [
      'move',
      'turn_left',
      'turn_right',
      'collect',
      'attack',
      'activate',
      'wait',
      'repeat',
      'while',
      'if',
      'if_else',
      'set_var',
      'inc_var',
      'print',
    ],
    starterBlocks: [
      mk('print', { value: '"Halo Arena!"' }),
      mk('move'),
    ],
    starterCode: `# Bebas bereksperimen di sini!\ncetak("Halo, RuneForge!")\nmaju()\n`,
    referenceCode: `def patrol():\n  if ada_kristal():\n    ambil()\n  if ada_saklar():\n    aktifkan()\n  if ada_musuh():\n    serang()\nwhile not di_portal():\n  patrol()\n  if ada_tembok():\n    belok_kanan()\n  else:\n    maju()`,
    parLines: 20,
    grid: {
      width: 9,
      height: 7,
      tiles: parseArena([
        '#########',
        '#g.....g#',
        '#.###.#.#',
        '#.#P..#.#',
        '#.#.#G#.#',
        '#.....#.#',
        '#########',
      ]),
      start: { x: 1, y: 1, dir: 'E' },
      portal: { x: 3, y: 3 },
      crystals: [
        { x: 4, y: 1 },
        { x: 7, y: 3 },
        { x: 2, y: 5 },
      ],
      enemies: [{ id: 'sb_s1', x: 6, y: 1, kind: 'slime', hp: 1 }],
      switches: [{ id: 'sb_sw1', x: 6, y: 5, opensGates: [{ x: 5, y: 4 }] }],
    },
    hints: [
      {
        level: 1,
        title: 'Bebas Berkreasi',
        text: 'Gunakan perintah cetak(variabel) untuk melihat isi variabelmu di Konsol Familiar!',
      },
      {
        level: 2,
        title: 'Uji Sensor',
        text: 'Coba cetak(ada_kristal()) atau cetak(jumlah_kristal()) saat berjalan di arena.',
      },
      {
        level: 3,
        title: 'Contoh Eksperimen',
        text: 'Coba potongan kode ini untuk melatih logika loop:',
        snippet: `for i in range(4):\n  if ada_kristal():\n    ambil()\n  maju()\ncetak(jumlah_kristal())`,
      },
    ],
    rewards: { xp: 20, gold: 15 },
  },
];

export const MAIN_QUESTS = QUESTS.filter((q) => !q.isSandbox);

export function getQuestById(id: string): QuestDefinition {
  return QUESTS.find((q) => q.id === id) ?? QUESTS[0];
}

export function getNextQuest(currentId: string): QuestDefinition | null {
  const idx = MAIN_QUESTS.findIndex((q) => q.id === currentId);
  if (idx === -1 || idx >= MAIN_QUESTS.length - 1) return null;
  return MAIN_QUESTS[idx + 1];
}

export function isQuestUnlocked(
  quest: QuestDefinition,
  completedIds: Record<string, { completed: boolean }>
): boolean {
  if (!quest.requires || quest.requires.length === 0) return true;
  return quest.requires.every((reqId) => Boolean(completedIds[reqId]?.completed));
}
