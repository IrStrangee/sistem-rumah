/* =========================================================
   kWh Rumah — aplikasi pencatat listrik token (prabayar)
   Semua data disimpan di HP (localStorage), tidak dikirim ke mana pun.
   ========================================================= */

const APP_VERSION = '1.0.0';

// PENTING: semua key localStorage memakai awalan "sistemrumah_kwh_"
// supaya tidak bentrok dengan aplikasi lain (bensin-tracker) di domain yang sama.
const STORAGE_KEY = 'sistemrumah_kwh_data_v1';

const DAY_MS = 24 * 60 * 60 * 1000;

/* ---------- 1. MENYIMPAN & MEMBACA DATA ---------- */

function defaultSettings() {
  return {
    pricePerKwh: 1795, // harga awal, hanya dipakai sebelum ada catatan beli token
    lowDays: 3,        // peringatan jika token habis dalam X hari
  };
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.readings)) {
      return {
        readings: saved.readings,
        purchases: saved.purchases || [],
        settings: Object.assign(defaultSettings(), saved.settings || {}),
      };
    }
  } catch (e) { /* data rusak: mulai dari kosong */ }
  return { readings: [], purchases: [], settings: defaultSettings() };
}

let data = loadData();

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ---------- 2. FORMAT ANGKA & TANGGAL (gaya Indonesia) ---------- */

const fmtKwh = (n, digits = 1) =>
  n.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const fmtRp = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
