import type { Route } from "next";
import { CITY_CENTERS } from "./cityCenters";
import { FESTIVAL_CITY } from "./festival";

/** Page qui réunit toutes les villes de l'Atacora : /hotels/atacora, /restaurants/atacora. */
export const REGION = "atacora";
export const isCity = (slug: string) => Object.hasOwn(CITY_CENTERS, slug);
export const inRegion = (slug: string) => isCity(slug) && slug !== FESTIVAL_CITY;
/** Une adresse /hotels/… ou /restaurants/… désigne une ville (ou l'Atacora) plutôt qu'un établissement. */
export const isPlace = (slug: string) => slug === REGION || isCity(slug);

export type Listing = "/hotels" | "/restaurants";

/**
 * Liste d'une ville : /hotels/ouidah, avec les filtres et les dates en paramètres (vides = retirés).
 * Une ville absente de CITY_CENTERS garde l'ancienne forme, /hotels?city=…
 */
export function cityLink(path: Listing, city: string, params: Record<string, string | undefined> = {}): Route {
  const q = new URLSearchParams();
  if (!isPlace(city)) q.set("city", city);
  Object.entries(params).forEach(([k, v]) => v && q.set(k, v));
  const query = q.toString();
  return `${path}${isPlace(city) ? `/${city}` : ""}${query ? `?${query}` : ""}` as Route;
}
