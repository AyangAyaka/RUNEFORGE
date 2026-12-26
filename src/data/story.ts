export interface PrologueScene {
  id: 'aethel_golden' | 'glitch_outbreak' | 'village_spark' | 'academy_call';
  chapterLabel: string;
  title: string;
  speaker: string;
  text: string;
}

export function getPrologueScenes(
  playerName: string,
  familiarName: string,
  familiarSpecies: string
): PrologueScene[] {
  return [
    {
      id: 'aethel_golden',
      chapterLabel: 'PROLOG 1/4',
      title: 'Kerajaan Cahaya & Rune',
      speaker: 'Narator',
      text: 'Dahulu, Kerajaan Aethel makmur berkat Sihir Rune—bahasa logika murni yang menggerakkan jembatan kristal, menara penjaga, dan para Familiar setia di setiap desa.',
    },
    {
      id: 'glitch_outbreak',
      chapterLabel: 'PROLOG 2/4',
      title: 'Wabah Glitch Menyerang',
      speaker: 'Narator',
      text: 'Namun dari kedalaman Reruntuhan Kuno, wabah aneh bernama "Glitch" mulai merusak rangkaian mantra! Kristal desa meredup, gerbang terkunci sendiri, dan para Slime berubah liar.',
    },
    {
      id: 'village_spark',
      chapterLabel: 'PROLOG 3/4',
      title: 'Bakat yang Terbangun',
      speaker: 'Narator',
      text: `Di sebuah desa terpencil, ${playerName} hanyalah warga biasa—hingga seekor ${familiarSpecies} utusan Akademi jatuh rusak di depan rumahmu. Tanpa membaca mantra kuno, naluri logikamu berhasil merangkai ulang inti rune ${familiarName} hingga kembali menyala!`,
    },
    {
      id: 'academy_call',
      chapterLabel: 'PROLOG 4/4',
      title: 'Undangan Akademi Rune',
      speaker: 'Archmage Aldric',
      text: `"Bakat langka seperti dirimu tidak muncul setiap abad, ${playerName}! Ikutlah bersama ${familiarName} ke Akademi Rune. Kuasai 4 Pilar Logika untuk memulihkan Inti Akademi dan hentikan wabah Glitch di Aethel!"`,
    },
  ];
}

export function getArrivalDialogue(playerName: string, familiarName: string): string[] {
  return [
    `Selamat tiba di Desa Akademi, ${playerName}! Perjalanan jauhmu bersama ${familiarName} akhirnya sampai.`,
    'Kristal Inti Akademi kini sedang lemah karena wabah Glitch. Tugasmu adalah memulihkannya dengan menguasai 4 Pilar Logika: Urutan, Perulangan, Sensor & Kondisi, serta Variabel & Fungsi.',
    'Tenang saja—tidak perlu buru-buru! Aku akan memandumu dari langkah pertama hingga kamu siap mengirim mantra ke Familiar milikmu.',
  ];
}

export interface PillarDef {
  id: string;
  roman: string;
  title: string;
  subtitle: string;
  conceptSummary: string;
  color: string;
  questIds: string[];
}

export const CHAPTER_PILLARS: PillarDef[] = [
  {
    id: 'pillar_1',
    roman: 'I',
    title: 'Pilar Urutan',
    subtitle: 'Fondasi Mantra',
    conceptSummary: 'Sequence & Aksi Dasar (maju, belok, ambil)',
    color: '#8cb4c9',
    questIds: ['q1_langkah', 'q2_kristal'],
  },
  {
    id: 'pillar_2',
    roman: 'II',
    title: 'Pilar Perulangan',
    subtitle: 'Kekuatan Efisiensi',
    conceptSummary: 'Loop for i in range(N): & pola berulang',
    color: '#ac8ec4',
    questIds: ['q3_jembatan', 'q4_tangga'],
  },
  {
    id: 'pillar_3',
    roman: 'III',
    title: 'Pilar Sensor & Kondisi',
    subtitle: 'Insting Mandiri',
    conceptSummary: 'while, if/else, sensor tembok & Slime',
    color: '#7eb38a',
    questIds: ['q5_insting', 'q6_slime'],
  },
  {
    id: 'pillar_4',
    roman: 'IV',
    title: 'Pilar Variabel & Fungsi',
    subtitle: 'Penjaga Reruntuhan',
    conceptSummary: 'Variabel, saklar gerbang, & def finale',
    color: '#d4b26a',
    questIds: ['q7_gerbang', 'q8_boss'],
  },
];

export interface ArenaCoachStep {
  targetId: 'arena' | 'editor' | 'controls' | 'par';
  title: string;
  body: string;
}

export const ARENA_COACH_STEPS: ArenaCoachStep[] = [
  {
    targetId: 'arena',
    title: 'Ini Arena & Arah Hadapku!',
    body: 'Perhatikan panah kuning di sisiku—itulah arah depanku sekarang. Tujuan kita adalah berjalan sampai menyentuh Portal Rune biru!',
  },
  {
    targetId: 'editor',
    title: 'Susun Mantramu di Sini',
    body: 'Klik tombol "+ Maju" atau "+ Belok Kiri" pada palet Rune-Block untuk menyusun perintah dari atas ke bawah. Kode Python aslinya langsung tampil otomatis di sebelah kanan!',
  },
  {
    targetId: 'controls',
    title: 'Uji & Lacak Langkah',
    body: 'Tekan "Jalankan" untuk melihat aku bergerak menjalankan kodemu. Jika bingung di mana salahnya, klik "Step" untuk melihat aksi satu baris demi satu baris!',
  },
  {
    targetId: 'par',
    title: 'Target 3★ & Kristal Petunjuk',
    body: 'Makin ringkas kodemu (≤ Target Baris), makin besar peluang dapat 3★! Kalau buntu, buka "Petunjuk" atau "Grimoire" kapan saja tanpa takut salah.',
  },
];

export function getChapter1Epilogue(playerName: string, familiarName: string): string[] {
  return [
    `Luar biasa, ${playerName}! Berkat logika tajammu dan kesetiaan ${familiarName}, Penjaga Reruntuhan akhirnya tenang dan keempat Pilar Logika kini bersinar penuh!`,
    'Inti Akademi Rune telah pulih 100%, melindungi seluruh Desa Akademi dari wabah Glitch. Penduduk dan para mentor menyambutmu sebagai pahlawan muda Kerajaan Aethel!',
    'Namun di balik cakrawala timur, sinyal Glitch yang lebih besar terdeteksi di Kota Alkemis Data… Bersiaplah untuk Chapter 2 di petualangan berikutnya!',
  ];
}