const pad = (n) => String(n).padStart(2, '0');
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const HARI_PANJANG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const fmtDate = (d) => `${HARI_PANJANG[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}`;
const fmtDateYear = (d) => `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
const fmtTime = (d) => `${pad(d.getHours())}.${pad(d.getMinutes())}`;
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// Untuk isi kolom <input type="datetime-local">
function toLocalInput(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Membaca angka desimal. Koma atau titik sama-sama dianggap pemisah desimal
// (meteran menampilkan "152.40", orang Indonesia biasa menulis "152,40").
function parseDecimal(text) {
  const t = String(text).trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
  return parseFloat(t);
}

// Membaca rupiah: buang semua selain angka ("Rp503.000" -> 503000)
function parseRupiah(text) {
  const t = String(text).replace(/[^\d]/g, '');
  return t ? parseInt(t, 10) : NaN;
}

/* ---------- 3. PERHITUNGAN ---------- */

const byTime = (a, b) => new Date(a.t) - new Date(b.t);

// Harga efektif per kWh pada waktu tertentu:
// pakai pembelian token terakhir sebelum waktu itu (Rp bayar ÷ kWh didapat).
function priceAt(time, purchases) {
  let price = null;
  for (const p of purchases) {
    if (new Date(p.t) <= time && p.kwh > 0) price = p.rp / p.kwh;
  }
  if (price === null && purchases.length > 0) price = purchases[0].rp / purchases[0].kwh;
  return price === null ? data.settings.pricePerKwh : price;
}

/*
  Inti perhitungan.
  Di antara dua catatan meteran (A lalu B):
     pemakaian = sisa A + token yang dibeli di antaranya − sisa B
  Pemakaian itu dianggap merata sepanjang waktu antara A dan B,
  jadi kalau ada hari yang terlewat, pemakaiannya otomatis dibagi rata.
*/
function compute() {
  const readings = [...data.readings].sort(byTime);
  const purchases = [...data.purchases].sort(byTime);
  const intervals = [];          // potongan waktu antar catatan
  const usageByReading = {};     // pemakaian sejak catatan sebelumnya (untuk Riwayat)
  const suspicious = new Set();  // catatan yang angkanya naik tanpa beli token

  for (let i = 1; i < readings.length; i++) {
    const a = readings[i - 1], b = readings[i];
    const ta = new Date(a.t), tb = new Date(b.t);
    if (tb <= ta) continue;
    const bought = purchases
      .filter((p) => new Date(p.t) > ta && new Date(p.t) <= tb)
      .reduce((s, p) => s + p.kwh, 0);
    let usage = a.kwh + bought - b.kwh;
    if (usage < -0.05) suspicious.add(b.id);
    usage = Math.max(0, usage);
    const price = priceAt(tb, purchases);
    intervals.push({ ta, tb, usage, price });
    usageByReading[b.id] = { usage, hours: (tb - ta) / 3600000 };
  }

  return { readings, purchases, intervals, usageByReading, suspicious };
}

// Total kWh & Rp yang terpakai di antara waktu t0 dan t1
function usageBetween(intervals, t0, t1) {
  let kwh = 0, rp = 0;
  for (const it of intervals) {
    const s = Math.max(it.ta, t0), e = Math.min(it.tb, t1);
    if (e <= s) continue;
    const part = it.usage * (e - s) / (it.tb - it.ta);
    kwh += part;
    rp += part * it.price;
  }
  return { kwh, rp };
}

// Rata-rata pemakaian per hari selama 7 hari terakhir yang tercatat
function averagePerDay(c) {
  if (c.intervals.length === 0) return null;
  const first = c.intervals[0].ta;
  const last = c.intervals[c.intervals.length - 1].tb;
  const from = new Date(Math.max(first, last - 7 * DAY_MS));
  const span = (last - from) / DAY_MS;
  if (span < 0.25) return null; // terlalu pendek untuk dihitung
  const u = usageBetween(c.intervals, from, last);
  return { kwh: u.kwh / span, rp: u.rp / span };
}

// Perkiraan sisa token sekarang & kapan habis
function estimate(c) {
  if (c.readings.length === 0) return null;
  const last = c.readings[c.readings.length - 1];
  const lastT = new Date(last.t);
  const now = new Date();
  const boughtAfter = c.purchases
    .filter((p) => new Date(p.t) > lastT)
    .reduce((s, p) => s + p.kwh, 0);
  const avg = averagePerDay(c);
  const elapsedDays = Math.max(0, (now - lastT) / DAY_MS);
  let kwhNow = last.kwh + boughtAfter - (avg ? avg.kwh * elapsedDays : 0);
  kwhNow = Math.max(0, kwhNow);
  const daysLeft = avg && avg.kwh > 0 ? kwhNow / avg.kwh : null;
  return {
    last, lastT, kwhNow, avg, daysLeft,
    emptyAt: daysLeft !== null ? new Date(now.getTime() + daysLeft * DAY_MS) : null,
  };
}

/* ---------- 4. TAMPILAN BERANDA ---------- */

const $ = (id) => document.getElementById(id);
let chartRange = 7;

function renderHome() {
  const now = new Date();
  $('today-label').textContent = fmtDate(now);
  const c = compute();
  const est = estimate(c);
  const banner = $('banner');
  banner.hidden = true;

  if (!est) {
    $('est-kwh').textContent = '–';
    $('est-bar').style.width = '0%';
    $('est-sub').textContent = 'Belum ada catatan. Tekan "+ Catat meteran".';
    $('last-reading').textContent = '';
  } else {
    $('est-kwh').textContent = fmtKwh(est.kwhNow);
    // Panjang bar: dibandingkan dengan sisa tertinggi dalam 60 hari terakhir
    const recent = c.readings.filter((r) => now - new Date(r.t) < 60 * DAY_MS).map((r) => r.kwh);
    const ref = Math.max(est.kwhNow, ...recent, 1);
    $('est-bar').style.width = Math.min(100, (est.kwhNow / ref) * 100) + '%';

    if (est.daysLeft === null) {
      $('est-sub').textContent = 'Catat lagi besok untuk mulai menghitung pemakaian.';
    } else {
      const d = est.daysLeft;
      const txt = d < 1 ? 'Habis kurang dari 1 hari lagi' : `Habis ± ${Math.floor(d)} hari lagi`;
      $('est-sub').textContent = `${txt} · ${fmtDate(est.emptyAt)}`;
      if (d <= data.settings.lowDays) {
        banner.hidden = false;
        banner.textContent = `⚠️ Token menipis: diperkirakan habis ${d < 1 ? 'hari ini' : 'dalam ' + Math.floor(d) + ' hari'}. Siapkan beli token.`;
      }
    }
    $('last-reading').textContent =
      `Catatan terakhir: ${fmtKwh(est.last.kwh, 2)} kWh · ${fmtDate(est.lastT)} ${fmtTime(est.lastT)}`;
  }

  // Ringkasan: dihitung sampai catatan terakhir
  const avg = est ? est.avg : null;
  $('s-avg').textContent = avg ? fmtKwh(avg.kwh) + ' kWh' : '–';
  $('s-avg-rp').textContent = avg ? fmtRp(avg.rp) : '';

  const endT = c.intervals.length ? c.intervals[c.intervals.length - 1].tb : null;
  const monday = startOfDay(now);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7)); // minggu mulai Senin
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const week = endT ? usageBetween(c.intervals, monday, endT) : null;
  const month = endT ? usageBetween(c.intervals, monthStart, endT) : null;
  $('s-week').textContent = week ? fmtKwh(week.kwh) + ' kWh' : '–';
  $('s-week-rp').textContent = week ? fmtRp(week.rp) : '';
  $('s-month').textContent = month ? fmtKwh(month.kwh) + ' kWh' : '–';
  $('s-month-rp').textContent = month ? fmtRp(month.rp) : '';

  renderChart(c);
}

// Grafik batang pemakaian per hari (SVG)
function renderChart(c) {
  const box = $('chart');
  if (c.intervals.length === 0) {
    box.innerHTML = '<div class="empty muted small">Grafik muncul setelah ada minimal 2 catatan meteran.</div>';
    $('chart-note').textContent = '';
    return;
  }
  const first = c.intervals[0].ta;
  const last = c.intervals[c.intervals.length - 1].tb;
  const lastDay = startOfDay(last);

  const days = [];
  for (let i = chartRange - 1; i >= 0; i--) {
    const d0 = new Date(lastDay); d0.setDate(d0.getDate() - i);
    const d1 = new Date(d0); d1.setDate(d1.getDate() + 1);
    const covered = d1 > first && d0 < last;
    const u = covered ? usageBetween(c.intervals, d0, d1) : null;
    days.push({ d: d0, kwh: u ? u.kwh : null, partial: d1 > last || d0 < first });
  }

  const W = 340, H = 170, top = 22, bottom = 22;
  const max = Math.max(1, ...days.map((x) => x.kwh || 0));
  const slot = W / days.length;
  const bw = Math.max(4, slot * 0.62);
  const showValues = chartRange <= 7;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik pemakaian ${chartRange} hari">`;

  days.forEach((x, i) => {
    const cx = i * slot + slot / 2;
    const isLast = i === days.length - 1;
    if (x.kwh !== null) {
      const h = Math.max(2, (x.kwh / max) * (H - top - bottom));
      const y = H - bottom - h;
      const fill = isLast ? '#0F766E' : '#B7D3CC';
      svg += `<rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${h}" rx="${Math.min(6, bw / 2)}" fill="${fill}"><title>${fmtDate(x.d)}: ${fmtKwh(x.kwh)} kWh</title></rect>`;
      if (showValues) {
        svg += `<text x="${cx}" y="${y - 5}" text-anchor="middle" font-size="10" fill="#14302B" font-weight="600">${fmtKwh(x.kwh)}</text>`;
      }
    } else {
      svg += `<rect x="${cx - bw / 2}" y="${H - bottom - 2}" width="${bw}" height="2" fill="#D6DDD8"></rect>`;
    }
    const label = chartRange <= 7 ? HARI[x.d.getDay()] : (i % 5 === 4 || isLast ? String(x.d.getDate()) : '');
    if (label) {
      svg += `<text x="${cx}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#5B6B66">${label}</text>`;
    }
  });
  svg += '</svg>';
  box.innerHTML = svg;
  $('chart-note').textContent = 'Batang terakhir = hari catatan terakhir (bisa belum penuh sehari).';
}

