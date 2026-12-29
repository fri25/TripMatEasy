import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { catalog, cityName, photoUrl } from "./api";
import { CITY_CENTERS } from "./cityCenters";
import { fullAddress, inPlace, money } from "./format";
import { cityLink, inRegion, isCity, isPlace, REGION, type Listing } from "./links";
import { SITE_URL } from "./site";
import type { Partner } from "./types";

/* Référencement : titres et descriptions, données structurées (schema.org), villes à indexer. Voir docs/referencement.md */

/** Pages personnelles ou de service : jamais dans Google. */
export const PRIVATE_PAGE: Metadata["robots"] = { index: false, follow: false };

// --- Catalogue -------------------------------------------------------------

/** Établissements d'une ville, ou de toutes celles de l'Atacora. `null` : l'API n'a pas répondu, ou ville inconnue. */
export async function listing(path: Listing, slug: string, checkIn?: string, checkOut?: string): Promise<Partner[] | null> {
  const load = (city: string) => (path === "/hotels" ? catalog.hotels(city, checkIn, checkOut) : catalog.eateries(city));
  if (slug !== REGION) return load(slug);
  const cities = (await catalog.cities())?.filter((c) => inRegion(c.slug));
  const lists = await Promise.all((cities ?? []).map(async (city) => (await load(city.slug))?.map((p) => ({ ...p, city })) ?? null));
  return lists.some(Boolean) ? lists.flatMap((l) => l ?? []) : null;
}

export type Stock = { slug: string; name: string; hotels: Partner[]; eateries: Partner[] }[];

/**
 * Tout le catalogue public, ville par ville, gardé une heure : plan du site et liens de l'accueil.
 * Échoue si l'API ne répond pas, pour ne jamais garder en mémoire un catalogue vide.
 */
export async function stock(): Promise<Stock> {
  "use cache";
  cacheLife("hours");
  const need = <T,>(v: T | null): T => {
    if (v === null) throw new Error("Catalogue indisponible");
    return v;
  };
  const cities = need(await catalog.cities());
  return Promise.all(
    cities.map(async ({ slug, name }) => {
      const [hotels, eateries] = await Promise.all([catalog.hotels(slug), catalog.eateries(slug)]);
      return { slug, name, hotels: need(hotels), eateries: need(eateries) };
    }),
  );
}

// --- Titres et descriptions ------------------------------------------------

const names = (list: Partner[]) => list.slice(0, 3).map((p) => p.name).join(", ");

/** Titre, description et adresse officielle d'une liste. Une ville sans établissement reste hors de Google jusqu'au premier. */
export async function listingMetadata(path: Listing, slug: string): Promise<Metadata> {
  const [list, name, cities] = await Promise.all([listing(path, slug), cityName(slug), catalog.cities()]);
  const at = inPlace(name);
  const n = list?.length ?? 0;
  const priced = list?.some((p) => p.price_from);
  const hotels = path === "/hotels";
  // API en panne (`cities` nul) : on ne sait pas, donc on ne demande surtout pas à Google d'oublier la page
  const empty = !!cities && (list ? n === 0 : !isPlace(slug) || (slug !== REGION && !cities.some((c) => c.slug === slug)));

  return {
    title: hotels ? `Réservation d'hôtel ${at} (Bénin)` : `Restaurants et maquis ${at} (Bénin)`,
    description: hotels
      ? `${n ? `${n} hôtel${n > 1 ? "s" : ""} ${at} : ${names(list!)}. ` : `Hôtels et maisons d'hôtes ${at}, au Bénin. `}${priced ? "Comparez les prix, réservez" : "Adresses et équipements. Réservez"} en ligne et payez par MTN MoMo ou Moov Money.`
      : `Où manger ${at} ? ${n ? `${n} adresse${n > 1 ? "s" : ""} : ${names(list!)}. ` : "Restaurants, maquis et plats béninois. "}Menus et prix, commande en ligne, paiement Mobile Money ou sur place.`,
    alternates: { canonical: cityLink(path, slug) },
    ...(empty && { robots: { index: false, follow: true } }),
  };
}

/** Titre, description et photo de partage d'une fiche. */
export function partnerMetadata(p: Partner): Metadata {
  const hotel = p.type === "hotel";
  const city = p.city?.name;
  const name = city && !p.name.toLowerCase().includes(city.toLowerCase()) ? `${p.name} à ${city}` : p.name;
  const prices = p.room_types?.map((r) => r.price_per_night) ?? [];
  const dishes = p.menu_categories?.flatMap((c) => c.items.map((i) => i.name)) ?? [];
  const title = hotel ? `${name} : réservation et chambres` : `${name} : menu et commande`;
  const photo = p.photos?.[0];
  const facts = hotel
    ? [
        prices.length ? `Chambres dès ${money(Math.min(...prices))} FCFA la nuit.` : null,
        p.amenities?.length ? `Équipements : ${p.amenities.map((a) => a.label).join(", ")}.` : null,
        "Réservation en ligne, paiement MTN MoMo ou Moov Money.",
      ]
    : [dishes.length ? `Au menu : ${dishes.slice(0, 4).join(", ")}.` : null, "Commande en ligne, paiement Mobile Money ou sur place."];
  const description = [`${name}${fullAddress(p) ? ` (${fullAddress(p)})` : ""}.`, ...facts].filter(Boolean).join(" ");

  return {
    title,
    description,
    alternates: { canonical: `${hotel ? "/hotels" : "/restaurants"}/${p.slug}` },
    // Sans vraie photo, l'image de partage du site reste en place
    ...(photo && { openGraph: { title, description, siteName: "Tripizi", locale: "fr_FR", type: "website", images: [{ url: photoUrl(photo.path), alt: photo.alt ?? p.name }] } }),
  };
}

