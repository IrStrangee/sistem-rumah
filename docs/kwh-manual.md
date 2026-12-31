# Monitor kWh Manual (Token)

Catatan diskusi dan keputusan untuk aplikasi `kwh-tracker/`.

## Ide dasar
- Setiap hari mencatat **sisa kWh** di meteran token.
- Saat beli token, mencatat **nominal rupiah** dan **kWh yang didapat**.
- Aplikasi menghitung pemakaian kWh & biaya per hari, minggu, bulan, dan memperkirakan kapan token habis.

Status: **Versi 1 online** sejak 2026-12-14 di https://irstrangee.github.io/sistem-rumah/kwh-tracker/ dan sudah dipasang di Layar Utama iPhone.

## Keputusan

| Topik | Keputusan | Tanggal |
|---|---|---|
| Kebiasaan mencatat | **Tidak tentu**: kadang terlewat 1–2 hari, jam berubah-ubah. Aplikasi harus membagi rata pemakaian di antara dua catatan ke setiap hari yang dilewati. | 2026-12-08 |
| Gaya tampilan | **B · Segar Hemat**: tema terang, hijau tosca (#0F766E) dengan aksen hijau limau (#A3E635), kartu sudut membulat, angka sisa kWh besar, bar sisa token, grafik batang 7 hari, tombol besar "+ Catat meteran". | 2026-12-08 |
| Logo | Logo B: rumah putih berisi jarum meteran di atas kotak hijau tosca. Dibuat sendiri (SVG), bukan logo PLN atau merek lain. | 2026-12-08 |
| Ikon iPhone | Ikon PNG 180×180 (apple-touch-icon) dibuat dari SVG logo. | 2026-12-08 |
| Data dari PLN Mobile | Untuk prabayar, PLN Mobile (sejauh yang ditemukan) hanya memberi **riwayat pembelian token**, bukan pemakaian harian. Sisa kWh tetap dibaca dari meteran. | 2026-12-13 |
| Waktu mencatat | Biasanya **sepulang kantor**. Input harus secepat mungkin: buka app, ketik 1 angka, simpan (tanggal & jam otomatis). | 2026-12-13 |
| Pengingat | **Tidak pakai** pengingat/otomasi (Shortcuts/Reminders). Pemilik mencatat manual setiap pulang kantor malam hari. | 2026-12-14 |
| Basis perhitungan | **Per tanggal** (tutup buku harian), bukan per jam. Tanggal diisi sendiri; tanggal kosong dibagi rata. Ada tombol Edit di Riwayat. | 2026-12-18 |
| Daya listrik | **R2 / 3500 VA** (dari struk token). | 2026-12-13 |

## Catatan soal logo & ikon
- Boleh memakai ikon dari koleksi berlisensi terbuka (mis. Lucide, Tabler Icons, Phosphor; lisensi MIT).
- Jangan memakai logo PLN / merek lain / gambar acak dari internet.

## Struktur harga token (dari struk, golongan R2/3500 VA)
Isi struk pembelian token dan artinya:

| Baris di struk | Arti |
|---|---|
| NOMINAL | Nilai token yang dibeli |
| ADMIN BANK | Biaya admin bank/aplikasi (tergantung tempat beli) |
| RP BAYAR | NOMINAL + ADMIN BANK = uang yang benar-benar keluar |
| PBJT-TL | Pajak penerangan jalan, sekitar 5% dari Rp stroom (tarif tergantung daerah) |
| RP STROOM/TOKEN | Nilai listrik setelah pajak = NOMINAL − PBJT-TL |
| JML KWH | kWh yang masuk ke meteran = RP STROOM ÷ tarif PLN |

- Tarif PLN R2/3500 VA (cek di struk): sekitar **Rp1.699,53/kWh** (sebelum pajak & admin).
- Karena ada pajak ±5% dan admin, **harga efektif** jadi sekitar Rp1.780–1.800 per kWh.
- Kesimpulan: aplikasi cukup meminta 2 angka saat beli token: **RP BAYAR** dan **JML KWH**.

## Hitung kWh otomatis dari nominal token (versi 1.2, 2026-12-30)
Tidak semua aplikasi pembelian menampilkan JML KWH (contoh: GoPay/Gojek hanya menampilkan jumlah, admin dan total).
- Rumus: **kWh = nominal token ÷ (1 + PBJT) ÷ tarif PLN**, dibulatkan 1 desimal seperti di struk.
- Dicek dengan struk BRImo: 500.000 ÷ 1,05 ÷ 1.699,53 = 280,2 kWh (sama persis).
- Biaya admin tidak mengurangi kWh; admin hanya menambah total bayar.
- Tarif bukan harga pasar: ditetapkan pemerintah (ESDM) dan ditinjau tiap 3 bulan. PBJT ditetapkan pemerintah daerah (di sini 5%).
- Di form Beli token: pilih nominal (20 rb … 1 jt atau ketik), isi total bayar, kWh terisi otomatis dan boleh diganti kalau struk mencantumkan JML KWH.
- Tarif (default 1.699,53) dan PBJT (default 5%) bisa diubah di Pengaturan.

| Token | kWh (R2/3500 VA) |
|---|---|
| Rp50.000 | 28,0 |
| Rp100.000 | 56,0 |
| Rp200.000 | 112,1 |
| Rp500.000 | 280,2 |

## Laporan ke Ayah (versi 1.3, 2026-12-31)
Keputusan: **Cara A**, yaitu tombol kirim manual lewat menu Bagikan iPhone (WhatsApp/Mail). Data tetap di HP, tanpa server. Cara B (otomatis lewat Google Sheet + Apps Script, email mingguan, bot Telegram) disimpan sebagai opsi untuk Tahap 3.
- Tombol **"Kirim laporan ke Ayah"** selalu ada di Beranda. Isi: periode minggu ini (Senin–Minggu, sampai catatan terakhir; kalau minggu ini belum ada data, minggu lalu), total kWh & Rp, rata-rata/hari, hari paling boros (tanpa hari hasil bagi rata), pembelian token, sisa token & perkiraan habis.
- **Hari Minggu**, setelah menyimpan catatan meteran untuk hari Minggu (termasuk yang diisi Senin dini hari), muncul ajakan kirim laporan mingguan, sekali per minggu.
- **Token menipis** (habis ≤ batas hari di Pengaturan): banner punya tombol **"Kabari Ayah"** berisi peringatan + berapa hari token 200 rb cukup. Laporan biasa juga memakai peringatan ini sebagai penutup.
- WhatsApp otomatis tanpa klik tidak bisa gratis (butuh WhatsApp Business API berbayar).

## Laporan bulanan & peringatan 2 tingkat (versi 1.4, 2026-12-31)
Keputusan pemilik: laporan tidak lagi per minggu, tapi **per bulan kalender** (Desember = 1–31 Des, lalu otomatis Januari).
- **Isi laporan**: sisa token hari ini + setara rupiah (sisa kWh × harga per kWh token terakhir) dan perkiraan habis; bulan berjalan (kWh & Rp terpakai, berapa kali isi token & total bayar, perkiraan biaya sebulan penuh); rata-rata 7 hari terakhir (kWh & Rp per hari); tanggal data terakhir. "Hari paling boros" dan baris "dikirim dari aplikasi" dihapus.
- **Tanggal 1–3**: laporan ikut menampilkan ringkasan bulan lalu secara lengkap (penutupan bulan).
- **Ajakan kirim**: setelah mencatat hari Minggu atau hari terakhir bulan (sekali per tanggal).
- **Peringatan 2 tingkat**: 🟡 mulai menipis (habis ≤ 5 hari) dan 🔴 segera isi (habis ≤ 1 hari). Kedua batas bisa diubah di Pengaturan. Pesan berisi sisa kWh & Rp, perkiraan habis, pilihan token 100/200/500 rb beserta berapa hari cukup, dengan keterangan bertanda (*) bahwa hitungannya memakai rata-rata pemakaian 7 hari terakhir.
- **Kabar token sudah diisi**: setelah menyimpan Beli token, ada ajakan kirim "✅ Token listrik sudah diisi" ke Ayah, supaya tidak beli dobel.
- **Cek angka janggal**: kalau pemakaian per hari > 2× rata-rata 7 hari terakhir, aplikasi bertanya dulu sebelum menyimpan (bisa karena catatan beli token dobel, token belum dimasukkan ke meteran, atau salah ketik).

## Sinkron keluarga (versi 1.5, 2026-12-31)
Keputusan pemilik: aplikasi dipakai 3 orang (saya, Ayah, Kakak) dengan data yang sama, semuanya boleh mencatat.
- Teknologi: **Google Sheet + Apps Script** sebagai gudang data bersama (gratis, data di Google Drive pemilik, pemilik sudah biasa Apps Script). Firebase/Supabase tidak dipilih karena lebih teknis dan data di pihak ketiga.
- Orang rumah tetap memakai aplikasi kWh Rumah yang sama. Sambung lewat **kode sambung** `KWHRUMAH-...` (link + kunci) yang dikirim lewat WhatsApp, lalu ditempel di Pengaturan. QR tidak dipakai karena iPhone memisahkan data Safari dan aplikasi Layar Utama.
- Aturan gabung: per catatan, yang paling baru diubah menang; hapus disimpan sebagai tanda "dihapus" supaya ikut ke HP lain; satu tanggal satu catatan meteran (yang terakhir disimpan).
- Kode Apps Script ada di `kwh-tracker/apps-script/Code.gs` (tanpa rahasia; kunci dibuat otomatis di Properti Skrip). Panduan pemasangan: `docs/panduan-sinkron.md`.
- Pengaturan (harga, batas peringatan) tetap per HP, tidak ikut disinkron.

## Privasi
Struk token berisi data pribadi (nomor meter, IDPEL, nama, nomor token, rekening). **Jangan** disimpan di repo ini (repo publik) dan jangan dimasukkan ke aplikasi; cukup RP BAYAR dan JML KWH.

## Keputusan fitur Versi 1 (2026-12-13)
- Harga per kWh = **harga efektif** pembelian token terakhir (RP BAYAR ÷ JML KWH). Sebelum ada catatan beli token dipakai harga awal di Pengaturan (default Rp1.795).
- Catat meteran (1 angka, waktu otomatis) dan beli token (2 angka).
- Ringkasan: rata-rata/hari (7 hari terakhir), minggu ini (mulai Senin), bulan ini, dalam kWh dan Rp.
- Perkiraan sisa token sekarang dan tanggal habis.
- Grafik batang 7 dan 30 hari.
- Peringatan token menipis (default: habis dalam 3 hari).
- Cek salah input: sisa naik tanpa catatan beli token, maka aplikasi bertanya dulu.
- Catatan kejadian (opsional) di setiap catatan.
- Backup/pulihkan CSV + export ringkasan harian untuk Excel.

### Versi 2 (nanti, setelah ada data 2–4 minggu)
Kalkulator "berapa hari cukup" untuk rencana beli token, peringatan hari boros, buku kas token, bulan ini vs bulan lalu, pemakaian per orang, anggaran bulanan.

## Cara hitung di aplikasi (sejak versi 1.1, 2026-12-18)
Sistem **tutup buku per tanggal**, seperti saldo akhir harian di buku kas. Jam diabaikan.
- Setiap catatan meteran = **saldo akhir** untuk satu tanggal. Pengguna memilih tanggalnya sendiri (default hari ini). Lupa mencatat semalam lalu membaca meteran pagi harinya? Pilih tanggal kemarin.
- Satu tanggal hanya punya satu catatan meteran (kalau diisi lagi, aplikasi bertanya untuk mengganti).
- Terpakai tanggal X = sisa tanggal sebelumnya + token yang dibeli tanggal X − sisa tanggal X.
- Token yang dibeli pada tanggal yang sama dengan catatan pertama dianggap sudah termasuk di saldo itu.
- Ada tanggal yang terlewat? Pemakaiannya **dibagi rata** ke semua tanggal itu (ditandai "dibagi rata" dan batang grafik lebih pucat).
- Biaya = kWh × harga efektif pembelian token terakhir pada/sebelum tanggal itu.
- Rata-rata/hari = rata-rata 7 tanggal terakhir yang ada datanya.
- Perkiraan sisa sekarang = sisa catatan terakhir + token dibeli setelahnya − rata-rata × hari sejak akhir tanggal catatan terakhir.

### Kenapa diubah dari versi 1.0
Versi 1.0 membagi pemakaian per jam di antara dua catatan. Karena pengguna sering mencatat lewat tengah malam, hasilnya membingungkan ("terpakai 14,51 kWh dalam 4 jam", batang 0,6 kWh, rata-rata terlalu tinggi). Pengguna berpikir per tanggal, jadi perhitungan diubah per tanggal.

### Pindah data dari versi 1.0
Otomatis saat aplikasi dibuka: tanggal = tanggal yang tampil di riwayat lama (jam diabaikan). Data lama tetap disimpan di key `sistemrumah_kwh_data_v1` sebagai cadangan.

## Teknis
- File: `kwh-tracker/index.html`, `style.css`, `app.js`, `sw.js` (service worker), `manifest.webmanifest`, `icons/`.
- Data di localStorage dengan key `sistemrumah_kwh_data_v2` (versi 1.0 memakai `sistemrumah_kwh_data_v1`).
- Cache service worker memakai awalan `sistemrumah-kwh-` dan hanya menghapus cache miliknya sendiri (aman untuk bensin-tracker).
- Format CSV: pemisah titik koma (;) dan koma desimal, dengan baris `sep=;`, supaya rapi di Excel berbahasa Indonesia.
- Catatan iPhone: data di Safari dan di ikon Layar Utama **terpisah**. Selalu buka lewat ikon di Layar Utama.

## Riset: aplikasi serupa di GitHub (2026-12-13)
Dilihat dari deskripsi repo (isi README tidak bisa dibuka dari sesi ini):

| Repo | Fitur yang menarik |
|---|---|
| doolieSoft/suivi_compteurs_project | Catat angka meteran (listrik/air/gas), grafik, perkiraan tahunan, tanpa akun, data tetap di HP |
| nurkamol/svet-uchet | Analisis meteran listrik: pemakaian bulanan, tarif bertingkat, grafik, perkiraan; semua di browser, tanpa server |
| kkingori/tokenstimator | Kalkulator: beli token Rp X dapat berapa kWh |
| joshuaarao42-arch/KONSUMO | Tren pemakaian, deteksi pola tidak wajar, perkiraan ke depan |
| Pramodya-Alahakoon/Electricity-Monitoring-App | Peringatan, tips hemat, laporan, cari alat paling boros |
| GianfrancoPiazzolla/Charge-Master | PWA "premium" pencatat konsumsi energi kendaraan, beberapa profil |
