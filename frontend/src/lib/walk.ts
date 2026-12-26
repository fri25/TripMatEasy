import type { Partner } from "./types";

type Located = Pick<Partner, "latitude" | "longitude">;
const RAD = Math.PI / 180;

/**
 * Minutes à pied entre deux adresses, même estimation que l'API (backend/app/Support/Geo.php) :
 * vol d'oiseau × 1,25 pour les détours, 75 m par minute. Null sans coordonnées GPS.
 */
export function walkMinutes(a: Located, b: Located): number | null {
  if (a.latitude == null || a.longitude == null || b.latitude == null || b.longitude == null) return null;
  const [lat1, lng1, lat2, lng2] = [a.latitude, a.longitude, b.latitude, b.longitude].map(Number);
  const h = Math.sin(((lat2 - lat1) * RAD) / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lng2 - lng1) * RAD) / 2) ** 2;
  const meters = 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.max(1, Math.ceil((meters * 1.25) / 75));
}
