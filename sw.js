importScripts("./cards.js?v=12");

const CORE_CACHE = "planechase-core-v12";
const CARDS_CACHE = "planechase-cards-v3";
const PRECACHE_CONCURRENCY = 4;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./style.css?v=12",
  "./app.js?v=12",
  "./cards.js?v=12",
  "./manifest.json?v=4",
  "./OPCA_Cards/card_back.png?v=11",
];

let precachePromise = null;

function getCardUrls() {
  return ALL_CARDS.map((card) => new URL(card.img, self.location.href).href);
}

async function broadcastProgress(cached, total, stopped = false) {
  const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const message = {
    type: "CACHE_PROGRESS",
    cached,
    total,
    done: cached >= total,
    stopped,
  };
  for (const client of clients) {
    client.postMessage(message);
  }
}

async function reportCacheStatus() {
  const cache = await caches.open(CARDS_CACHE);
  const urls = getCardUrls();
  const matches = await Promise.all(urls.map((url) => cache.match(url)));
  const cachedCount = matches.filter(Boolean).length;
  await broadcastProgress(cachedCount, urls.length, false);
}

async function cacheCoreAssets() {
  const cache = await caches.open(CORE_CACHE);
  await Promise.all(
    CORE_ASSETS.map(async (assetUrl) => {
      const response = await fetch(assetUrl, { cache: "reload" });
      if (!response.ok) {
        throw new Error(`Failed to cache core asset: ${assetUrl} (${response.status})`);
      }
      const blob = await response.clone().blob();
      if (blob.size === 0) {
        throw new Error(`Refusing to cache empty core asset: ${assetUrl}`);
      }
      await cache.put(assetUrl, response);
    })
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(cacheCoreAssets().then(() => self.skipWaiting()));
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
  } else if (event.data?.type === "CHECK_CACHE_STATUS") {
    event.waitUntil(reportCacheStatus());
  }
});

async function precacheAllCards() {
  if (precachePromise) {
    return precachePromise;
  }

  precachePromise = (async () => {
    const cache = await caches.open(CARDS_CACHE);
    const urls = getCardUrls();
    const matches = await Promise.all(urls.map((url) => cache.match(url)));

    const missing = [];
    let cachedCount = 0;
    urls.forEach((url, index) => {
      if (matches[index]) {
        cachedCount++;
      } else {
        missing.push(url);
      }
    });

    await broadcastProgress(cachedCount, urls.length, false);
    if (missing.length === 0) {
      return;
    }

    let nextIndex = 0;
    let stopEarly = false;

    async function worker() {
      while (!stopEarly && nextIndex < missing.length) {
        const url = missing[nextIndex++];
        try {
          const response = await fetch(url);
          if (response.ok) {
            await cache.put(url, response);
            cachedCount++;
            await broadcastProgress(cachedCount, urls.length, false);
          }
        } catch (err) {
          if (err?.name === "QuotaExceededError" || !self.navigator.onLine) {
            stopEarly = true;
          }
        }
      }
    }

    const workers = Array.from({ length: PRECACHE_CONCURRENCY }, worker);
    await Promise.all(workers);

    if (stopEarly || cachedCount < urls.length) {
      await broadcastProgress(cachedCount, urls.length, true);
    }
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
  const cached =
    (await caches.match(request)) ||
    (await caches.match(request, { ignoreSearch: true }));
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