/* ---------- 5. HALAMAN RIWAYAT ---------- */

const ICON_METER = '<svg viewBox="0 0 24 24"><path d="M5 17a7 7 0 1 1 14 0"/><path d="M12 17l4-5"/></svg>';
const ICON_BUY = '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
const ICON_DEL = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function renderHistory() {
  const c = compute();
  const all = [
    ...data.readings.map((r) => ({ ...r, type: 'reading' })),
    ...data.purchases.map((p) => ({ ...p, type: 'purchase' })),
  ].sort((a, b) => new Date(b.t) - new Date(a.t));

  const list = $('history-list');
  if (all.length === 0) {
    list.innerHTML = '<div class="card muted small">Belum ada catatan.</div>';
    return;
  }

  let html = '', currentDay = '';
  for (const e of all) {
    const t = new Date(e.t);
    const k = dayKey(t);
    if (k !== currentDay) {
      if (currentDay) html += '</div>';
      html += `<div class="day-group"><div class="day-title">${fmtDate(t)} ${t.getFullYear()}</div>`;
      currentDay = k;
    }
    let title, sub = fmtTime(t), icon, cls = '', extra = '';
    if (e.type === 'reading') {
      icon = ICON_METER;
      title = `Sisa ${fmtKwh(e.kwh, 2)} kWh`;
      const u = c.usageByReading[e.id];
      if (u) sub += ` · terpakai ${fmtKwh(u.usage, 2)} kWh dalam ${u.hours >= 36 ? fmtKwh(u.hours / 24) + ' hari' : Math.round(u.hours) + ' jam'}`;
      if (c.suspicious.has(e.id)) extra += '<div class="item-warn">Sisa naik padahal tidak ada catatan beli token. Lupa catat beli token?</div>';
    } else {
      icon = ICON_BUY; cls = 'buy';
      title = `Beli token +${fmtKwh(e.kwh, 1)} kWh`;
      sub += ` · ${fmtRp(e.rp)} · ${fmtRp(e.rp / e.kwh)}/kWh`;
    }
    if (e.note) extra += `<div class="item-note">${escapeHtml(e.note)}</div>`;
    html += `<div class="item">
      <div class="item-icon ${cls}">${icon}</div>
      <div class="item-main"><div class="item-title">${title}</div><div class="item-sub">${sub}</div>${extra}</div>
      <button type="button" class="item-del" aria-label="Hapus catatan" data-del="${e.type}:${e.id}">${ICON_DEL}</button>
    </div>`;
  }
  html += '</div>';
  list.innerHTML = html;
}

