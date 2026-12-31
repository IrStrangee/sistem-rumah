/* =========================================================
   kWh Rumah — aplikasi pencatat listrik token (prabayar)
   Data disimpan di HP (localStorage). Kalau Sinkron keluarga diaktifkan,
   catatan juga dikirim ke Google Sheet milik pemilik rumah.
   ========================================================= */

const APP_VERSION = '1.5.0';

// PENTING: semua key localStorage memakai awalan "sistemrumah_kwh_"
// supaya tidak bentrok dengan aplikasi lain (bensin-tracker) di domain yang sama.
const STORAGE_KEY = 'sistemrumah_kwh_data_v2';
const OLD_STORAGE_KEY = 'sistemrumah_kwh_data_v1'; // format lama (versi 1.0), dibiarkan sebagai cadangan

const DAY_MS = 24 * 60 * 60 * 1000;

/* ---------- 1. FORMAT ANGKA & TANGGAL (gaya Indonesia) ---------- */

const fmtKwh = (n, digits = 1) =>
  n.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const fmtRp = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
const pad = (n) => String(n).padStart(2, '0');
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const HARI_PANJANG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// Tanggal disimpan sebagai teks "YYYY-MM-DD" (tanpa jam)
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d); };
const daysBetween = (k1, k2) => Math.round((fromKey(k2) - fromKey(k1)) / DAY_MS);
const todayKey = () => dayKey(new Date());

const fmtTime = (d) => `${pad(d.getHours())}.${pad(d.getMinutes())}`;
const fmtDate = (d) => `${HARI_PANJANG[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}`;
const fmtKey = (k) => fmtDate(fromKey(k));
const fmtKeyShort = (k) => { const d = fromKey(k); return `${HARI[d.getDay()]} ${d.getDate()} ${BULAN[d.getMonth()]}`; };

// Membaca angka desimal. Koma atau titik sama-sama dianggap pemisah desimal
// (meteran menampilkan "152.40", orang Indonesia biasa menulis "152,40").
function parseDecimal(text) {
  const t = String(text).trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
  return parseFloat(t);
}

