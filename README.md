# RUNEFORGE

> **Tempa Logikamu, Hidupkan Sihir Kode** — Game 2D Pixel-Art Fantasy RPG & Simulasi Belajar Koding (*Logic-First → Python*) untuk pemula dalam Bahasa Indonesia.

---

## Tentang RUNEFORGE

**RUNEFORGE: Akademi Kode** adalah game web edukasi bergenre **Fantasy RPG & Simulasi Koding** yang dirancang supaya siapa pun — bahkan yang benar-benar baru mulai dari nol — bisa belajar berpikir komputasional dan dasar-dasar **Python** sambil bermain.

Di Kerajaan **Aethel**, sihir tidak bekerja lewat mantra asal ucap, melainkan lewat **logika terstruktur** yang menggerakkan para *Familiar* penjaga. Ketika **Wabah Glitch** retak dari Inti Akademi Rune dan membuat *Rune Slime* berkeliaran di Hutan Rune, kamu diundang masuk ke Akademi oleh **Archmage Aldric**. Bersama Familiar pilihanmu, kamu akan mempelajari urutan perintah, perulangan, sensor kondisi, variabel, hingga fungsi — langsung di dalam Arena Koding interaktif yang terasa seperti dungeon RPG.

### Kenapa *Logic-First → Hybrid → Python Murni*?
Banyak pemula langsung menyerah saat belajar ngoding karena kaget melihat sintaks, titik dua, atau error berbahasa Inggris. RUNEFORGE menjembatani itu secara bertahap:
1. **Mode Rune-Block** — Susun logika dengan blok visual berbahasa Indonesia tanpa pusing soal *typo*.
2. **Mode Hybrid (Block + Python)** — Lihat langsung bagaimana setiap blok otomatis diterjemahkan menjadi baris kode **Python** sungguhan secara *real-time*.
3. **Mode Python Murni** — Saat sudah percaya diri, ketik kode Python sendiri lengkap dengan *quick-insert pills* dan pesan error ramah Bahasa Indonesia.

---

## Fitur Utama (v1.0 — Chapter 1: Desa Akademi & Hutan Rune)

- **3 Preset Kategori Pemain**
  - *Pemula Total* (mulai dari Rune-Block + bantuan petunjuk otomatis)
  - *Pelajar & Umum* (mulai dari Hybrid Block + Python)
  - *Sudah Pernah Ngoding* (langsung ke editor Python Murni)
- **Kustomisasi Karakter & Familiar**
  - Atur nama karakter, warna kulit, gaya & warna rambut, jubah, aksesoris kepala, serta pilih satu dari tiga Familiar pendamping: **Ignis** (*Ember Golem*), **Lumi** (*Moss Sprite*), atau **Aether** (*Crystal Owl*).
- **Alur Cerita, Prolog & Onboarding Ramah Pemula**
  - **Prolog animasi 4 adegan** (*Kerajaan Aethel*, *Wabah Glitch*, *Kebangkitan Familiar*, *Gerbang Akademi Rune*) yang menampilkan karakter & Familiar kustommu.
  - **Tutorial terpandu** di Overworld dengan penunjuk *waypoint* emas menuju Archmage Aldric.
  - **Briefing cerita per quest** dari masing-masing NPC & **Panduan Interaktif Familiar (4 langkah)** di dalam Arena Koding.
  - **Epilog Chapter 1** setelah menaklukkan ujian puncak.
- **Eksplorasi Overworld 2D Pixel Art (36×28 Tile)**
  - Lingkungan **Desa Akademi & Hutan Rune** dengan *autotile* rumput & tanah 4-arah, transisi tepi kolam/batu *cobble*, serta palet *dark fantasy* yang selaras dengan antarmuka batu ukir.
  - **15 animasi VFX pixel-art** (api obor, kilau air, kunang-kunang, riak klik, debu langkah, suar *waypoint*, aura kristal, portal aktif, percikan mantra, cipratan slime, gembok terbuka, *star burst*, dan ledakan *level-up*).
  - **Navigasi pintar**: *A* pathfinding* untuk klik jalan memutari rintangan dan *arrive-before-interact* saat mengklik NPC atau papan petunjuk.
  - **Kamera Bebas (*Free Cam*)**: Tahan **klik kanan mouse + geser** (Desktop) atau **geser 1 jari** (Mobile/HP) untuk mengintip denah sekitar, lengkap dengan indikator *viewport* di Minimap dan tombol **Fokus Karakter `[C]`**.
