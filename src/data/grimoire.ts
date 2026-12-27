import { GrimoireEntry } from '../types/game';

export const GRIMOIRE_ENTRIES: GrimoireEntry[] = [
  {
    id: 'g_urutan',
    title: 'Urutan (Sequence)',
    category: 'konsep',
    badge: 'Dasar 1',
    summary: 'Komputer menjalankan perintah satu per satu dari atas ke bawah.',
    explanation: [
      'Bayangkan kamu menulis resep untuk Familiar. Baris pertama dijalankan dulu, lalu baris kedua, ketiga, dan seterusnya sampai selesai.',
      'Kalau urutan perintahnya terbalik—misalnya menyuruh belok kanan sebelum maju—Familiar bisa langsung menabrak tembok!',
    ],
    codeExample: `maju()
maju()
belok_kanan()
maju()`,
    tip: 'Kalau masih bingung, pakai tombol "Step" di Arena untuk melihat Familiar bergerak satu baris demi satu baris.',
  },
  {
    id: 'g_for_loop',
    title: 'Perulangan for',
    category: 'konsep',
    badge: 'Efisiensi',
    summary: 'Ulangi sekumpulan perintah sejumlah angka tertentu tanpa capek menulis berulang.',
    explanation: [
      'Daripada menulis maju() sampai 6 kali, kamu cukup membungkusnya dengan "for i in range(6):".',
      'Jangan lupa tanda titik dua (:) di akhir baris "for" dan beri jarak (indentasi 2 atau 4 spasi) pada perintah di dalamnya!',
    ],
    codeExample: `for i in range(5):
  maju()
  ambil()`,
    tip: 'Menggunakan loop sangat membantu mengejar Target 3★! Catatan: Arena membatasi satu range() maksimal 50 langkah agar Familiar tidak pusing.',
  },
  {
    id: 'g_while_loop',
    title: 'Perulangan while',
    category: 'konsep',
    badge: 'Otomasi',
    summary: 'Ulangi perintah terus-menerus selama suatu kondisi masih bernilai Benar (True).',
    explanation: [
      'Gunakan "while" saat kamu tidak tahu persis berapa langkah yang dibutuhkan, misalnya "selama belum sampai di portal, terus maju!".',
      'Hati-hati: pastikan kondisinya suatu saat bisa berubah menjadi Salah (False) agar tidak terjadi infinite loop (berputar selamanya).',
    ],
    codeExample: `while not di_portal():
  if ada_tembok():
    belok_kanan()
  else:
    maju()`,
    tip: 'Interpreter kami otomatis menghentikan program jika terlalu panjang (lebih dari 250 langkah) dan memberimu petunjuk ramah.',
  },
  {
    id: 'g_kondisi',
    title: 'Percabangan if / elif / else',
    category: 'konsep',
    badge: 'Logika',
    summary: 'Ajari Familiar mengambil keputusan sendiri sesuai situasi di depannya.',
    explanation: [
      '"if" artinya JIKA kondisi benar, jalankan blok perintah di dalamnya.',
      '"elif" (else if) digunakan untuk cek kondisi alternatif berikutnya.',
      '"else" artinya SELAIN ITU (jika semua kondisi di atas salah).',
    ],
    codeExample: `if ada_musuh():
  serang()
elif ada_kristal():
  ambil()
else:
  maju()`,
    tip: 'Gabungkan "while" dan "if/else" untuk membuat AI patroli yang cerdas!',
  },
  {
    id: 'g_variabel',
    title: 'Variabel & Hitungan',
    category: 'konsep',
    badge: 'Data',
    summary: 'Simpan angka, teks, atau status di dalam "kotak memori" bernama.',
    explanation: [
      'Contoh: terkumpul = 0 membuat kotak bernama "terkumpul" yang menyimpan angka 0.',
      'Kamu bisa menambah nilainya dengan "terkumpul += 1" lalu mengeceknya memakai "if terkumpul >= 3:".',
      'Aturan Python asli: variabel wajib dibuat dulu (mis. x = 0) sebelum dipakai atau diubah dengan x += 1, kalau tidak akan muncul NameError!',
    ],
    codeExample: `terkumpul = 0
for i in range(3):
  maju()
  if ada_kristal():
    ambil()
    terkumpul += 1
cetak(terkumpul)`,
    tip: 'Gunakan cetak(nama_variabel) untuk melihat nilainya di panel Konsol Familiar!',
  },
  {
    id: 'g_fungsi',
    title: 'Fungsi (def)',
    category: 'konsep',
    badge: 'Lanjutan',
    summary: 'Bungkus beberapa perintah menjadi satu mantra baru yang bisa dipanggil ulang.',
    explanation: [
      'Dengan kata kunci "def", kamu bisa menciptakan perintah buatan sendiri, misalnya "def bersihkan_petak():".',
      'Ini sangat berguna di quest tingkat tinggi agar kodemu rapi dan mudah dibaca.',
    ],
    codeExample: `def cek_dan_maju():
  if ada_kristal():
    ambil()
  maju()

for i in range(4):
  cek_dan_maju()`,
    tip: 'Fungsi tidak langsung berjalan saat dibuat—jangan lupa memanggil namanya, misal cek_dan_maju()!',
  },
  {
    id: 'g_perintah',
    title: 'Daftar Perintah Familiar',
    category: 'perintah',
    badge: 'API Aksi',
    summary: 'Semua aksi API khusus game RUNEFORGE yang bisa dilakukan Familiar di dalam Arena Rune.',
    explanation: [
      'Penting: sintaks seperti for, while, if/elif/else, def, range(), len(), dan print() adalah Python asli. Sementara maju(), ambil(), serang(), dan kawan-kawan adalah API khusus game RUNEFORGE (seperti library di dunia nyata) untuk menggerakkan Familiar.',
      'Catatan: cetak() adalah alias ramah Bahasa Indonesia dari print() di Python sungguhan — keduanya bisa dipakai!',
      'maju() — melangkah 1 petak ke arah yang sedang dihadapi Familiar.',
      'belok_kiri() — berputar 90° berlawanan arah jarum jam (tetap di petak yang sama).',
      'belok_kanan() — berputar 90° searah jarum jam.',
      'ambil() — memungut Kristal Rune di petak saat ini.',
      'serang() — menyerang Slime/musuh di 1 petak tepat di depan Familiar.',
      'aktifkan() — mengaktifkan Saklar Rune di petak saat ini (membuka Gerbang Sihir!).',
      'tunggu() — diam 1 giliran.',
      'cetak(nilai) — menampilkan pesan/angka ke Konsol Familiar.',
    ],
    codeExample: `maju()
ambil()
serang()
aktifkan()
cetak("Siap!")`,
    tip: 'Pastikan selalu menyertakan tanda kurung () di belakang setiap perintah!',
  },
  {
    id: 'g_sensor',
    title: 'Daftar Sensor Familiar',
    category: 'sensor',
    badge: 'API Sensor',
    summary: 'Fungsi sensor API RUNEFORGE untuk memeriksa sekitar (mengembalikan True / False atau angka).',
    explanation: [
      'Sama seperti perintah aksi, sensor di bawah adalah fungsi bantuan khusus game RUNEFORGE yang mengembalikan tipe data Python asli (bool True/False atau int untuk jumlah_kristal()).',
      'ada_tembok() — bernilai True jika 1 petak di depan ada tembok, air, atau gerbang tertutup.',
      'ada_kristal() — bernilai True jika di petak Familiar saat ini ada kristal.',
      'ada_musuh() — bernilai True jika 1 petak di depan ada Slime yang masih hidup.',
      'ada_saklar() — bernilai True jika di petak Familiar saat ini ada saklar belum aktif.',
      'ada_jebakan() — bernilai True jika 1 petak di depan ada jebakan duri.',
      'di_portal() — bernilai True jika Familiar sudah berada di petak Portal.',
      'jumlah_kristal() — mengembalikan angka berapa kristal yang sudah terkumpul.',
    ],
    codeExample: `while not di_portal():
  if ada_kristal():
    ambil()
  if ada_musuh():
    serang()
  if ada_tembok():
    belok_kanan()
  else:
    maju()`,
    tip: 'Tambahkan kata "not" di depan sensor untuk membalik artinya. Contoh: "not di_portal()" artinya "belum di portal".',
  },
];