// Membaca angka format Indonesia yang bisa memakai titik ribuan: "1.699,53" -> 1699.53
function parseIdNumber(text) {
  let t = String(text).trim().replace(/\s/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
  return parseFloat(t);
}

// Membaca rupiah: buang semua selain angka ("Rp503.000" -> 503000)
function parseRupiah(text) {
  const t = String(text).replace(/[^\d]/g, '');
  return t ? parseInt(t, 10) : NaN;
}

/* ---------- 2. MENYIMPAN & MEMBACA DATA ---------- */

function defaultSettings() {
  return {
    pricePerKwh: 1795, // harga awal, hanya dipakai sebelum ada catatan beli token
    lowDays: 5,        // peringatan awal (kuning) jika token habis dalam X hari
    urgentDays: 1,     // peringatan mendesak (merah) jika token habis dalam X hari
    tariff: 1699.53,   // tarif PLN per kWh sebelum pajak (golongan R2/3500 VA)
    taxPct: 5,         // pajak penerangan jalan (PBJT) dalam persen
  };
}

/*
  Format data:
  - readings  (catatan meteran): { id, d: "YYYY-MM-DD", kwh, note, at }
  - purchases (beli token):      { id, d: "YYYY-MM-DD", nominal, rp, kwh, note, at }
    nominal = nilai paket token (mis. 200000), rp = total yang dibayar termasuk admin
  "d" = tanggal pembukuan (yang dipilih pengguna). "at" = kapan diketik (info saja).
*/

// Ubah data versi 1.0 (pakai tanggal+jam) ke format baru (tanggal saja).
// Tanggal yang dipakai = tanggal yang tampil di riwayat; jamnya diabaikan.
function migrateFromV1(old) {
  const sorted = [...(old.readings || [])].sort((a, b) => new Date(a.t) - new Date(b.t));
  const byDate = {};
  for (const r of sorted) { // kalau satu tanggal ada 2 catatan, yang terakhir dipakai
    byDate[dayKey(new Date(r.t))] = { id: r.id, d: dayKey(new Date(r.t)), kwh: r.kwh, note: r.note || '', at: r.t };
  }
  return {
    readings: Object.values(byDate),
    purchases: (old.purchases || []).map((p) => ({ id: p.id, d: dayKey(new Date(p.t)), rp: p.rp, kwh: p.kwh, note: p.note || '', at: p.t })),
    settings: Object.assign(defaultSettings(), old.settings || {}),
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
        tombs: saved.tombs || {},
        sync: saved.sync || null,
      };
    }
    const old = JSON.parse(localStorage.getItem(OLD_STORAGE_KEY));
    if (old && Array.isArray(old.readings)) {
      const migrated = migrateFromV1(old);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch (e) { /* data rusak: mulai dari kosong */ }
  return { readings: [], purchases: [], settings: defaultSettings() };
}

let data = loadData();
if (!data.tombs) data.tombs = {};
if (data.sync === undefined) data.sync = null;
// Versi 1.4: peringatan jadi 2 tingkat (kuning 5 hari, merah 1 hari)
if (data.settings.urgentDays === undefined) { data.settings.urgentDays = 1; data.settings.lowDays = 5; }

// Daftar id yang terakhir tersimpan: untuk mengetahui catatan mana yang dihapus
const currentIds = () => new Set([...data.readings, ...data.purchases].map((r) => r.id));
let knownIds = currentIds();

function saveData(opts = {}) {
  const now = Date.now();
  let changed = false;
  const ids = currentIds();
  for (const r of [...data.readings, ...data.purchases]) {
    if (!r.upd) { r.upd = now; r.by = r.by || syncName(); changed = true; } // catatan baru / diedit
    delete data.tombs[r.id];
  }
  for (const id of knownIds) if (!ids.has(id) && !data.tombs[id]) { data.tombs[id] = now; changed = true; } // dihapus
  knownIds = ids;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  if (changed && !opts.fromSync) scheduleSync();
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ---------- 3. PERHITUNGAN (sistem "tutup buku" per tanggal) ---------- */

// Urutkan berdasarkan tanggal, lalu waktu diketik
const byDate = (a, b) => a.d.localeCompare(b.d) || String(a.at).localeCompare(String(b.at));

// Harga efektif per kWh untuk suatu tanggal:
// pakai pembelian token terakhir pada/sebelum tanggal itu (Rp bayar ÷ kWh didapat).
function priceAt(dateKey, purchases) {
  let price = null;
  for (const p of purchases) {
    if (p.d <= dateKey && p.kwh > 0) price = p.rp / p.kwh;
  }
  if (price === null && purchases.length > 0) price = purchases[0].rp / purchases[0].kwh;
  return price === null ? data.settings.pricePerKwh : price;
}

/*
  Inti perhitungan, seperti buku kas:
     Terpakai tanggal X = sisa tanggal sebelumnya + token dibeli tanggal X − sisa tanggal X
  Kalau ada tanggal yang tidak dicatat, pemakaiannya dibagi rata ke semua tanggal itu.
*/
function compute() {
  const readings = [...data.readings].sort(byDate);
  const purchases = [...data.purchases].sort(byDate);
  const daily = {};             // "YYYY-MM-DD" -> { kwh, rp, split }
  const usageByReading = {};    // pemakaian sejak catatan sebelumnya (untuk Riwayat)
  const suspicious = new Set(); // catatan yang angkanya naik tanpa beli token

  for (let i = 1; i < readings.length; i++) {
    const a = readings[i - 1], b = readings[i];
    const gap = daysBetween(a.d, b.d);
    if (gap <= 0) continue;
    const bought = purchases
      .filter((p) => p.d > a.d && p.d <= b.d)
      .reduce((s, p) => s + p.kwh, 0);
    let usage = a.kwh + bought - b.kwh;
    if (usage < -0.05) suspicious.add(b.id);
    usage = Math.max(0, usage);
    const price = priceAt(b.d, purchases);
    for (let k = 1; k <= gap; k++) {
      daily[addDays(a.d, k)] = { kwh: usage / gap, rp: (usage / gap) * price, split: gap };
    }
    usageByReading[b.id] = { usage, gap, rp: usage * price };
  }

  return { readings, purchases, daily, usageByReading, suspicious };
}

// Total pemakaian dari tanggal "from" sampai "to" (keduanya ikut dihitung)
function sumDaily(daily, from, to) {
  let kwh = 0, rp = 0, days = 0;
  for (const [k, v] of Object.entries(daily)) {
    if (k >= from && k <= to) { kwh += v.kwh; rp += v.rp; days++; }
  }
  return { kwh, rp, days };
}

// Rata-rata pemakaian per hari dari 7 tanggal terakhir yang ada datanya
function averagePerDay(c) {
  const keys = Object.keys(c.daily).sort().slice(-7);
  if (keys.length === 0) return null;
  const s = sumDaily(c.daily, keys[0], keys[keys.length - 1]);
  return { kwh: s.kwh / s.days, rp: s.rp / s.days, days: s.days };
}

// Perkiraan sisa token sekarang & kapan habis
function estimate(c) {
  if (c.readings.length === 0) return null;
  const last = c.readings[c.readings.length - 1];
  const now = new Date();
  const boughtAfter = c.purchases.filter((p) => p.d > last.d).reduce((s, p) => s + p.kwh, 0);
  const avg = averagePerDay(c);
  // Sisa yang dicatat = sisa di akhir tanggal itu. Hitung waktu sejak tengah malam setelahnya.
  const elapsedDays = Math.max(0, (now - fromKey(addDays(last.d, 1))) / DAY_MS);
  const kwhNow = Math.max(0, last.kwh + boughtAfter - (avg ? avg.kwh * elapsedDays : 0));
  const daysLeft = avg && avg.kwh > 0 ? kwhNow / avg.kwh : null;
  return {
    last, kwhNow, avg, daysLeft,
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
    const since = addDays(todayKey(), -60);
    const recent = c.readings.filter((r) => r.d >= since).map((r) => r.kwh);
    const ref = Math.max(est.kwhNow, ...recent, 1);
    $('est-bar').style.width = Math.min(100, (est.kwhNow / ref) * 100) + '%';

    if (est.daysLeft === null) {
      $('est-sub').textContent = 'Catat lagi besok untuk mulai menghitung pemakaian.';
    } else {
      const d = est.daysLeft;
      const txt = d < 1 ? 'Habis kurang dari 1 hari lagi' : `Habis ± ${Math.floor(d)} hari lagi`;
      $('est-sub').textContent = `${txt} · ${fmtDate(est.emptyAt)}`;
      const level = alertLevel(est);
      if (level) {
        banner.hidden = false;
        banner.classList.toggle('urgent', level === 'urgent');
        $('banner-text').textContent = level === 'urgent'
          ? `🔴 Token hampir habis: diperkirakan habis ${d < 1 ? 'hari ini' : 'dalam ' + Math.floor(d) + ' hari'}. Segera isi token.`
          : `🟡 Token mulai menipis: diperkirakan habis dalam ${Math.floor(d)} hari. Siap-siap beli token.`;
      }
    }
    $('last-reading').textContent = `Catatan terakhir: sisa ${fmtKwh(est.last.kwh, 2)} kWh · ${fmtKey(est.last.d)}`;
  }

  // Ringkasan
  const avg = est ? est.avg : null;
  $('s-avg').textContent = avg ? fmtKwh(avg.kwh) + ' kWh' : '–';
  $('s-avg-rp').textContent = avg ? fmtRp(avg.rp) : '';

  const today = todayKey();
  const monday = addDays(today, -((now.getDay() + 6) % 7)); // minggu mulai Senin
  const monthStart = today.slice(0, 8) + '01';
  const week = sumDaily(c.daily, monday, today);
  const month = sumDaily(c.daily, monthStart, today);
  $('s-week').textContent = week.days ? fmtKwh(week.kwh) + ' kWh' : '–';
  $('s-week-rp').textContent = week.days ? fmtRp(week.rp) : '';
  $('s-month').textContent = month.days ? fmtKwh(month.kwh) + ' kWh' : '–';
  $('s-month-rp').textContent = month.days ? fmtRp(month.rp) : '';

  renderChart(c);
}

// Grafik batang pemakaian per tanggal (SVG), berakhir di hari ini
function renderChart(c) {
  const box = $('chart');
  if (Object.keys(c.daily).length === 0) {
    box.innerHTML = '<div class="empty muted small">Grafik muncul setelah ada catatan meteran di 2 tanggal berbeda.</div>';
    $('chart-note').textContent = '';
    return;
  }
  const today = todayKey();
  const days = [];
  for (let i = chartRange - 1; i >= 0; i--) {
    const k = addDays(today, -i);
    days.push({ k, d: fromKey(k), v: c.daily[k] || null });
  }

  const W = 340, H = 170, top = 22, bottom = 22;
  const max = Math.max(1, ...days.map((x) => (x.v ? x.v.kwh : 0)));
  const slot = W / days.length;
  const bw = Math.max(4, slot * 0.62);
  const showValues = chartRange <= 7;
  const lastKey = Object.keys(c.daily).sort().pop();
  let hasSplit = false;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik pemakaian ${chartRange} hari">`;

  days.forEach((x, i) => {
    const cx = i * slot + slot / 2;
    if (x.v) {
      const h = Math.max(2, (x.v.kwh / max) * (H - top - bottom));
      const y = H - bottom - h;
      let fill = x.k === lastKey ? '#0F766E' : '#B7D3CC';
      if (x.v.split > 1) { fill = x.k === lastKey ? '#5FA59D' : '#D7E8E3'; hasSplit = true; }
      const extra = x.v.split > 1 ? ` (dibagi rata ${x.v.split} hari)` : '';
      svg += `<rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${h}" rx="${Math.min(6, bw / 2)}" fill="${fill}"><title>${fmtKey(x.k)}: ${fmtKwh(x.v.kwh)} kWh${extra}</title></rect>`;
      if (showValues) {
        svg += `<text x="${cx}" y="${y - 5}" text-anchor="middle" font-size="10" fill="#14302B" font-weight="600">${fmtKwh(x.v.kwh)}</text>`;
      }
    } else {
      svg += `<rect x="${cx - bw / 2}" y="${H - bottom - 2}" width="${bw}" height="2" fill="#D6DDD8"></rect>`;
    }
    const isLast = i === days.length - 1;
    const label = chartRange <= 7 ? HARI[x.d.getDay()] : (i % 5 === 4 || isLast ? String(x.d.getDate()) : '');
    if (label) {
      svg += `<text x="${cx}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#5B6B66">${label}</text>`;
    }
  });
  svg += '</svg>';
  box.innerHTML = svg;
  $('chart-note').textContent = 'Garis tipis = belum dicatat.' + (hasSplit ? ' Batang pucat = hasil bagi rata (ada tanggal terlewat).' : '');
}

/* ---------- 5. HALAMAN RIWAYAT (per tanggal) ---------- */

const ICON_METER = '<svg viewBox="0 0 24 24"><path d="M5 17a7 7 0 1 1 14 0"/><path d="M12 17l4-5"/></svg>';
const ICON_BUY = '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
const ICON_DEL = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
const ICON_EDIT = '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function renderHistory() {
  const c = compute();
  // Urutan tampil: tanggal terbaru di atas; dalam satu tanggal, beli token di bawah catatan meteran
  const all = [
    ...data.readings.map((r) => ({ ...r, type: 'reading' })),
    ...data.purchases.map((p) => ({ ...p, type: 'purchase' })),
  ].sort((a, b) => b.d.localeCompare(a.d) || (a.type === 'reading' ? -1 : 1));

  const list = $('history-list');
  if (all.length === 0) {
    list.innerHTML = '<div class="card muted small">Belum ada catatan.</div>';
    return;
  }

  let html = '', currentDay = '';
  for (const e of all) {
    if (e.d !== currentDay) {
      if (currentDay) html += '</div>';
      html += `<div class="day-group"><div class="day-title">${fmtKey(e.d)} ${e.d.slice(0, 4)}</div>`;
      currentDay = e.d;
    }
    let title, sub = '', icon, cls = '', extra = '';
    if (e.type === 'reading') {
      icon = ICON_METER;
      title = `Sisa ${fmtKwh(e.kwh, 2)} kWh`;
      const u = c.usageByReading[e.id];
      if (!u) {
        sub = 'Catatan pertama (titik awal perhitungan)';
      } else if (u.gap === 1) {
        sub = `Terpakai ${fmtKwh(u.usage, 2)} kWh · ${fmtRp(u.rp)}`;
      } else {
        sub = `Terpakai ${fmtKwh(u.usage, 2)} kWh · ${fmtRp(u.rp)} untuk ${u.gap} hari`;
        extra += `<div class="item-split">Dibagi rata: ${fmtKwh(u.usage / u.gap, 2)} kWh/hari sejak ${fmtKeyShort(addDays(e.d, 1 - u.gap))}</div>`;
      }
      if (c.suspicious.has(e.id)) extra += '<div class="item-warn">Sisa naik padahal tidak ada catatan beli token. Lupa catat beli token?</div>';
    } else {
      icon = ICON_BUY; cls = 'buy';
      title = `Beli token +${fmtKwh(e.kwh, 1)} kWh`;
      sub = `${e.nominal ? "Token " + fmtRp(e.nominal) + " · " : ""}bayar ${fmtRp(e.rp)} · ${fmtRp(e.rp / e.kwh)}/kWh`;
    }
    if (data.sync && e.by) sub += ` · ${escapeHtml(e.by)}`;
    if (e.note) extra += `<div class="item-note">${escapeHtml(e.note)}</div>`;
    html += `<div class="item">
      <div class="item-icon ${cls}">${icon}</div>
      <div class="item-main"><div class="item-title">${title}</div><div class="item-sub">${sub}</div>${extra}</div>
      <div class="item-actions">
        <button type="button" class="item-del" aria-label="Edit catatan" data-edit="${e.type}:${e.id}">${ICON_EDIT}</button>
        <button type="button" class="item-del" aria-label="Hapus catatan" data-del="${e.type}:${e.id}">${ICON_DEL}</button>
      </div>
    </div>`;
  }
  html += '</div>';
  list.innerHTML = html;
}

$('history-list').addEventListener('click', (ev) => {
  const edit = ev.target.closest('[data-edit]');
  if (edit) {
    const [type, id] = edit.dataset.edit.split(':');
    if (type === 'reading') openReadingForm(data.readings.find((r) => r.id === id));
    else openPurchaseForm(data.purchases.find((p) => p.id === id));
    return;
  }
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

let editingReadingId = null;
let editingPurchaseId = null;

function openDialog(dlg) {
  dlg.querySelectorAll('.form-error').forEach((e) => (e.textContent = ''));
  dlg.showModal();
}
document.querySelectorAll('[data-close]').forEach((b) =>
  b.addEventListener('click', () => b.closest('dialog').close()));

const numInput = (n) => String(n).replace('.', ',');

function openReadingForm(existing) {
  $('form-reading').reset();
  editingReadingId = existing ? existing.id : null;
  $('r-title').textContent = existing ? 'Edit catatan meteran' : 'Catat meteran';
  $('r-kwh').value = existing ? numInput(existing.kwh) : '';
  $('r-date').value = existing ? existing.d : todayKey();
  $('r-date').max = todayKey();
  $('r-note').value = existing ? existing.note || '' : '';
  openDialog($('dlg-reading'));
  if (!existing) setTimeout(() => $('r-kwh').focus(), 50);
}
$('btn-reading').addEventListener('click', () => openReadingForm(null));

$('form-reading').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const kwh = parseDecimal($('r-kwh').value);
  const d = $('r-date').value;
  if (isNaN(kwh)) { $('r-error').textContent = 'Isi sisa kWh dengan angka, misalnya 152,40'; return; }
  if (!d) { $('r-error').textContent = 'Tanggal belum diisi.'; return; }
  if (d > todayKey()) { $('r-error').textContent = 'Tanggal tidak boleh di masa depan.'; return; }

  // Satu tanggal hanya boleh punya satu catatan meteran
  const same = data.readings.find((r) => r.d === d && r.id !== editingReadingId);
  if (same && !confirm(`Sudah ada catatan untuk ${fmtKey(d)} (sisa ${fmtKwh(same.kwh, 2)} kWh).\n\nGanti dengan angka baru?`)) return;

  // Cek salah input: sisa naik padahal tidak ada catatan beli token
  const before = data.readings.filter((r) => r.d < d && r.id !== editingReadingId).sort(byDate).pop();
  if (before) {
    const bought = data.purchases.filter((p) => p.d > before.d && p.d <= d).reduce((s, p) => s + p.kwh, 0);
    if (kwh > before.kwh + bought + 0.05) {
      const ok = confirm(
        `Sisa kWh naik dari ${fmtKwh(before.kwh, 2)} (${fmtKey(before.d)}) menjadi ${fmtKwh(kwh, 2)}, ` +
        'padahal belum ada catatan beli token.\n\n' +
        'Tekan "Batal" untuk memeriksa angka atau mencatat beli token dulu.\n' +
        'Tekan "OK" untuk tetap menyimpan.');
      if (!ok) return;
    } else {
      // Cek angka janggal: pemakaian per hari lebih dari 2× rata-rata 7 hari terakhir
      const avg = averagePerDay(compute());
      const perDay = (before.kwh + bought - kwh) / daysBetween(before.d, d);
      if (avg && avg.kwh > 0 && perDay > 2 * avg.kwh && perDay - avg.kwh > 3) {
        const ok = confirm(
          `Pemakaian ${fmtKwh(perDay)} kWh/hari, jauh di atas rata-rata (${fmtKwh(avg.kwh)} kWh/hari).\n\n` +
          'Cek lagi angka meteran dan catatan beli token (dobel? token belum dimasukkan ke meteran?).\n\n' +
          'Tekan "Batal" untuk memeriksa, "OK" untuk tetap menyimpan.');
        if (!ok) return;
      }
    }
  }

  data.readings = data.readings.filter((r) => r.id !== editingReadingId && r.d !== d);
  data.readings.push({ id: editingReadingId || newId(), d, kwh, note: $('r-note').value.trim(), at: new Date().toISOString() });
  saveData();
  $('dlg-reading').close();
  renderAll();
  toast(editingReadingId ? 'Catatan diperbarui ✓' : 'Catatan meteran tersimpan ✓');
  maybeAskReport(d);
});

function openPurchaseForm(existing) {
  $('form-purchase').reset();
  editingPurchaseId = existing ? existing.id : null;
  $('p-title').textContent = existing ? 'Edit beli token' : 'Beli token';
  $('p-nominal').value = existing && existing.nominal ? existing.nominal.toLocaleString('id-ID') : '';
  $('p-rp').value = existing ? existing.rp.toLocaleString('id-ID') : '';
  $('p-kwh').value = existing ? numInput(existing.kwh) : '';
  $('p-date').value = existing ? existing.d : todayKey();
  $('p-date').max = todayKey();
  $('p-note').value = existing ? existing.note || '' : '';
  $('p-hint').textContent = '';
  markChips();
  updatePurchaseHint();
  openDialog($('dlg-purchase'));
}

// Hitung kWh dari nominal token: nominal ÷ (1 + pajak) ÷ tarif
// Contoh R2/3500 VA: 500.000 ÷ 1,05 ÷ 1.699,53 = 280,2 kWh (sama dengan struk)
function kwhFromNominal(nominal) {
  const s = data.settings;
  return Math.round((nominal / (1 + s.taxPct / 100) / s.tariff) * 10) / 10;
}

function markChips() {
  const n = parseRupiah($('p-nominal').value);
  document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', Number(c.dataset.nominal) === n));
}

function onNominalChange() {
  markChips();
  const n = parseRupiah($('p-nominal').value);
  if (n > 0) {
    $('p-kwh').value = numInput(kwhFromNominal(n));
    $('p-kwh-hint').textContent = `Dihitung otomatis: ${fmtKwh(kwhFromNominal(n))} kWh. Kalau struk mencantumkan JML KWH, boleh diganti.`;
  }
  updatePurchaseHint();
}

document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
  $('p-nominal').value = Number(c.dataset.nominal).toLocaleString('id-ID');
  onNominalChange();
  if (!$('p-rp').value) $('p-rp').focus();
}));
$('p-nominal').addEventListener('input', onNominalChange);
$('btn-purchase').addEventListener('click', () => openPurchaseForm(null));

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
  const d = $('p-date').value;
  const nominal = parseRupiah($('p-nominal').value);
  if (!(rp > 0)) { $('p-error').textContent = 'Isi total bayar, misalnya 201650'; return; }
  if (!(kwh > 0)) { $('p-error').textContent = 'Pilih nominal token, atau isi kWh dari struk (misalnya 112,1)'; return; }
  if (!d) { $('p-error').textContent = 'Tanggal belum diisi.'; return; }
  if (d > todayKey()) { $('p-error').textContent = 'Tanggal tidak boleh di masa depan.'; return; }

  const wasEditing = !!editingPurchaseId;
  const purchase = { id: editingPurchaseId || newId(), d, nominal: nominal > 0 ? nominal : null, rp, kwh, note: $('p-note').value.trim(), at: new Date().toISOString() };
  data.purchases = data.purchases.filter((p) => p.id !== editingPurchaseId);
  data.purchases.push(purchase);
  saveData();
  $('dlg-purchase').close();
  renderAll();
  if (wasEditing) toast('Pembelian diperbarui ✓');
  else if (isAyah()) toast('Token tersimpan ✓ Jangan lupa catat sisa meteran setelah token dimasukkan.');
  else askToSend('Token tersimpan ✓', 'Jangan lupa catat sisa meteran setelah token dimasukkan.\n\nKabari Ayah bahwa token sudah diisi?', () => buildBoughtMessage(purchase));
});

