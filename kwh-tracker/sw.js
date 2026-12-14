/* Service worker kWh Rumah: menyimpan file aplikasi di HP supaya bisa dibuka offline.
   PENTING: setiap kali aplikasi diubah, NAIKKAN nomor versi di bawah ini
   supaya HP mengunduh file yang baru. */
const CACHE_PREFIX = 'sistemrumah-kwh-';   // awalan unik: jangan sentuh cache aplikasi lain (bensin-tracker)
const CACHE_NAME = CACHE_PREFIX + 'v1';

const FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Hapus cache versi lama MILIK APLIKASI INI SAJA
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

// Coba ambil dari internet dulu (supaya selalu terbaru), kalau offline pakai simpanan
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        if (res.ok) caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
        return res;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