$('history-list').addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-del]');
  if (!btn) return;
  const [type, id] = btn.dataset.del.split(':');
  if (!confirm('Hapus catatan ini?')) return;
  if (type === 'reading') data.readings = data.readings.filter((r) => r.id !== id);
  else data.purchases = data.purchases.filter((p) => p.id !== id);
  saveData();
  renderAll();
  toast('Catatan dihapus');
});

/* ---------- 6. FORM CATAT METERAN & BELI TOKEN ---------- */

function openDialog(dlg) {
  dlg.querySelectorAll('.form-error').forEach((e) => (e.textContent = ''));
  dlg.showModal();
}
document.querySelectorAll('[data-close]').forEach((b) =>
  b.addEventListener('click', () => b.closest('dialog').close()));

$('btn-reading').addEventListener('click', () => {
  $('form-reading').reset();
  $('r-time').value = toLocalInput(new Date());
  openDialog($('dlg-reading'));
  setTimeout(() => $('r-kwh').focus(), 50);
});

$('form-reading').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const kwh = parseDecimal($('r-kwh').value);
  const time = new Date($('r-time').value);
  if (isNaN(kwh)) { $('r-error').textContent = 'Isi sisa kWh dengan angka, misalnya 152,40'; return; }
  if (isNaN(time)) { $('r-error').textContent = 'Waktu belum diisi.'; return; }
  if (time > new Date(Date.now() + 5 * 60000)) { $('r-error').textContent = 'Waktu tidak boleh di masa depan.'; return; }

  // Cek salah input: sisa naik padahal tidak ada catatan beli token
  const before = [...data.readings].filter((r) => new Date(r.t) < time).sort(byTime).pop();
  if (before) {
    const bought = data.purchases
      .filter((p) => new Date(p.t) > new Date(before.t) && new Date(p.t) <= time)
      .reduce((s, p) => s + p.kwh, 0);
    if (kwh > before.kwh + bought + 0.05) {
      const ok = confirm(
        `Sisa kWh naik dari ${fmtKwh(before.kwh, 2)} menjadi ${fmtKwh(kwh, 2)}, ` +
        'padahal belum ada catatan beli token.\n\n' +
        'Tekan "Batal" untuk memeriksa angka atau mencatat beli token dulu.\n' +
        'Tekan "OK" untuk tetap menyimpan.');
      if (!ok) return;
    }
  }

  data.readings.push({ id: newId(), t: time.toISOString(), kwh, note: $('r-note').value.trim() });
  saveData();
  $('dlg-reading').close();
  renderAll();
  toast('Catatan meteran tersimpan ✓');
});