- **Arena Koding Hybrid & Interpreter Python Aman**
  - Interpreter subset Python berbasis AST lokal (aman tanpa `eval`), mendukung `for`, `while`, `if`/`elif`/`else`, `def`, variabel (`=`, `+=`, `-=`), operator logika (`and`, `or`, `not`), `cetak()`, serta perintah & sensor Familiar (`maju()`, `belok_kiri()`, `belok_kanan()`, `ambil()`, `serang()`, `aktifkan()`, `tunggu()`, `ada_tembok()`, `ada_kristal()`, `ada_musuh()`, `ada_saklar()`, `di_portal()`, `jumlah_kristal()`).
  - *Step-by-step debugger* (1× / 2× / 4×), *Variable Inspector*, Konsol `cetak()`, meter efisiensi **1–3★**, **3 tingkat Kristal Petunjuk**, dan pesan error dengan saran koreksi *typo* dalam Bahasa Indonesia.
- **Progresi RPG, Ekonomi & Penyimpanan Lokal**
  - Sistem **XP, Level & Gelar** berdasarkan pencapaian pemain.
  - **Toko & Lemari Kosmetik** (*Pedagang Pip*) dengan item jubah, topi, dan *skin* Familiar bertingkat level (`common`, `rare`, `epic`).
  - **13 Prestasi (*Achievements*)** yang bisa diklaim hadiah XP & Gold-nya.
  - **Grimoire** — ensiklopedia mini konsep pemrograman & referensi perintah Python.
  - **3 Slot Local Save** (`localStorage`) + fitur **Ekspor / Impor JSON** untuk *backup* progres.
- **Audio RPG Dinamis (BGM + SFX)**
  - **5 lagu latar kontekstual** (*crossfade* ~900 ms) yang otomatis berganti mengikuti layar, zona peta (*Alun-Alun*, *Akademi*, *Toko Pip*, *Hutan Rune*), serta situasi tempur Arena Koding, lengkap dengan *ducking* otomatis saat fanfare kemenangan.
  - **Mesin Web Audio SFX** (*footstep* sesuai permukaan rumput/tanah/batu, gemerincing koin, denting kristal, mantra, benturan, suara gulungan panel, dan nada bicara tiap NPC).
  - Kontrol **Suara Utama**, toggle & slider **Volume BGM**, serta toggle & slider **Volume SFX** yang terpisah di menu **Pengaturan & Save**.

---

## Kurikulum 4 Pilar (Chapter 1)

| Pilar | Quest | Judul | Konsep Utama | NPC | Target 3★ |
| --- | --- | --- | --- | --- | --- |
| **I — Urutan** | Quest 1 | Langkah Pertama Familiar | `Sequence` & arah hadap | Archmage Aldric | ≤ 6 baris |
| **I — Urutan** | Quest 2 | Panen Kristal Pagi | Urutan + aksi `ambil()` | Archmage Aldric | ≤ 11 baris |
| **II — Perulangan** | Quest 3 | Jembatan Berulang | Loop `for i in range(N):` | Archmage Aldric | ≤ 4 baris |
| **II — Perulangan** | Quest 4 | Tangga Menara Akademi | Pola loop majemuk | Archmage Aldric | ≤ 6 baris |
| **III — Sensor & Kondisi** | Quest 5 | Insting Si Familiar | `while` + `if/else` & sensor tembok | Mentor Lira | ≤ 7 baris |
| **III — Sensor & Kondisi** | Quest 6 | Patroli Hutan Slime | Sensor `ada_musuh()` & `serang()` | Penjaga Bram | ≤ 7 baris |
| **IV — Variabel & Fungsi** | Quest 7 | Ritual Gerbang Kuno | Variabel penghitung, `+=`, `and`, saklar | Mentor Lira | ≤ 9 baris |
| **IV — Variabel & Fungsi** | Quest 8 | Penjaga Reruntuhan Rune | Fungsi `def` (Ujian Puncak Chapter 1) | Archmage Aldric | ≤ 14 baris |
| **Sandbox** | Bebas | Arena Latihan Bebas | Eksperimen bebas semua perintah | Penjaga Bram | ≤ 20 baris |

