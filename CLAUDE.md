# Sistem Rumah

## Tentang project
Project pribadi untuk memonitor dan mengelola listrik di rumah. Pemiliknya pemula dalam coding (lulusan akuntansi, terbiasa Excel dan sedikit Google Apps Script). Project ini juga sarana belajar.

## Kondisi rumah
- 7 orang dalam satu rumah
- Listrik PLN prabayar (token): angka di meteran adalah SISA kWh yang berkurang setiap hari dan bertambah saat isi token
- Pengguna memakai iPhone

## Bagian-bagian project
| Bagian | Folder / dokumen | Status |
|---|---|---|
| Perencanaan umum | docs/roadmap.md | Berjalan |
| Monitor kWh manual (token) | kwh-tracker/, docs/kwh-manual.md | Versi 1 selesai |
| Smart plug per alat | docs/smart-plug.md | Nanti |
| Lampu otomatis | docs/lampu.md | Nanti |
| Laporan bulanan keluarga | docs/laporan-keluarga.md | Nanti |

## Aturan kerja
- Jelaskan dalam bahasa Indonesia yang sederhana, langkah demi langkah
- Tanyakan dulu sebelum mengambil keputusan besar
- Setiap keputusan penting dicatat di file docs/ bagian terkait
- Aplikasi: HTML/CSS/JavaScript sederhana (PWA), data disimpan di HP (localStorage), di-hosting via GitHub Pages (branch main, root)
- PENTING: GitHub Pages saya juga dipakai aplikasi lain (bensin-tracker) di domain yang sama, jadi semua key localStorage harus memakai awalan unik, misalnya "sistemrumah_kwh_"
- Repo ini publik: jangan menyimpan data pribadi (alamat, nomor meteran, data pemakaian asli) di repo
- Setelah mengubah aplikasi, naikkan versi cache di service worker
- Selalu commit & push hasil kerja sebelum sesi selesai
- Boleh langsung push ke branch main setelah perubahan diuji (izin pemilik, 2026-12-31), supaya langsung tayang di GitHub Pages tanpa Pull Request
