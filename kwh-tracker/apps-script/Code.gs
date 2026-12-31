/* =========================================================
   kWh Rumah — Sinkron keluarga (Google Apps Script)

   File ini ditempel ke Apps Script milik Google Sheet "Data Listrik Rumah".
   Semua HP keluarga mengirim & mengambil catatan lewat sini,
   jadi isinya selalu sama di semua HP.

   Cara pasang (lihat docs/panduan-sinkron.md):
   1. Google Sheet baru → Ekstensi → Apps Script → hapus isi, tempel file ini, Simpan
   2. Terapkan → Deployment baru → jenis "Aplikasi web"
      Jalankan sebagai: Saya · Yang memiliki akses: Siapa saja → Terapkan
   3. Pilih fungsi "buatKodeSambung" di atas → Jalankan → izinkan akses
   4. Salin kode KWHRUMAH-... dari "Log eksekusi" → tempel di aplikasi

   Tidak ada data rahasia di file ini. Kunci dibuat otomatis
   dan disimpan di Properti Skrip (tidak ikut ke GitHub).
   ========================================================= */

const NAMA_TAB = 'Data';
const KOLOM = ['id', 'jenis', 'tanggal', 'sisa_kwh', 'rp_bayar', 'kwh_beli', 'nominal_token', 'catatan', 'oleh', 'diubah', 'dihapus'];
const COL_DIUBAH = KOLOM.indexOf('diubah');

// Kunci rahasia: dibuat sekali, disimpan di Properti Skrip
function kunci_() {
  const props = PropertiesService.getScriptProperties();
  let k = props.getProperty('KUNCI');
  if (!k) {
    k = Utilities.getUuid().replace(/-/g, '');
    props.setProperty('KUNCI', k);
  }
  return k;
}

// Tab "Data" (dibuat otomatis kalau belum ada). Semua kolom berformat teks
// supaya tanggal & angka tidak diubah otomatis oleh Google Sheet.
function tab_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(NAMA_TAB);
  if (!sh) {
    sh = ss.insertSheet(NAMA_TAB);
    sh.getRange(1, 1, 1, KOLOM.length).setValues([KOLOM]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  sh.getRange(1, 1, sh.getMaxRows(), KOLOM.length).setNumberFormat('@');
  return sh;
}

// JALANKAN INI SEKALI setelah Deploy: menampilkan kode sambung di Log eksekusi
function buatKodeSambung() {
  tab_();
  const url = ScriptApp.getService().getUrl();
  if (!url) throw new Error('Deploy dulu sebagai Aplikasi web (Terapkan → Deployment baru), lalu jalankan lagi.');
  const kode = 'KWHRUMAH-' + Utilities.base64EncodeWebSafe(JSON.stringify({ u: url, k: kunci_() }));
  Logger.log('Salin kode di bawah ini ke aplikasi kWh Rumah (Pengaturan → Sinkron keluarga):');
  Logger.log(kode);
  Logger.log('Jangan sebar kode ini selain ke keluarga.');
  return kode;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return json_({ ok: true, pesan: 'Sinkron kWh Rumah aktif' });
}

// Aplikasi mengirim semua catatannya. Untuk setiap id, yang paling baru diubah yang dipakai.
// Balasan: seluruh isi tab Data, supaya HP bisa menyamakan isinya.
function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Permintaan tidak valid' }); }
  if (!req || req.kunci !== kunci_()) return json_({ ok: false, error: 'Kode sambung salah' });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = tab_();
    const last = sh.getLastRow();
    let rows = last > 1 ? sh.getRange(2, 1, last - 1, KOLOM.length).getValues().map((r) => r.map(String)) : [];
    const index = {};
    rows.forEach((r, i) => { index[r[0]] = i; });

    let changed = false;
    (req.rows || []).forEach((o) => {
      const r = KOLOM.map((c) => (o[c] === undefined || o[c] === null ? '' : String(o[c])));
      if (!r[0]) return;
      const i = index[r[0]];
      if (i === undefined) {
        index[r[0]] = rows.length;
        rows.push(r);
        changed = true;
      } else if (Number(r[COL_DIUBAH]) > Number(rows[i][COL_DIUBAH])) {
        // Catatan dihapus: isi lamanya tetap terlihat di Sheet, hanya ditandai "ya" di kolom dihapus
        if (r[KOLOM.indexOf('dihapus')] === 'ya') r.forEach((x, j) => { if (x === '') r[j] = rows[i][j]; });
        rows[i] = r;
        changed = true;
      }
    });

    if (changed) {
      rows.sort((a, b) => (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0)); // urut tanggal, enak dibaca
      sh.getRange(2, 1, rows.length, KOLOM.length).setValues(rows);
    }
    return json_({
      ok: true,
      rows: rows.map((r) => { const o = {}; KOLOM.forEach((c, j) => { o[c] = r[j]; }); return o; }),
    });
  } finally {
    lock.releaseLock();
  }
}
