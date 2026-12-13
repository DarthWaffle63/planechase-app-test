importScripts("./cards.js?v=4");

const CORE_CACHE = "planechase-core-v5";
const CARDS_CACHE = "planechase-cards-v1";
const PRECACHE_CONCURRENCY = 2;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./style.css?v=5",
  "./app.js?v=5",
  "./cards.js?v=4",
  "./manifest.json?v=4",
  "./OPCA_Cards/card_back.png",
];

let precachePromise = null;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CORE_CACHE)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CORE_CACHE && key !== CARDS_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "PRECACHE_CARDS") {
    event.waitUntil(precacheAllCards());
  }
});

async function precacheAllCards() {
  if (precachePromise) {
    return precachePromise;
  }

  precachePromise = (async () => {
    const cache = await caches.open(CARDS_CACHE);
    const urls = ALL_CARDS.map((card) => new URL(card.img, self.location.href).href);
    let nextIndex = 0;
    let stopEarly = false;

    async function worker() {
      while (!stopEarly && nextIndex < urls.length) {
        const url = urls[nextIndex++];
        try {
          const cached = await cache.match(url);
          if (cached) {
            continue;
          }

          const response = await fetch(url);
          if (response.ok) {
            await cache.put(url, response);
          }
        } catch (err) {
          // Stop gracefully if offline or storage quota is exceeded
          if (err?.name === "QuotaExceededError" || !self.navigator.onLine) {
            stopEarly = true;
          }
        }
      }
    }

    const workers = Array.from({ length: PRECACHE_CONCURRENCY }, worker);
    await Promise.all(workers);
  })().finally(() => {
    precachePromise = null;
  });

  return precachePromise;
}

async function matchOrFetch(request, fallbackUrl = null, ignoreSearch = false) {
  const exact = await caches.match(request);
  if (exact) {
    return exact;
  }

  if (ignoreSearch) {
    const loose = await caches.match(request, { ignoreSearch: true });
    if (loose) {
      return loose;
    }
  }

  if (fallbackUrl) {
    const fallback = await caches.match(fallbackUrl);
    if (fallback) {
      return fallback;
    }
  }

  return fetch(request);
}

async function fetchCardImage(request) {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }

  const response = await fetch(request);
  if (response && response.ok) {
    const copy = response.clone();
    caches
      .open(CARDS_CACHE)
      .then((cache) => cache.put(request, copy))
      .catch(() => {});
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (event.request.mode === "navigate") {
    event.respondWith(matchOrFetch(event.request, "./index.html"));
    return;
  }

  if (url.pathname.includes("/OPCA_Cards/")) {
    event.respondWith(fetchCardImage(event.request));
    return;
  }

  event.respondWith(matchOrFetch(event.request, null, true));
});
