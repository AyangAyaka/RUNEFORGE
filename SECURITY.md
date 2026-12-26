# Security Policy

## Supported Versions

Berikut versi **RUNEFORGE** yang saat ini aktif didukung pembaruan perbaikan bug dan keamanan:

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Catatan Arsitektur Keamanan

- **100% Client-Side:** RUNEFORGE berjalan sepenuhnya di browser tanpa server backend atau pengumpulan data pengguna; seluruh progres disimpan lokal di `localStorage` perangkat pemain.
- **Interpreter Aman:** Kode Python yang ditulis pemain di Arena Koding dijalankan melalui interpreter AST subset lokal (tanpa `eval` / `Function` dinamis).

## Reporting a Vulnerability

Jika menemukan celah keamanan (misalnya masalah parsing/impor JSON save, XSS, atau perilaku tidak semestinya di interpreter):

1. Jangan mempublikasikan detail eksploitasi secara terbuka terlebih dahulu.
2. Laporkan melalui tab **Security → Advisories → Report a vulnerability** di repositori ini, atau buka **GitHub Issue** untuk bug non-sensitif.
3. Sertakan langkah reproduksi singkat (dan contoh file/kode bila relevan) agar dapat segera diperiksa dan diperbaiki.