/* ---------- 7. LAPORAN & PERINGATAN KE AYAH (lewat WhatsApp / menu Bagikan) ---------- */

const roundRp = (n) => '± ' + fmtRp(Math.round(n / 1000) * 1000);
const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const monthName = (k) => `${NAMA_BULAN[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;
const monthEnd = (k) => { const d = fromKey(k.slice(0, 8) + '01'); d.setMonth(d.getMonth() + 1); d.setDate(0); return dayKey(d); };
const fmtNominal = (n) => (n >= 1000000 ? `${n / 1000000} jt` : `${n / 1000} rb`);
const habisText = (est) => (est.daysLeft < 1 ? 'hari ini' : `± ${Math.floor(est.daysLeft)} hari lagi`);

// Tingkat peringatan: 'urgent' (merah), 'low' (kuning) atau null
function alertLevel(est) {
  if (!est || est.daysLeft === null) return null;
  if (est.daysLeft <= data.settings.urgentDays) return 'urgent';
  if (est.daysLeft <= data.settings.lowDays) return 'low';
  return null;
}

// Harga per kWh saat ini (dari pembelian token terakhir) untuk "setara Rp"
const priceNow = (c) => priceAt(todayKey(), c.purchases);

// Ringkasan satu bulan: kWh, Rp, tanggal data terakhir, pembelian token
function monthSummary(c, anyDayInMonth) {
  const from = anyDayInMonth.slice(0, 8) + '01', to = monthEnd(anyDayInMonth);
  const sum = sumDaily(c.daily, from, to);
  const keys = Object.keys(c.daily).filter((k) => k >= from && k <= to).sort();
  const buys = c.purchases.filter((p) => p.d >= from && p.d <= to);
  return { from, to, sum, lastKey: keys[keys.length - 1] || null, buys, buyRp: buys.reduce((s, p) => s + p.rp, 0) };
}

function monthLines(m, title) {
  const out = [title];
  out.push(m.sum.days ? `Terpakai: ${fmtKwh(m.sum.kwh)} kWh (${roundRp(m.sum.rp)})` : 'Terpakai: belum ada data');
  out.push(m.buys.length ? `Isi token: ${m.buys.length}x, total ${fmtRp(m.buyRp)}` : 'Isi token: belum ada');
  return out;
}

// Blok peringatan token (dipakai di pesan peringatan dan di laporan)
function warningLines(c, est) {
  const level = alertLevel(est);
  const out = [level === 'urgent' ? '🔴 *Token listrik hampir habis, segera isi*' : '🟡 *Token listrik mulai menipis*'];
  out.push(`Sisa ± ${fmtKwh(est.kwhNow)} kWh (${roundRp(est.kwhNow * priceNow(c))})`);
  out.push(`Perkiraan habis: ${habisText(est)} (${fmtDate(est.emptyAt)})`);
  if (est.avg && est.avg.kwh > 0) {
    out.push('', 'Pilihan beli token (*):');
    for (const n of [100000, 200000, 500000]) {
      const k = kwhFromNominal(n);
      out.push(`• ${fmtNominal(n)} ≈ ${fmtKwh(k, 0)} kWh → cukup ± ${Math.floor(k / est.avg.kwh)} hari`);
    }
    out.push(`(*) dihitung dari rata-rata pemakaian 7 hari terakhir: ${fmtKwh(est.avg.kwh)} kWh/hari`);
  }
  return out;
}

const lastRecordedLine = (est) => `Data terakhir dicatat: ${fmtKey(est.last.d)}`;

// Laporan: sisa token hari ini, bulan berjalan, rata-rata 7 hari
function buildReport() {
  const c = compute();
  const est = estimate(c);
  if (!est) return null;
  const today = todayKey();
  const lines = ['⚡ *Laporan Listrik Rumah*', `${fmtDate(new Date())} ${today.slice(0, 4)}`, ''];

  if (alertLevel(est)) {
    lines.push(...warningLines(c, est));
  } else {
    lines.push(`🔋 *Sisa token: ± ${fmtKwh(est.kwhNow)} kWh* (setara ${roundRp(est.kwhNow * priceNow(c))})`);
    if (est.daysLeft !== null) lines.push(`Perkiraan habis: ${habisText(est)} (${fmtDate(est.emptyAt)})`);
  }

  // Tanggal 1–3: tampilkan juga penutupan bulan lalu secara lengkap
  if (Number(today.slice(8, 10)) <= 3) {
    const prev = monthSummary(c, addDays(today.slice(0, 8) + '01', -1));
    if (prev.sum.days || prev.buys.length) lines.push('', ...monthLines(prev, `🗓️ *${monthName(prev.from)} (lengkap)*`));
  }

  const m = monthSummary(c, today);
  lines.push('', ...monthLines(m, `📅 *${monthName(m.from)}*` + (m.lastKey ? ` (s/d ${fmtKeyShort(m.lastKey).replace(/^\w+ /, '')})` : '')));
  if (m.sum.days && est.avg && m.lastKey && m.lastKey < m.to) {
    const rest = daysBetween(m.lastKey, m.to);
    lines.push(`Perkiraan sebulan penuh: ${roundRp(m.sum.rp + est.avg.rp * rest)}`);
  }
  if (m.sum.days && Object.keys(c.daily).some((k) => k >= m.from && k <= m.to && c.daily[k].split > 1)) {
    lines.push('_Ada hari yang tidak dicatat, angkanya dibagi rata._');
  }

  if (est.avg) {
    lines.push('', '📊 *Rata-rata 7 hari terakhir*', `${fmtKwh(est.avg.kwh)} kWh/hari (${roundRp(est.avg.rp)}/hari)`);
  }
  lines.push('', lastRecordedLine(est));
  return lines.join('\n');
}

function buildWarning() {
  const c = compute();
  const est = estimate(c);
  if (!est || est.daysLeft === null) return null;
  return [...warningLines(c, est), '', lastRecordedLine(est)].join('\n');
}

// Kabar setelah isi token
function buildBoughtMessage(p) {
  const c = compute();
  const est = estimate(c);
  const lines = ['✅ *Token listrik sudah diisi*'];
  lines.push(`+${fmtKwh(p.kwh)} kWh (${p.nominal ? 'token ' + fmtNominal(p.nominal) + ', ' : ''}bayar ${fmtRp(p.rp)})`);
  if (est) {
    let s = `Sisa sekarang ± ${fmtKwh(est.kwhNow)} kWh`;
    if (est.daysLeft !== null) s += `, cukup ${habisText(est)} (s/d ${fmtDate(est.emptyAt)})`;
    lines.push(s);
  }
  return lines.join('\n');
}

// Buka menu Bagikan iPhone (pilih WhatsApp → Ayah). Kalau tidak tersedia, buka WhatsApp langsung.
async function shareText(text) {
  if (!text) { toast('Belum ada data untuk dilaporkan'); return; }
  if (navigator.share) {
    try { await navigator.share({ text }); } catch (e) { /* dibatalkan: tidak apa-apa */ }
  } else {
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
  }
}

// Lembar ajakan: dipakai untuk laporan rutin dan kabar "token sudah diisi"
let askMessage = null;
function askToSend(title, text, buildFn) {
  $('ask-title').textContent = title;
  $('ask-text').textContent = text;
  askMessage = buildFn;
  setTimeout(() => $('dlg-ask').showModal(), 400);
}

$('btn-share').addEventListener('click', () => shareText(buildReport()));
$('banner-btn').addEventListener('click', () => shareText(buildWarning()));
$('btn-ask-send').addEventListener('click', () => {
  $('dlg-ask').close();
  if (askMessage) shareText(askMessage());
});

// Setelah mencatat hari Minggu atau hari terakhir bulan: tawarkan kirim laporan (sekali per tanggal).
// Juga berlaku kalau catatannya baru diisi lewat tengah malam (keesokan harinya).
const isAyah = () => /ayah|bapak|papa/i.test(syncName());

function maybeAskReport(d) {
  if (isAyah()) return;
  if (d < addDays(todayKey(), -1) || data.settings.lastPrompt === d) return;
  const endOfMonth = d === monthEnd(d);
  const sunday = fromKey(d).getDay() === 0;
  if (!endOfMonth && !sunday) return;
  data.settings.lastPrompt = d;
  saveData();
  if (endOfMonth) askToSend(`${monthName(d)} selesai 🎉`, 'Kirim laporan penutup bulan ke Ayah?', buildReport);
  else askToSend('Sudah hari Minggu 📅', 'Kirim laporan rutin ke Ayah?', buildReport);
}

/* ---------- 8. SINKRON KELUARGA (lewat Google Sheet + Apps Script) ---------- */
// Setiap catatan punya "upd" (waktu terakhir diubah) dan "by" (siapa yang mencatat).
// Catatan yang dihapus disimpan sebagai "nisan" (data.tombs) supaya hapusnya ikut ke HP lain.
// Aturan gabung: untuk id yang sama, yang paling baru diubah yang menang.

function syncName() { return (data.sync && data.sync.name) || ''; }

function recordToRow(r, jenis) {
  const row = { id: r.id, jenis, tanggal: r.d, catatan: r.note || '', oleh: r.by || '', diubah: r.upd || 0, dihapus: '' };
  if (jenis === 'meteran') row.sisa_kwh = r.kwh;
  else { row.rp_bayar = r.rp; row.kwh_beli = r.kwh; row.nominal_token = r.nominal || ''; }
  return row;
}

function buildRows() {
  return [
    ...data.readings.map((r) => recordToRow(r, 'meteran')),
    ...data.purchases.map((p) => recordToRow(p, 'beli_token')),
    ...Object.entries(data.tombs).map(([id, upd]) => ({ id, diubah: upd, dihapus: 'ya' })),
  ];
}

function rowToRecord(row) {
  const base = { id: row.id, d: row.tanggal, note: row.catatan || '', by: row.oleh || '', upd: Number(row.diubah) || 0, at: '' };
  if (row.jenis === 'meteran') return ['reading', { ...base, kwh: Number(row.sisa_kwh) }];
  if (row.jenis === 'beli_token') return ['purchase', { ...base, rp: Number(row.rp_bayar), kwh: Number(row.kwh_beli), nominal: Number(row.nominal_token) || null }];
  return [null, null];
}

// Gabungkan isi Google Sheet dengan isi HP ini
function mergeRows(rows) {
  const localUpd = {};
  for (const r of [...data.readings, ...data.purchases]) localUpd[r.id] = r.upd || 0;
  for (const [id, t] of Object.entries(data.tombs)) localUpd[id] = Math.max(localUpd[id] || 0, t);

  for (const row of rows) {
    const upd = Number(row.diubah) || 0;
    if (!row.id || (localUpd[row.id] !== undefined && upd <= localUpd[row.id])) continue;
    data.readings = data.readings.filter((r) => r.id !== row.id);
    data.purchases = data.purchases.filter((p) => p.id !== row.id);
    if (row.dihapus === 'ya') { data.tombs[row.id] = upd; continue; }
    const [type, rec] = rowToRecord(row);
    if (!type || !/^\d{4}-\d{2}-\d{2}$/.test(rec.d) || isNaN(rec.kwh)) continue;
    delete data.tombs[row.id];
    (type === 'reading' ? data.readings : data.purchases).push(rec);
  }

  // Satu tanggal hanya boleh punya satu catatan meteran: yang paling baru diubah yang dipakai
  let fixed = false;
  const byDate = {};
  for (const r of data.readings) {
    const cur = byDate[r.d];
    if (!cur || (r.upd || 0) > (cur.upd || 0)) byDate[r.d] = r;
  }
  const keep = new Set(Object.values(byDate).map((r) => r.id));
  for (const r of data.readings) if (!keep.has(r.id)) { data.tombs[r.id] = Date.now(); fixed = true; }
  data.readings = data.readings.filter((r) => keep.has(r.id));
  knownIds = currentIds();
  return fixed;
}

let syncing = false, syncAgain = false, syncTimer = null;

function scheduleSync(delay = 800) {
  if (!data.sync) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncNow, delay);
}

async function syncNow() {
  if (!data.sync) return;
  if (syncing) { syncAgain = true; return; }
  syncing = true;
  renderSyncStatus('Menyinkronkan…');
  try {
    const res = await fetch(data.sync.url, {
      method: 'POST',
      body: JSON.stringify({ kunci: data.sync.key, nama: syncName(), rows: buildRows() }),
    });
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || 'Gagal sinkron');
    const again = mergeRows(j.rows || []);
    data.sync.last = Date.now();
    data.sync.error = '';
    saveData({ fromSync: true });
    renderAll();
    if (again) scheduleSync(300);
  } catch (e) {
    data.sync.error = navigator.onLine === false ? 'Sedang offline, nanti dikirim otomatis' : 'Gagal sinkron: ' + e.message;
    saveData({ fromSync: true });
    renderSyncStatus();
  } finally {
    syncing = false;
    if (syncAgain) { syncAgain = false; scheduleSync(300); }
  }
}

function renderSyncStatus(busy) {
  const on = !!data.sync;
  $('sync-off').hidden = on;
  $('sync-on').hidden = !on;
  let txt = '';
  if (on) {
    if (busy) txt = '🔄 ' + busy;
    else if (data.sync.error) txt = '⚠️ ' + data.sync.error;
    else if (data.sync.last) txt = '✅ Tersinkron ' + fmtDate(new Date(data.sync.last)) + ', ' + fmtTime(new Date(data.sync.last));
    else txt = '🔄 Belum pernah sinkron';
    $('sync-name').textContent = data.sync.name;
  }
  $('sync-status').textContent = txt;
  $('home-sync').hidden = !on;
  $('home-sync').textContent = on ? txt.replace('Tersinkron', 'Tersinkron dengan keluarga ·') : '';
}

// Kode sambung: "KWHRUMAH-" + base64 dari {u: link Apps Script, k: kunci}
function parseJoinCode(text) {
  const m = (text || '').match(/KWHRUMAH-([A-Za-z0-9_\-+/=]+)/);
  if (!m) return null;
  try {
    let b = m[1].replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
    while (b.length % 4) b += '=';
    const o = JSON.parse(atob(b));
    return o.u && o.k ? { url: o.u, key: o.k } : null;
  } catch (e) { return null; }
}

function makeJoinCode() {
  return 'KWHRUMAH-' + btoa(JSON.stringify({ u: data.sync.url, k: data.sync.key })).replace(/\+/g, '-').replace(/\//g, '_');
}

$('btn-sync-connect').addEventListener('click', async () => {
  const name = $('sync-name-input').value.trim();
  const code = parseJoinCode($('sync-code').value);
  $('sync-error').textContent = '';
  if (!name) { $('sync-error').textContent = 'Isi nama kamu dulu, misalnya "Ayah".'; return; }
  if (!code) { $('sync-error').textContent = 'Kode sambung tidak dikenali. Kode diawali KWHRUMAH-'; return; }
  const n = data.readings.length + data.purchases.length;
  if (n && !confirm(`Ada ${n} catatan di HP ini. Catatan ini akan digabung dengan data keluarga dan terlihat di semua HP.\n\nLanjutkan?`)) return;
  data.sync = { url: code.url, key: code.key, name, last: 0, error: '' };
  for (const r of [...data.readings, ...data.purchases]) if (!r.by) r.by = name;
  saveData();
  $('sync-code').value = '';
  renderSyncStatus();
  await syncNow();
  if (data.sync && data.sync.last) toast('Tersambung dengan keluarga ✓');
});

$('btn-sync-now').addEventListener('click', () => syncNow());

$('btn-sync-share').addEventListener('click', () => shareText(
  'Kode sambung aplikasi kWh Rumah (khusus keluarga, jangan disebar):\n\n' + makeJoinCode() +
  '\n\nCara pakai:\n1. Buka ' + location.href.split('#')[0] + ' di Safari\n2. Bagikan → Tambah ke Layar Utama, lalu buka dari ikon kWh Rumah\n' +
  '3. Pengaturan → Sinkron keluarga → isi nama, tempel kode ini → Sambungkan'));

$('btn-sync-off').addEventListener('click', () => {
  if (!confirm('Putuskan sinkron di HP ini? Data tetap ada di HP ini dan di Google Sheet, tapi tidak diperbarui lagi.')) return;
  data.sync = null;
  saveData();
  renderAll();
  toast('Sinkron diputus');
});

window.addEventListener('online', () => scheduleSync(300));

/* ---------- 9. PENGATURAN, BACKUP & PULIHKAN ---------- */

function renderSettings() {
  $('set-price').value = Math.round(data.settings.pricePerKwh).toLocaleString('id-ID');
  $('set-lowdays').value = data.settings.lowDays;
  $('set-urgentdays').value = data.settings.urgentDays;
  $('set-tariff').value = data.settings.tariff.toLocaleString('id-ID', { maximumFractionDigits: 2 });
  $('set-tax').value = String(data.settings.taxPct).replace('.', ',');
  $('app-version').textContent = 'versi ' + APP_VERSION;
}

$('btn-save-settings').addEventListener('click', () => {
  const price = parseRupiah($('set-price').value);
  const low = parseInt($('set-lowdays').value, 10);
  const urgent = parseInt($('set-urgentdays').value, 10);
  const tariff = parseIdNumber($('set-tariff').value);
  const tax = parseDecimal($('set-tax').value);
  if (!(price > 0) || !(low >= 0) || !(urgent >= 0) || urgent > low || !(tariff > 0) || !(tax >= 0)) { toast('Periksa lagi isian pengaturan'); return; }
  data.settings.pricePerKwh = price;
  data.settings.lowDays = low;
  data.settings.urgentDays = urgent;
  data.settings.tariff = tariff;
  data.settings.taxPct = tax;
  saveData();
  renderAll();
  toast('Pengaturan tersimpan ✓');
});

// CSV memakai titik koma (;) dan koma desimal supaya langsung rapi di Excel berbahasa Indonesia
const numCsv = (n) => (n === '' || n === undefined || n === null) ? '' : String(n).replace('.', ',');
const csvCell = (s) => /[";\n]/.test(String(s)) ? '"' + String(s).replace(/"/g, '""') + '"' : String(s);

function download(filename, text) {
  const blob = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

$('btn-export').addEventListener('click', () => {
  const rows = [['id', 'jenis', 'tanggal', 'sisa_kwh', 'rp_bayar', 'kwh_beli', 'catatan', 'nominal_token']];
  const all = [
    ...data.readings.map((r) => [r.id, 'meteran', r.d, numCsv(r.kwh), '', '', r.note || '', '']),
    ...data.purchases.map((p) => [p.id, 'beli_token', p.d, '', p.rp, numCsv(p.kwh), p.note || '', p.nominal || '']),
  ].sort((a, b) => a[2].localeCompare(b[2]));
  const text = 'sep=;\n' + rows.concat(all).map((r) => r.map(csvCell).join(';')).join('\n');
  download(`kwh-rumah-backup-${todayKey()}.csv`, text);
  toast('Backup diunduh. Simpan di app Files / iCloud Drive.');
});

$('btn-export-daily').addEventListener('click', () => {
  const c = compute();
  const keys = Object.keys(c.daily).sort();
  if (keys.length === 0) { toast('Belum ada data pemakaian'); return; }
  const rows = [['tanggal', 'hari', 'pemakaian_kwh', 'biaya_rp', 'keterangan']];
  for (const k of keys) {
    const v = c.daily[k];
    rows.push([k, HARI_PANJANG[fromKey(k).getDay()], numCsv(v.kwh.toFixed(2)), Math.round(v.rp), v.split > 1 ? `dibagi rata ${v.split} hari` : '']);
  }
  download(`kwh-rumah-harian-${todayKey()}.csv`, 'sep=;\n' + rows.map((r) => r.join(';')).join('\n'));
});

// Pembaca CSV sederhana (mendukung tanda kutip)
function parseCsv(text) {
  text = text.replace(/^\ufeff/, '');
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
    // Backup versi baru punya kolom "tanggal"; backup versi 1.0 punya kolom "waktu" (tanggal + jam)
    const dateCol = col('tanggal') >= 0 ? col('tanggal') : col('waktu');
    if (col('jenis') < 0 || dateCol < 0) throw new Error('Format file tidak dikenal');
    const readingsByDate = {}, purchases = [];
    for (const r of rows) {
      const d = (r[dateCol] || '').trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      const id = r[col('id')] || newId();
      const note = r[col('catatan')] || '';
      if (r[col('jenis')] === 'meteran') {
        const kwh = parseDecimal(r[col('sisa_kwh')]);
        if (!isNaN(kwh)) readingsByDate[d] = { id, d, kwh, note, at: '' };
      } else if (r[col('jenis')] === 'beli_token') {
        const rp = parseRupiah(r[col('rp_bayar')]), kwh = parseDecimal(r[col('kwh_beli')]);
        const nominal = col('nominal_token') >= 0 ? parseRupiah(r[col('nominal_token')] || '') : NaN;
        if (rp > 0 && kwh > 0) purchases.push({ id, d, nominal: nominal > 0 ? nominal : null, rp, kwh, note, at: '' });
      }
    }
    const readings = Object.values(readingsByDate);
    if (!confirm(`File berisi ${readings.length} catatan meteran dan ${purchases.length} pembelian token.\n\nGanti SEMUA data di HP ini dengan isi file?` + (data.sync ? '\n\nKarena sinkron aktif, data keluarga juga ikut diganti.' : ''))) return;
    data.readings = readings;
    data.purchases = purchases;
    saveData();
    renderAll();
    toast('Data berhasil dipulihkan ✓');
  } catch (e) {
    alert('Gagal membaca file: ' + e.message);
  }
});

$('btn-reset').addEventListener('click', () => {
  if (!confirm('Hapus SEMUA catatan? Sebaiknya unduh backup dulu.' + (data.sync ? '\n\nKarena sinkron aktif, catatan di HP keluarga juga ikut terhapus.' : ''))) return;
  if (!confirm('Yakin? Data yang dihapus tidak bisa dikembalikan.')) return;
  data.readings = [];
  data.purchases = [];
  saveData();
  renderAll();
  toast('Semua data dihapus');
});

/* ---------- 10. NAVIGASI & LAIN-LAIN ---------- */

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
  renderSyncStatus();
}

renderAll();
scheduleSync(100);
// Saat aplikasi dibuka lagi dari latar belakang: perbarui perkiraan & ambil data keluarga terbaru
document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderHome(); scheduleSync(100); } });

// Service worker: supaya aplikasi bisa dibuka walau sedang offline
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
