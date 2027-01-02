const CACHE = "bird-bug-hunt-v8";
const ASSETS = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./js/main.js",
  "./js/game.js",
  "./js/bugs.js",
  "./js/hit.js",
  "./js/audio.js",
  "./js/presets.js",
  "./js/storage.js",
  "./js/backgrounds.js",
  "./js/scoreboard.js",
  "./js/update.js",
  "./js/intro.js",
  "./manifest.webmanifest",
  "./assets/intro/intro-landscape.mp4",
  "./assets/intro/intro-portrait.mp4",
  "./assets/intro/poster-landscape.jpg",
  "./assets/intro/poster-portrait.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

function isIntroAsset(request) {
  return /\/assets\/intro\//.test(new URL(request.url).pathname);
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (isIntroAsset(event.request)) {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return res;
      })),
    );
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return res;
      })
      .catch(() => caches.match(event.request)),
  );
});