---

## Kontrol Permainan

| Aksi | Desktop | Mobile / Layar Sentuh |
| --- | --- | --- |
| Jalan / Gerak | `WASD` / `Panah` / **Klik kiri** lantai | **Ketuk** lantai / tujuan |
| Geser Kamera (*Free Cam*) | **Tahan klik kanan + geser** | **Geser 1 jari** di peta |
| Fokus Kembali ke Karakter | Tombol **Fokus Karakter `[C]`**, tekan `C`, atau gerak `WASD` | Ketuk tombol **Fokus Karakter `[C]`** |
| Bicara NPC / Baca Papan | `E` / `Spasi` / **Klik** NPC atau papan | **Ketuk** NPC atau papan |
| Quest / Grimoire / Prestasi / Toko | `Q` / `G` / `P` / `B` | Ketuk tombol di bar bawah |
| Mute Suara Utama / Tutup Modal | `M` / `Esc` | Ikon suara / tombol tutup |

---

## Cara Menjalankan Secara Lokal

### Prasyarat
- **Node.js** versi 18 atau lebih baru
- **npm** (biasanya ikut terpasang bersama Node.js)

### Langkah Instalasi
```bash
git clone https://github.com/AyangAyaka/RUNEFORGE.git
cd RUNEFORGE
npm install
```

### Perintah Tersedia
```bash
npm run dev      # Menjalankan server pengembangan lokal (http://localhost:5173)
npm test         # Menjalankan seluruh 32 unit test (Vitest)
npm run build    # Pemeriksaan TypeScript (tsc --noEmit) & build produksi ke dist/
npm run preview  # Pratinjau hasil build produksi secara lokal
```

---

## Struktur Proyek

```text
RUNEFORGE/
├── index.html                   # Entry HTML + Google Fonts (Cinzel, Crimson Pro, JetBrains Mono)
├── package.json                 # Skrip & dependensi proyek
├── tsconfig.json                # Konfigurasi TypeScript
├── vite.config.ts               # Konfigurasi Vite
├── public/
│   └── assets/
│       ├── gui/                 # 37 PNG dark-fantasy carved-stone GUI kit
│       ├── music/               # 5 loop BGM MP3 (journey, exploration, safe-space, magic-forest, battle)
│       ├── tiles/               # Spritesheet tileset 16×16 (grass-tiles.png, dirt-tiles.png)
│       └── vfx/                 # 15 spritesheet animasi VFX pixel-art
└── src/
    ├── App.tsx                  # Pengatur alur layar, state progresi, BGM/SFX & modal
    ├── index.css                # Styling 9-slice carved-stone, tipografi & animasi UI
    ├── main.tsx                 # Mount React ke DOM
    ├── types/
    │   └── game.ts              # Definisi tipe data utama (Save, Quest, Arena, NPC, Item)
    ├── data/
    │   ├── achievements.ts      # 13 daftar Prestasi & hadiah
    │   ├── customization.ts     # Preset pemain, kustomisasi hero, Familiar & katalog toko
    │   ├── grimoire.ts          # Ensiklopedia mini konsep Python & perintah Familiar
    │   ├── quests.ts            # Definisi 8 Quest Chapter 1 + Arena Sandbox
    │   ├── story.ts             # Adegan prolog, langkah tutorial, coach arena & epilog
    │   └── worldMap.ts          # Peta grid 36×28 Desa Akademi & Hutan Rune + posisi NPC
    ├── engine/
    │   ├── audio.ts             # Mesin Web Audio SFX (volume & toggle independen)
    │   ├── bgmManager.ts        # Pengatur BGM kontekstual + crossfade & ducking
    │   ├── blockCompiler.ts     # Compiler susunan Rune-Block → kode Python
    │   ├── camera.ts            # Helper matematika kamera follow, pan & touch threshold
    │   ├── pathfinding.ts       # Algoritma A* untuk klik jalan memutari rintangan
    │   ├── pixelSprites.ts      # Renderer tile dunia/arena, karakter, NPC, Slime & Familiar
    │   ├── progression.ts       # Kalkulasi XP, Level, gelar & evaluasi Prestasi
    │   ├── pythonInterpreter.ts # Interpreter subset Python aman + trace animasi per langkah
    │   ├── saveManager.ts       # LocalStorage 3 slot, migrasi save & Ekspor/Impor JSON
    │   ├── tileAtlas.ts         # Autotile 4-arah & palette remapper tileset Grass/Dirt
    │   └── vfxSprites.ts        # Registry & renderer 15 spritesheet VFX pixel-art
    ├── components/              # Komponen UI & layar game (Title, Creator, Prologue, HUD, Arena, Modals)
    └── tests/                   # 6 suite unit test Vitest (32 test kasus)
```

