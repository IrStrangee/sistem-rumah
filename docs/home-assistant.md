# Rencana Home Assistant (Tahap 2–3)

> Status: **rencana awal**, belum ada alat yang dibeli.
> Dibuat dari diskusi Desember 2026. Bagian "Pertanyaan terbuka" di bawah perlu dijawab sebelum belanja alat.

## Tujuan
Satu sistem pusat untuk rumah, dikendalikan dari iPhone, yang bisa:

1. Menyalakan/mematikan **lampu** dari HP, termasuk jadwal otomatis
2. Mengendalikan **AC** dari HP (nyala/mati, suhu, jadwal)
3. Memberi **notifikasi saat mesin cuci selesai**
4. **Otomatisasi bangun pagi**: lampu kamar menyala bertahap karena pemilik susah bangun dengan alarm biasa
5. **Mendeteksi perangkat asing** yang memakai WiFi rumah
6. Membuat **laporan listrik bulanan** untuk keluarga (alat/ruangan mana yang paling boros)

## Gambaran sistem

```
[Lampu pintar] [IR blaster → AC] [Smart plug → mesin cuci, dll.] [Router WiFi]
                         │  WiFi rumah
                         ▼
        [Home Assistant — berjalan 24 jam di server kecil di rumah]
                         │
          ┌──────────────┼──────────────────┐
          ▼              ▼                  ▼
  [Aplikasi HP]   [Dashboard energi]   [Notifikasi ke Telegram/WhatsApp keluarga]
```

- **Home Assistant**: software gratis dan open source untuk pusat kendali rumah pintar. Mendukung ribuan merek alat dan punya aplikasi iPhone resmi.
- **Server kecil**: komputer yang menyala terus di rumah untuk menjalankan Home Assistant (lihat bagian berikut).

## Server untuk Home Assistant

| Pilihan | Kelebihan | Kekurangan |
|---|---|---|
| **Laptop bekas** | Gratis kalau sudah ada, punya baterai (tetap jalan saat listrik padam sebentar) | Lebih boros listrik dibanding mini PC; baterai lama sebaiknya dicek |
| **Mini PC bekas** | Hemat listrik, kecil, andal | Perlu beli |
| **Raspberry Pi** | Sangat hemat listrik, populer untuk Home Assistant | Perlu beli plus kartu memori/SSD |

Kebutuhan minimal kira-kira: RAM 2–4 GB, penyimpanan 32 GB ke atas, bisa terhubung ke WiFi/LAN. Laptop yang sudah lambat untuk kerja biasanya masih cukup.

**Langkah pertama:** cek apakah ada laptop bekas di rumah.

## Pilihan ekosistem alat

| Ekosistem | Penjelasan | Catatan |
|---|---|---|
| **Tuya / Smart Life** | "Otak" yang dipakai banyak merek alat pintar murah di marketplace. Semuanya bisa dikontrol dari aplikasi Smart Life | Murah dan mudah dicari. Biasanya lewat server cloud Tuya; bisa dibuat lokal di Home Assistant dengan integrasi komunitas (Tuya Local / LocalTuya) |
| **Matter** | Standar bersama Apple, Google, Amazon, Samsung, dll. | Bisa lokal tanpa internet dan masuk ke aplikasi Home bawaan iPhone. Pilihan lebih sedikit dan sedikit lebih mahal |

Saran awal: **pilih satu ekosistem** supaya tidak banyak aplikasi. Tuya/Smart Life paling realistis untuk budget dan ketersediaan di Indonesia; utamakan alat Matter kalau harganya mirip.

## Rencana per kebutuhan

Harga di bawah hanya **perkiraan kasar**; cek marketplace saat membeli.

### 1. Lampu dari HP
- **Smart bulb**: tinggal ganti bohlam (±Rp50–150 ribu per bohlam)
- **Smart switch**: ganti saklar dinding (±Rp100–300 ribu per saklar). **Wajib dipasang tukang listrik**; pilih tipe *no neutral* kalau di saklar tidak ada kabel netral
- Otomatisasi: jadwal lampu teras, semua lampu mati saat semua orang tidur, kontrol suara lewat Siri

