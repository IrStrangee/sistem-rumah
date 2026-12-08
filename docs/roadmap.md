# Roadmap Sistem Rumah

Rencana dibuat bertahap supaya setiap tahap bisa langsung dipakai dan sekaligus jadi bahan belajar.

## Tahap 1 — Monitor kWh manual (sekarang)
- Mencatat sisa kWh di meteran token setiap hari secara manual
- Mencatat setiap pembelian token (nominal rupiah dan kWh yang didapat)
- Aplikasi web sederhana (PWA) di iPhone: menghitung pemakaian dan biaya harian, mingguan, bulanan, serta perkiraan kapan token habis
- Detail: [kwh-manual.md](kwh-manual.md) · Aplikasi: folder `kwh-tracker/`

## Tahap 2 — Smart plug dengan pengukur daya
- Memasang smart plug yang bisa mengukur daya (watt/kWh) pada alat yang dicurigai boros: AC, kulkas, rice cooker, dispenser, dll.
- Tujuan: tahu alat mana yang paling banyak menyedot listrik
- Detail nanti di: [smart-plug.md](smart-plug.md)

## Tahap 3 — Home Assistant + lampu pintar + laporan otomatis
- Home Assistant sebagai pusat kendali rumah, berjalan di server kecil di rumah (laptop bekas / mini PC)
- Alat berbasis Tuya/Smart Life atau Matter
- Lampu pintar / lampu otomatis dari HP (detail nanti di [lampu.md](lampu.md))
- AC dari HP lewat IR blaster
- Notifikasi mesin cuci selesai lewat smart plug pengukur daya
- Otomatisasi bangun pagi: lampu kamar menyala bertahap
- Deteksi perangkat asing di WiFi rumah
- Laporan otomatis ke grup keluarga (detail nanti di [laporan-keluarga.md](laporan-keluarga.md))
- Rencana lengkap, daftar alat, budget, dan urutan pemasangan: [home-assistant.md](home-assistant.md)