// --- Données structurées (schema.org) --------------------------------------

type Json = Record<string, unknown>;
const absolute = (path: string) => `${SITE_URL}${path}`;
const WEEK: Record<string, string> = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };

export const siteLd = (): Json[] => [
  { "@type": "Organization", "@id": absolute("/#organisation"), name: "Tripizi", url: SITE_URL, logo: absolute("/icons/tripizi-512.png"), areaServed: { "@type": "Country", name: "Bénin" } },
  { "@type": "WebSite", "@id": absolute("/#site"), name: "Tripizi", url: SITE_URL, inLanguage: "fr", publisher: { "@id": absolute("/#organisation") } },
];

/** Fil d'Ariane affiché par Google à la place de l'adresse. */
export const crumbsLd = (steps: [name: string, path: string][]): Json => ({
  "@type": "BreadcrumbList",
  itemListElement: steps.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: absolute(path) })),
});

export const listLd = (path: Listing, list: Partner[]): Json => ({
  "@type": "ItemList",
  itemListElement: list.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, url: absolute(`${path}/${p.slug}`) })),
});

/** « mon-fri » → les jours, au format schema.org. */
function days(key: string): string[] {
  const all = Object.keys(WEEK);
  const [from, to = from] = key.split("-").map((d) => all.indexOf(d));
  if (from < 0 || to < 0) return [];
  return all.filter((_, i) => (from <= to ? i >= from && i <= to : i >= from || i <= to)).map((d) => WEEK[d]);
}

/**
 * Fiche d'hôtel ou de restaurant. Rien que des informations visibles sur la page : pas de numéro de téléphone
 * (la fiche ne l'affiche pas), pas de note sans avis, pas de photo d'illustration.
 */
export function partnerLd(p: Partner): Json {
  const hotel = p.type === "hotel";
  const url = absolute(`${hotel ? "/hotels" : "/restaurants"}/${p.slug}`);
  const prices = p.room_types?.map((r) => r.price_per_night) ?? [];
  const street = fullAddress({ address: p.address, district: p.district });
  return {
    "@type": hotel ? "Hotel" : "Restaurant",
    "@id": url,
    name: p.name,
    url,
    address: { "@type": "PostalAddress", ...(street && { streetAddress: street }), ...(p.city && { addressLocality: p.city.name }), addressCountry: "BJ" },
    ...(p.latitude != null && p.longitude != null && { geo: { "@type": "GeoCoordinates", latitude: Number(p.latitude), longitude: Number(p.longitude) } }),
    ...(p.photos?.length && { image: p.photos.slice(0, 5).map((ph) => photoUrl(ph.path)) }),
    ...(p.reviews_count > 0 && { aggregateRating: { "@type": "AggregateRating", ratingValue: Number(p.rating_avg), reviewCount: p.reviews_count, bestRating: 5 } }),
    ...(hotel && p.amenities?.length && { amenityFeature: p.amenities.map((a) => ({ "@type": "LocationFeatureSpecification", name: a.label, value: true })) }),
    ...(prices.length && { priceRange: `À partir de ${money(Math.min(...prices))} FCFA la nuit` }),
    ...(!hotel && p.menu_categories?.some((c) => c.items.length) && { hasMenu: `${url}#menu` }),
    ...(!hotel &&
      p.opening_hours && {
        openingHoursSpecification: Object.entries(p.opening_hours).flatMap(([key, slots]) =>
          slots.map(([opens, closes]) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: days(key), opens, closes })),
        ),
      }),
  };
}

// --- Villes ----------------------------------------------------------------

/** Ce qu'il faut savoir d'une ville. Les communes sans texte sont situées par leur distance aux voisines. */
const ABOUT: Record<string, string> = {
  ouidah: "Ouidah, sur la côte du Bénin, est la ville des Vodun Days, de la Route des Esclaves, de la Porte du Non-Retour et du Temple des pythons.",
  natitingou: "Natitingou est la plus grande ville de l'Atacora, au nord-ouest du Bénin. C'est l'étape habituelle vers les chutes de Kota et le pays des tatas somba.",
  tanguieta: "Tanguiéta, au nord de Natitingou, est la porte d'entrée du parc national de la Pendjari. Renseignez-vous sur les consignes de sécurité avant de partir plus au nord.",
  boukoumbe: "Boukoumbé est au cœur du pays des tatas somba, les maisons fortifiées en terre des Batammariba, près de la frontière du Togo.",
  [REGION]: "L'Atacora est le département du nord-ouest du Bénin : Natitingou, Tanguiéta, Boukoumbé et leurs voisines, entre montagnes, tatas somba et parc de la Pendjari.",
};

/** Villes proches, à vol d'oiseau, de la plus proche à la plus lointaine (150 km au plus). */
export function neighbours(slug: string): { slug: string; name: string; km: number }[] {
  if (!isCity(slug)) return [];
  const from = CITY_CENTERS[slug];
  return Object.entries(CITY_CENTERS)
    .filter(([s]) => s !== slug)
    .map(([s, c]) => {
      const dy = (c.lat - from.lat) * 111.2;
      const dx = (c.lng - from.lng) * 111.2 * Math.cos((from.lat * Math.PI) / 180);
      return { slug: s, name: c.name, km: Math.round(Math.hypot(dx, dy)) };
    })
    .filter((c) => c.km <= 150)
    .sort((a, b) => a.km - b.km);
}

export function aboutCity(slug: string, name: string): string {
  const [next] = neighbours(slug);
  return ABOUT[slug] ?? `${name} est une commune de l'Atacora, au nord-ouest du Bénin${next ? `, à environ ${next.km} km de ${next.name} à vol d'oiseau` : ""}.`;
}