### 2. AC dari HP
- **IR blaster** (remote universal pintar, ±Rp100–250 ribu), satu per ruangan yang ada AC
- Bisa: nyala/mati, suhu, mode, kipas, jadwal. Beberapa model punya sensor suhu ruangan
- Otomatisasi: AC kamar mati otomatis jam tertentu, nyalakan sebelum pulang
- **Jangan** memakai smart plug untuk mematikan AC (tidak baik untuk kompresor)

### 3. Notifikasi mesin cuci selesai
- **Smart plug dengan pengukur daya** (±Rp100–200 ribu)
- Cara kerja: saat mencuci, daya tinggi; saat selesai, daya turun ke hampir nol selama beberapa menit → kirim notifikasi "Cucian selesai, segera dijemur"
- Ada contoh siap pakai di GitHub, misalnya `PasevSU/HASS-plug-notification`
- Program cuci **tidak bisa** diatur dari HP kecuali mesin cucinya punya WiFi bawaan
- Pastikan batas arus smart plug (biasanya 10–16A) cukup untuk mesin cuci

### 4. Otomatisasi bangun pagi
- Memakai **smart bulb di kamar** (dari kebutuhan nomor 1)
- Contoh rutinitas: 15 menit sebelum jam bangun lampu menyala redup lalu makin terang → jam bangun lampu terang penuh, AC mati → beberapa menit kemudian kipas/speaker menyala lewat smart plug
- Tetap pakai alarm bawaan iPhone sebagai cadangan

### 5. Deteksi perangkat asing di WiFi
- Home Assistant bisa membaca daftar perangkat di jaringan (lewat integrasi router atau pemindaian jaringan) dan mengirim notifikasi saat ada perangkat baru
- Kemampuannya tergantung merek/tipe router → perlu dicek
- Tanpa Home Assistant: cek daftar perangkat di halaman admin router dan ganti password WiFi

### 6. Laporan listrik bulanan untuk keluarga
- Sumber data: smart plug pengukur daya + data dari aplikasi kWh manual (Tahap 1)
- Dashboard energi bawaan Home Assistant untuk grafik
- Laporan otomatis tiap bulan ke grup keluarga (Telegram lebih mudah dihubungkan daripada WhatsApp)
- Isi laporan: total kWh dan rupiah, 3 alat paling boros, perbandingan dengan bulan lalu, saran hemat
- Detail format nanti di [laporan-keluarga.md](laporan-keluarga.md)

## Urutan pemasangan yang disarankan

1. **Selesaikan Tahap 1** (monitor kWh manual) untuk tahu angka dasar pemakaian
2. **Siapkan server**: pasang Home Assistant di laptop bekas/mini PC
3. **Belanja kecil dulu untuk belajar**: 1 smart plug pengukur daya (mesin cuci) + 1 smart bulb (kamar, sekalian untuk otomatisasi bangun pagi)
4. **IR blaster** untuk AC yang paling sering dipakai
5. **Smart plug tambahan** untuk alat yang dicurigai boros (AC, kulkas, rice cooker, dispenser)
6. Lampu lain / smart switch
7. Laporan bulanan otomatis ke keluarga
8. Deteksi perangkat asing di WiFi

## Perkiraan budget awal (langkah 2–4)

| Item | Perkiraan |
|---|---|
| Server (laptop bekas yang sudah ada) | Rp0 |
| 1 smart plug pengukur daya | Rp100–200 ribu |
| 1 smart bulb | Rp50–150 ribu |
| 1 IR blaster | Rp100–250 ribu |
| **Total** | **±Rp250–600 ribu** |

Kalau harus membeli mini PC bekas, tambahkan kira-kira Rp1–2 juta.

## Keamanan
- Pemasangan saklar dan apa pun di panel listrik/MCB dilakukan **tukang listrik**
- Jangan melebihi batas arus smart plug
- Akses Home Assistant dari luar rumah memakai cara resmi yang aman (dibahas saat pemasangan)
- Repo ini publik: jangan simpan password WiFi, token, atau data pribadi di repo

## Pertanyaan terbuka (dijawab sebelum belanja)
- [ ] Ada laptop bekas di rumah? Merek/tipe dan kondisinya?
- [ ] Mesin cuci: merek, tipe (bukaan atas/depan), ada WiFi atau tidak?
- [ ] AC: ada berapa, merek apa, di ruangan mana saja?
- [ ] Lampu yang mau dikontrol: berapa titik dan di mana?
- [ ] Router WiFi: merek/tipe dan provider internet?
- [ ] Budget awal yang disiapkan?
