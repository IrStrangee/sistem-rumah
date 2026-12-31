# Panduan Sinkron Keluarga (kWh Rumah 1.5)

Supaya aplikasi kWh Rumah di HP saya, Ayah, dan Kakak berisi data yang sama.
Aplikasinya tetap sama untuk semua orang. Google Sheet hanya bekerja di belakang sebagai gudang data bersama.

```
HP saya  ─┐
HP Ayah  ─┼──▶  Google Sheet "Data Listrik Rumah" (di Google Drive saya)
HP Kakak ─┘
```

## Bagian 1: Menyiapkan Google Sheet (sekali saja, di laptop, ±10 menit)
1. Buka https://sheets.new lalu beri nama **Data Listrik Rumah**.
2. Menu **Ekstensi → Apps Script**.
3. Hapus semua isi `Code.gs`, lalu tempel isi file [`kwh-tracker/apps-script/Code.gs`](../kwh-tracker/apps-script/Code.gs) dari repo ini. Tekan 💾 **Simpan**.
4. Kanan atas: **Terapkan → Deployment baru**.
   - Ikon ⚙️ di "Pilih jenis" → **Aplikasi web**
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja**
   - Tekan **Terapkan**, lalu **Izinkan akses** dan pilih akun Google.
   - Kalau muncul "Google belum memverifikasi aplikasi ini": tekan **Lanjutan → Buka (tidak aman)**. Ini normal untuk script buatan sendiri.
5. Di atas editor, pilih fungsi **buatKodeSambung**, lalu tekan **▶ Jalankan**.
6. Di **Log eksekusi** muncul kode yang diawali `KWHRUMAH-...`. Salin seluruh kode itu dan kirim ke HP sendiri, misalnya lewat WhatsApp "Pesan ke diri sendiri".

## Bagian 2: Menyambungkan HP saya
1. Buka kWh Rumah dari ikon di Layar Utama → **Pengaturan → Sinkron keluarga**.
2. Nama: isi nama sendiri. Kode sambung: tempel kode `KWHRUMAH-...`.
3. Tekan **Sambungkan**. Semua catatan lama di HP saya akan terkirim ke Sheet.

## Bagian 3: Menyambungkan HP Ayah & Kakak
1. Di HP saya: **Pengaturan → Kirim kode sambung ke keluarga** → WhatsApp → Ayah / Kakak.
2. Di HP mereka: buka link aplikasi di **Safari** → **Bagikan → Tambah ke Layar Utama**.
3. Buka aplikasi **dari ikon** (bukan dari Safari) → Pengaturan → Sinkron keluarga → isi nama (**Ayah** / **Kakak**) → tempel kode → **Sambungkan**.

## Cara kerjanya
- Sinkron otomatis saat aplikasi dibuka, saat kembali ke aplikasi, dan setiap kali menyimpan atau menghapus catatan.
- Kalau sedang offline, catatan tetap tersimpan di HP dan dikirim otomatis saat online lagi.
- Riwayat menampilkan siapa yang mencatat (misalnya "· Ayah").
- Untuk catatan yang sama, perubahan **paling baru** yang dipakai.
- Satu tanggal hanya punya satu catatan meteran. Kalau dua orang mencatat tanggal yang sama, catatan yang terakhir disimpan yang dipakai.
- Catatan yang dihapus tetap terlihat di Sheet dengan tanda `ya` di kolom **dihapus**, jadi masih bisa dilacak.
- Kalau HP Ayah tersambung dengan nama "Ayah", ajakan "Kabari Ayah" tidak muncul di HP Ayah.

## Keamanan & privasi
- Data tersimpan di Google Drive saya sendiri, bukan di GitHub. Repo publik hanya berisi kode, tanpa link dan tanpa kunci.
- Kode sambung berisi link + kunci rahasia. **Hanya kirim ke keluarga.**
- Kalau kode bocor: buka Apps Script → ⚙️ Setelan project → Properti skrip → hapus `KUNCI` → jalankan lagi `buatKodeSambung` → kirim kode baru ke keluarga (semua HP perlu disambungkan ulang).
- Jangan ubah isi tab **Data** secara manual. Kalau ingin olah data (pivot, grafik), buat tab baru yang mengambil dari tab Data.

## Kalau ada masalah
| Pesan di aplikasi | Artinya / solusinya |
|---|---|
| Kode sambung salah | Kunci berubah. Minta kode baru (Bagian 1 langkah 5). |
| Gagal sinkron: Failed to fetch | Deploy belum "Siapa saja", atau link berubah. Ulangi Bagian 1 langkah 4–6. |
| Sedang offline | Tunggu ada sinyal; nanti terkirim sendiri. |
