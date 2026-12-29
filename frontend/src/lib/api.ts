import { FESTIVAL_CITY } from "./festival";
import type { City, CityGuide, Partner } from "./types";

/**
 * Client de l'API Laravel. Côté serveur (Server Components) : appels publics du catalogue.
 * Côté navigateur : `apiFetch` ajoute le jeton Sanctum stocké après connexion OTP.
 */
const SERVER_BASE = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

async function parse<T>(res: Response): Promise<T> {
  const body = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, body?.message ?? `Erreur ${res.status}`, body?.errors);
  return body as T;
}

// --- Serveur : catalogue public --------------------------------------------

async function serverGet<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${SERVER_BASE}${path}`, { headers: { Accept: "application/json" } });
    // 404 : fiche absente ; 422 : ville inconnue (base vide ou slug périmé).
    // 5xx : API en panne ou en redémarrage. Dans tous les cas : page vide, jamais d'écran d'erreur.
    if (!res.ok) {
      if (res.status >= 500) console.error(`[catalogue] ${path} : l'API a répondu ${res.status}`);
      return null;
    }
    return await parse<T>(res);
  } catch {
    // API injoignable (ou pré-rendu interrompu par Next) : la page affiche un état vide
    return null;
  }
}

/** Photo d'illustration posée sur une fiche en attendant la visite : jamais montrée comme si c'était l'établissement. */
const isIllustration = (path: string) => path.startsWith("illustrations/");
const withRealPhotos = (p: Partner): Partner => ({ ...p, photos: p.photos?.filter((photo) => !isIllustration(photo.path)) });

export const catalog = {
  hotels: (city: string, checkIn?: string, checkOut?: string) => {
    const q = new URLSearchParams({ city });
    if (checkIn && checkOut) {
      q.set("check_in", checkIn);
      q.set("check_out", checkOut);
    }
    return serverGet<Partner[]>(`/hotels?${q}`).then((list) => list?.map(withRealPhotos) ?? null);
  },
  eateries: (city: string) => serverGet<Partner[]>(`/eateries?city=${encodeURIComponent(city)}`).then((list) => list?.map(withRealPhotos) ?? null),
  partner: (slug: string) => serverGet<Partner>(`/partners/${encodeURIComponent(slug)}`).then((p) => p && withRealPhotos(p)),
  cities: () => serverGet<City[]>("/cities"),
};

/**
 * Guide d'une ville (page d'évènement). Mis en cache 5 minutes par Next.js : la page reste
 * rapide même si l'API est très sollicitée pendant l'évènement.
 */
export async function cityGuide(slug: string): Promise<CityGuide | null> {
  try {
    const res = await fetch(`${SERVER_BASE}/cities/${encodeURIComponent(slug)}/guide`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
    });
    return res.ok ? ((await res.json()) as CityGuide) : null;
  } catch {
    return null; // API injoignable : la page affiche un état vide
  }
}

/** Nom d'une ville à partir de son slug (titres de page). */
export async function cityName(slug: string): Promise<string> {
  return (await catalog.cities())?.find((c) => c.slug === slug)?.name ?? (slug === FESTIVAL_CITY ? "Ouidah" : "l'Atacora");
}

// --- Navigateur : appels authentifiés --------------------------------------

const TOKEN_KEY = "ms_token";

export const session = {
  token: () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY)),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    // Efface aussi les données personnelles gardées hors ligne par le service worker
    navigator.serviceWorker?.controller?.postMessage({ type: "logout" });
  },
};

/** Réseau faible : délai maximal par tentative, et nouvelles tentatives pour les lectures. */
const TIMEOUT_MS = 20_000;
const RETRY_DELAYS = [1_500, 4_000];
export const NETWORK_ERROR = "Connexion trop lente ou coupée. Réessayez dans un instant : rien n'a été perdu.";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function apiFetch<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  const token = session.token();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(init.json);
  }
  const method = (init.method ?? "GET").toUpperCase();
  // Seules les lectures sont rejouées : un paiement ou une commande n'est jamais envoyé deux fois
  const attempts = method === "GET" ? RETRY_DELAYS.length + 1 : 1;

  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${API_BASE}${path}`, { ...init, method, headers, body, signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS) });
    } catch {
      if (attempt + 1 < attempts) {
        await wait(RETRY_DELAYS[attempt]);
        continue;
      }
      throw new ApiError(0, NETWORK_ERROR);
    }
    if ([502, 503, 504].includes(res.status) && attempt + 1 < attempts) {
      await wait(RETRY_DELAYS[attempt]);
      continue;
    }
    if (res.status === 401) {
      session.clear();
      window.dispatchEvent(new Event("storage")); // les pages protégées renvoient vers la connexion (useRequireAuth)
    }
    return parse<T>(res);
  }
}

export const photoUrl = (path: string) =>
  path.startsWith("http") ? path : `${API_BASE.replace(/\/api\/v1$/, "")}/storage/${path}`;
