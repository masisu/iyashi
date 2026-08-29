/* いやしの森 Service Worker — アプリシェルをキャッシュしてオフライン起動を可能にする */
const CACHE = "iyashi-v61";
const ASSETS = [
  "./",
  "./iyashi-no-mori.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      // "iyashi-songs"は生成済みの曲データ（アプリ側が世代管理している）なので消さない
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== "iyashi-songs").map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;

  /* HTML本体はネットワーク優先：更新が次回起動で必ず届く。オフライン時のみキャッシュ */
  if (e.request.mode === "navigate" || e.request.destination === "document") {
    e.respondWith(
      fetch(e.request).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      }).catch(() =>
        caches.match(e.request, { ignoreSearch: true })
          .then(r => r || caches.match("./iyashi-no-mori.html"))
      )
    );
    return;
  }

  /* その他の資材（アイコン等）はキャッシュ優先 */
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit =>
      hit ||
      fetch(e.request).then(res => {
        if (res.ok && new URL(e.request.url).origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match("./iyashi-no-mori.html"))
    )
  );
});
