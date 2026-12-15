// Service Worker - Rumah Qur'an Jayakarta Ramadhan 1448 H
// Fungsi: Biar landing page bisa dibuka OFFLINE + ngebut (cache) + bisa di-install

const CACHE_NAME = 'rqj-ramadhan-1448-v1';
const URLS_TO_CACHE = [
  './',
  './index.html',
  './data.json',
  './manifest.json',
  './logo-ramadhan.png',
  './logo-rqj.png',
  './hero-ramadhan.jpg',
  './qris-rqj.png',
  './ttd-suhardi.png',
  './icon-192.png',
  './icon-512.png',
  // Tambahin foto program kalau ada:
  './program-buka.jpg',
  './program-bingkisan.jpg',
  './program-guru.jpg',
  './program-pesantren.jpg',
  './foto-santri-1.jpg',
  './foto-santri-2.jpg'
];

// 1. INSTALL - Simpan semua file ke cache HP
self.addEventListener('install', (event) => {
  console.log('[SW] Install - RQJ Ramadhan 1448 H');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching files...');
        // Pakai addAll tapi kalau ada 1 file gagal, jangan gagal semua
        return Promise.allSettled(
          URLS_TO_CACHE.map((url) =>
            cache.add(url).catch((err) => console.log('[SW] Gagal cache:', url))
          )
        );
      })
      .then(() => self.skipWaiting())
  );
});

// 2. ACTIVATE - Hapus cache lama kalau ada versi baru
self.addEventListener('activate', (event) => {
  console.log('[SW] Activate - Hapus cache lama');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Hapus cache lama:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// 3. FETCH - Atur cara ambil data
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Jangan cache WA / Google / API eksternal
  if (url.hostname.includes('wa.me') || url.hostname.includes('api.qrserver.com') || url.hostname.includes('google')) {
    return;
  }

  // STRATEGI 1: Untuk data.json - Network First (selalu ambil data terbaru, kalau offline pakai cache)
  if (url.pathname.endsWith('data.json')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // STRATEGI 2: Untuk HTML / Gambar / Lainnya - Cache First (ngebut, offline bisa)
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        // Update cache di belakang layar biar next visit dapat versi baru
        fetch(event.request).then((response) => {
          if (response && response.status === 200) {
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, response));
          }
        }).catch(() => {});
        return cached;
      }
      // Kalau belum ada di cache, ambil dari internet
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && event.request.method === 'GET') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => {
          // Kalau offline & belum pernah dibuka, tampilkan index.html
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
    })
  );
});

// 4. SYNC KWITANSI - Kalau donatur offline, kwitansi tetap kesimpen, nanti terkirim pas online
self.addEventListener('sync', (event) => {
  if (event.tag === 'kirim-kwitansi') {
    console.log('[SW] Sync kwitansi tertunda...');
    // Di sini bisa sambung ke Google Sheet / API kalau sudah ada
  }
});

// 5. PUSH - Kalau nanti mau kirim notif "Pengingat Sahur / Update Donasi"
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.text() : 'Ada update baru dari Rumah Qur\'an Jayakarta';
  event.waitUntil(
    self.registration.showNotification('Ramadhan Berarti Berbagi - RQJ', {
      body: data,
      icon: './icon-192.png',
      badge: './icon-192.png'
    })
  );
});