$('btn-purchase').addEventListener('click', () => {
  $('form-purchase').reset();
  $('p-time').value = toLocalInput(new Date());
  $('p-hint').textContent = 'Lihat struk / SMS token: baris "RP BAYAR" dan "JML KWH".';
  openDialog($('dlg-purchase'));
  setTimeout(() => $('p-rp').focus(), 50);
});

function updatePurchaseHint() {
  const rp = parseRupiah($('p-rp').value), kwh = parseDecimal($('p-kwh').value);
  if (rp > 0 && kwh > 0) $('p-hint').textContent = `Harga efektif: ${fmtRp(rp / kwh)} per kWh`;
}
$('p-rp').addEventListener('input', updatePurchaseHint);
$('p-kwh').addEventListener('input', updatePurchaseHint);

$('form-purchase').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const rp = parseRupiah($('p-rp').value);
  const kwh = parseDecimal($('p-kwh').value);
  const time = new Date($('p-time').value);
  if (!(rp > 0)) { $('p-error').textContent = 'Isi RP BAYAR, misalnya 503000'; return; }
  if (!(kwh > 0)) { $('p-error').textContent = 'Isi JML KWH, misalnya 280,2'; return; }
  if (isNaN(time)) { $('p-error').textContent = 'Waktu belum diisi.'; return; }

  data.purchases.push({ id: newId(), t: time.toISOString(), rp, kwh, note: $('p-note').value.trim() });
  saveData();
  $('dlg-purchase').close();
  renderAll();
  toast('Pembelian token tersimpan ✓ Jangan lupa catat sisa meteran setelah token dimasukkan.');
});

/* ---------- 7. PENGATURAN, BACKUP & PULIHKAN ---------- */

function renderSettings() {
  $('set-price').value = Math.round(data.settings.pricePerKwh).toLocaleString('id-ID');
  $('set-lowdays').value = data.settings.lowDays;
  $('app-version').textContent = 'versi ' + APP_VERSION;
}

$('btn-save-settings').addEventListener('click', () => {
  const price = parseRupiah($('set-price').value);
  const low = parseInt($('set-lowdays').value, 10);
  if (!(price > 0) || !(low >= 0)) { toast('Periksa lagi isian pengaturan'); return; }
  data.settings.pricePerKwh = price;
  data.settings.lowDays = low;
  saveData();
  renderAll();
  toast('Pengaturan tersimpan ✓');
});