---

## Teknologi yang Digunakan

- **React 18** & **TypeScript 5.7**
- **Vite 8** (dev server & bundler)
- **HTML5 Canvas 2D** (render *pixel-art* tajam dengan `imageSmoothingEnabled = false`)
- **Web Audio API** & **HTML5 Audio** (SFX prosedural terkompresi + BGM *crossfade*)
- **Lucide React** (ikon pendukung UI)
- **Vitest** (pengujian unit interpreter, pathfinding, autotile, VFX, BGM, kamera, dan onboarding)

---

## Kredit Aset & Apresiasi

Terima kasih sebesar-besarnya kepada para kreator aset luar biasa berikut. Walaupun aset mereka dibagikan secara gratis dan/atau boleh digunakan secara komersial, seluruh tautan ini dicantumkan sebagai bentuk apresiasi atas karya mereka:

- **Tileset Rumput & Tanah (16×16)** — *Stylized 2D Pixel Tiles* oleh **Victoria77**
  https://victora-77.itch.io/stylized-2d-pixel-tiles
- **Animasi Efek Visual Pixel-Art (CC0 1.0)** — *PVFX Foundry* oleh **Nerijs**
  https://nerijs.itch.io/pvfx-foundry
- **Antarmuka Dark Fantasy Batu Ukir** — *Fantasy Game UI RPG* oleh **AnastasiiaKud**
  https://anastasiiakud.itch.io/fantasy-game-ui-rpg
- **Paket Musik & Audio Fantasi** — oleh **TomMusic**
  https://tommusic.itch.io/free-fantasy-200-sfx-pack (serta koleksi *Free Fantasy Music Pack* di https://tommusic.itch.io/)

> **Catatan:** Seluruh file aset di dalam repositori ini mengikuti syarat lisensi masing-masing kreator (khususnya jangan mendistribusikan ulang atau menjual kembali aset mentah sebagai paket aset terpisah).

---

## Roadmap Versi Berikutnya (v2.0)

- **Chapter 2 — Kota Alkemis Data**: materi *List*, *Dictionary*, fungsi berparameter, dan tantangan otomasi baru.
- **Dukungan Audio SFX file** tambahan & pengaturan ulang keseimbangan volume.
- **Peningkatan lingkungan Overworld**: variasi sprite pohon/bangunan pixel-art lebih detail dan penyesuaian skala *crystal-glow* di Arena.
- **Mobile UI refinement**: tata letak responsif layar HP untuk *Coding Arena*.

---

Dibuat dengan semangat belajar bersama untuk semua pemula pemrograman. Selamat menempa logika di **RUNEFORGE**!
