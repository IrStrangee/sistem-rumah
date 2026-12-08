# Monitor kWh Manual (Token)

Catatan diskusi dan keputusan untuk aplikasi `kwh-tracker/`.

## Ide dasar
- Setiap hari mencatat **sisa kWh** di meteran token.
- Saat beli token, mencatat **nominal rupiah** dan **kWh yang didapat**.
- Aplikasi menghitung pemakaian kWh & biaya per hari, minggu, bulan, dan memperkirakan kapan token habis.

## Keputusan

| Topik | Keputusan | Tanggal |
|---|---|---|
| Kebiasaan mencatat | **Tidak tentu**: kadang terlewat 1–2 hari, jam berubah-ubah. Aplikasi harus membagi rata pemakaian di antara dua catatan ke setiap hari yang dilewati. | 2026-12-08 |
| Gaya tampilan | **B · Segar Hemat**: tema terang, hijau tosca (#0F766E) dengan aksen hijau limau (#A3E635), kartu sudut membulat, angka sisa kWh besar, bar sisa token, grafik batang 7 hari, tombol besar "+ Catat meteran". | 2026-12-08 |
| Logo | Logo B: rumah putih berisi jarum meteran di atas kotak hijau tosca. Dibuat sendiri (SVG), bukan logo PLN atau merek lain. | 2026-12-08 |
| Ikon iPhone | Ikon PNG 180×180 (apple-touch-icon) dibuat dari SVG logo. | 2026-12-08 |

## Catatan soal logo & ikon
- Boleh memakai ikon dari koleksi berlisensi terbuka (mis. Lucide, Tabler Icons, Phosphor; lisensi MIT).
- Jangan memakai logo PLN / merek lain / gambar acak dari internet.

## Belum diputuskan (menunggu jawaban)
1. Daya listrik rumah (VA): ditanyakan ke Ayah (lihat struk token: "TARIF/DAYA").
2. Contoh pembelian token: nominal Rp dan kWh yang didapat.
3. Cara menghitung harga per kWh. Usulan: **harga efektif** = Rp dibayar ÷ kWh didapat (sudah termasuk pajak & admin).
4. Fitur tambahan: grafik, anggaran bulanan, backup/export CSV, peringatan token menipis.