// CSV memakai titik koma (;) dan koma desimal supaya langsung rapi di Excel berbahasa Indonesia
const numCsv = (n) => (n === '' || n === undefined || n === null) ? '' : String(n).replace('.', ',');
const csvCell = (s) => /[";\n]/.test(String(s)) ? '"' + String(s).replace(/"/g, '""') + '"' : String(s);
const timeCsv = (d) => `${dayKey(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

function download(filename, text) {
  const blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

$('btn-export').addEventListener('click', () => {
  const rows = [['id', 'jenis', 'waktu', 'sisa_kwh', 'rp_bayar', 'kwh_beli', 'catatan']];
  const all = [
    ...data.readings.map((r) => [r.id, 'meteran', timeCsv(new Date(r.t)), numCsv(r.kwh), '', '', r.note || '']),
    ...data.purchases.map((p) => [p.id, 'beli_token', timeCsv(new Date(p.t)), '', p.rp, numCsv(p.kwh), p.note || '']),
  ].sort((a, b) => a[2].localeCompare(b[2]));
  const text = 'sep=;\n' + rows.concat(all).map((r) => r.map(csvCell).join(';')).join('\n');
  download(`kwh-rumah-backup-${dayKey(new Date())}.csv`, text);
  toast('Backup diunduh. Simpan di app Files / iCloud Drive.');
});

$('btn-export-daily').addEventListener('click', () => {
  const c = compute();
  if (c.intervals.length === 0) { toast('Belum ada data pemakaian'); return; }
  const first = startOfDay(c.intervals[0].ta), last = c.intervals[c.intervals.length - 1].tb;
  const rows = [['tanggal', 'hari', 'pemakaian_kwh', 'biaya_rp']];
  for (let d = new Date(first); d < last; d.setDate(d.getDate() + 1)) {
    const d1 = new Date(d); d1.setDate(d1.getDate() + 1);
    const u = usageBetween(c.intervals, d, d1);
    rows.push([dayKey(d), HARI_PANJANG[d.getDay()], numCsv(u.kwh.toFixed(2)), Math.round(u.rp)]);
  }
  download(`kwh-rumah-harian-${dayKey(new Date())}.csv`, 'sep=;\n' + rows.map((r) => r.join(';')).join('\n'));
});

// Pembaca CSV sederhana (mendukung tanda kutip)
function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines[0] && lines[0].startsWith('sep=')) lines.shift();
  const sep = lines[0] && lines[0].includes(';') ? ';' : ',';
  return lines.map((line) => {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === sep) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  });
}

$('file-import').addEventListener('change', async (ev) => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    const rows = parseCsv(await file.text());
    const head = rows.shift().map((h) => h.trim());
    const col = (name) => head.indexOf(name);
    if (col('jenis') < 0 || col('waktu') < 0) throw new Error('Format file tidak dikenal');
    const readings = [], purchases = [];
    for (const r of rows) {
      const t = new Date(r[col('waktu')].replace(' ', 'T'));
      if (isNaN(t)) continue;
      const id = r[col('id')] || newId();
      const note = r[col('catatan')] || '';
      if (r[col('jenis')] === 'meteran') {
        readings.push({ id, t: t.toISOString(), kwh: parseDecimal(r[col('sisa_kwh')]), note });
      } else if (r[col('jenis')] === 'beli_token') {
        purchases.push({ id, t: t.toISOString(), rp: parseRupiah(r[col('rp_bayar')]), kwh: parseDecimal(r[col('kwh_beli')]), note });
      }
    }
    const valid = (x) => !isNaN(x.kwh) && (x.rp === undefined || !isNaN(x.rp));
    if (!confirm(`File berisi ${readings.length} catatan meteran dan ${purchases.length} pembelian token.\n\nGanti SEMUA data di HP ini dengan isi file?`)) return;
    data.readings = readings.filter(valid);
    data.purchases = purchases.filter(valid);
    saveData();
    renderAll();
    toast('Data berhasil dipulihkan ✓');
  } catch (e) {
    alert('Gagal membaca file: ' + e.message);
  }
});

$('btn-reset').addEventListener('click', () => {
  if (!confirm('Hapus SEMUA catatan? Sebaiknya unduh backup dulu.')) return;
  if (!confirm('Yakin? Data yang dihapus tidak bisa dikembalikan.')) return;
  data = { readings: [], purchases: [], settings: data.settings };
  saveData();
  renderAll();
  toast('Semua data dihapus');
});

/* ---------- 8. NAVIGASI & LAIN-LAIN ---------- */

document.querySelectorAll('.tab').forEach((tab) =>
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === 'page-' + tab.dataset.page));
    window.scrollTo(0, 0);
  }));

document.querySelectorAll('.seg-btn').forEach((b) =>
  b.addEventListener('click', () => {
    chartRange = parseInt(b.dataset.range, 10);
    document.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x === b));
    renderChart(compute());
  }));

let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

function renderAll() {
  renderHome();
  renderHistory();
  renderSettings();
}

renderAll();
// Perbarui perkiraan saat aplikasi dibuka lagi dari latar belakang
document.addEventListener('visibilitychange', () => { if (!document.hidden) renderHome(); });

// Service worker: supaya aplikasi bisa dibuka walau sedang offline
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
