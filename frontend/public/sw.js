/*
 * Service worker Tripizi : application utilisable en réseau faible ou coupé (CDC 6).
 *
 *  Ressource                         Stratégie
 *  /_next/static, icônes, polices    cache d'abord (fichiers versionnés, immuables)
 *  pages (navigation)                réseau avec délai max, sinon copie en cache, sinon /hors-ligne
 *  catalogue API (hôtels, menus…)    copie en cache immédiate + mise à jour en arrière-plan
 *  données personnelles API          réseau avec délai max, sinon dernière copie (réservations, reçus…)
 *  reçus PDF (/documents/REC-…)      idem : le reçu se montre sans réseau s'il a été ouvert ou préchargé
 *  paiements, commandes (POST…)      jamais mis en cache
 *
 * Hors ligne dès la première visite : à l'installation, les pages clés ET leurs fichiers
 * JavaScript/CSS sont mis en cache ; la page envoie aussi la liste des fichiers qu'elle a
 * chargés avant que le service worker ne la contrôle (message « warm »).
 *
 * Quand une réponse vient du cache, la page est prévenue (message « cached ») pour
 * afficher la date des données.
 */
const VERSION = "tripizi-v5"; // logo officiel : mêmes noms de fichiers, donc les anciennes copies doivent être effacées
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;
const CATALOG = `${VERSION}-catalog`;
const PRIVATE = `${VERSION}-private`;

const PRECACHE = ["/", "/hors-ligne", "/reservations", "/recus", "/aide", "/autour", "/vodun-days", "/manifest.webmanifest", "/icons/tripizi.svg"];
const CATALOG_API = /\/api\/v1\/(cities|hotels|eateries|partners\/[^/?]+)(\?|$)/;
const PRIVATE_API = /\/api\/v1\/(me|bookings(\/\d+)?|orders(\/\d+)?|documents(\/[A-Z]{3}-\d{4}-\d+)?|partner\/(establishments|profile|bookings|orders|payouts))(\?|$)/;
const PAGE_TIMEOUT = 4000; // au-delà, on montre la copie en cache plutôt que de laisser attendre
const API_TIMEOUT = 6000;

/** Fichiers /_next/static (JS, CSS, polices) cités par une page HTML. */
function staticAssetsOf(html) {
  return [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) ?? [])];
}

/** Met en cache des fichiers statiques (immuables), sans échouer si l'un manque. */
async function cacheStatic(urls) {
  const cache = await caches.open(STATIC);
  await Promise.all(urls.map(async (url) => {
    if (await cache.match(url)) return;
    try {
      const res = await fetch(url);
      if (res.ok) await cache.put(url, res);
    } catch {}
  }));
}

/** Page HTML + tout ce qu'il faut pour l'afficher sans réseau. */
async function precachePage(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return;
    await (await caches.open(PAGES)).put(url, await stamp(res.clone()));
    if ((res.headers.get("content-type") ?? "").includes("text/html")) await cacheStatic(staticAssetsOf(await res.text()));
  } catch {}
}

self.addEventListener("install", (event) => {
  event.waitUntil(Promise.all(PRECACHE.map(precachePage)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  // Déconnexion : on efface les données personnelles mises en cache
  if (event.data?.type === "logout") event.waitUntil(caches.delete(PRIVATE));
  // Fichiers chargés par la page avant que le service worker ne la contrôle
  if (event.data?.type === "warm" && Array.isArray(event.data.urls)) {
    const own = event.data.urls.filter((u) => typeof u === "string" && new URL(u, self.location.origin).pathname.startsWith("/_next/static/"));
    event.waitUntil(cacheStatic(own));
  }
});

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then((r) => (clearTimeout(timer), resolve(r)), (e) => (clearTimeout(timer), reject(e)));
  });
}

/** Copie la réponse en y ajoutant sa date de mise en cache. */
async function stamp(response) {
  const headers = new Headers(response.headers);
  headers.set("sw-cached-at", new Date().toISOString());
  return new Response(await response.clone().blob(), { status: response.status, statusText: response.statusText, headers });
}

async function notifyCached(event, response) {
  const at = response.headers.get("sw-cached-at");
  const client = event.clientId && (await self.clients.get(event.clientId));
  if (client && at) client.postMessage({ type: "cached", at });
}

/** Les réponses dépendant de l'établissement choisi sont rangées à part. */
function cacheKey(request) {
  const partner = request.headers.get("X-Partner-Id");
  if (!partner) return request.url;
  const url = new URL(request.url);
  url.searchParams.set("__partner", partner);
  return url.toString();
}

async function networkFirst(event, cacheName, timeout, fallback) {
  const { request } = event;
  const cache = await caches.open(cacheName);
  const key = cacheKey(request);
  const network = fetch(request).then(async (response) => {
    if (response.ok) await cache.put(key, await stamp(response));
    return response;
  });
  try {
    return await withTimeout(network, timeout);
  } catch {
    const cached = await cache.match(key);
    if (cached) {
      event.waitUntil(notifyCached(event, cached));
      network.catch(() => {}); // la requête lente continue et rafraîchira le cache
      return cached;
    }
    try {
      return await network; // pas de copie : on attend quand même le réseau
    } catch {
      return fallback ? fallback() : Response.error();
    }
  }
}

async function staleWhileRevalidate(event, cacheName) {
  const { request } = event;
  const cache = await caches.open(cacheName);
  const key = cacheKey(request);
  const cached = await cache.match(key);
  const network = fetch(request).then(async (response) => {
    if (response.ok) await cache.put(key, await stamp(response));
    return response;
  });
  if (cached) {
    event.waitUntil(network.catch(() => {}));
    return cached;
  }
  return network.catch(() => offlineJson());
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

function offlineJson() {
  return new Response(JSON.stringify({ message: "Vous êtes hors ligne et ces données n'ont pas encore été consultées sur ce téléphone." }), {
    status: 503,
    headers: { "Content-Type": "application/json" },
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || /\.(woff2|svg|png|webp|ico)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (CATALOG_API.test(url.pathname + url.search)) {
    event.respondWith(staleWhileRevalidate(event, CATALOG));
    return;
  }
  if (PRIVATE_API.test(url.pathname + url.search)) {
    event.respondWith(networkFirst(event, PRIVATE, API_TIMEOUT, offlineJson));
    return;
  }
  if (request.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(networkFirst(event, PAGES, PAGE_TIMEOUT, async () => (await caches.match("/hors-ligne")) ?? Response.error()));
  }
});
