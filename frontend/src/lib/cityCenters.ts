/**
 * Centre des villes ouvertes sur Tripizi (© contributeurs OpenStreetMap) : point de départ de
 * « Manger autour de moi » quand le visiteur ne partage pas sa position.
 * Une ville ajoutée plus tard sans figurer ici reste utilisable, mais n'est pas proposée dans cette liste.
 */
export const CITY_CENTERS: Record<string, { name: string; lat: number; lng: number }> = {
  boukoumbe: { name: "Boukoumbé", lat: 10.1832, lng: 1.1001 },
  cobly: { name: "Cobly", lat: 10.4893, lng: 1.0082 },
  kerou: { name: "Kérou", lat: 10.8263, lng: 2.1128 },
  kouande: { name: "Kouandé", lat: 10.3322, lng: 1.692 },
  materi: { name: "Matéri", lat: 10.6962, lng: 1.0631 },
  natitingou: { name: "Natitingou", lat: 10.3052, lng: 1.3809 },
  ouidah: { name: "Ouidah", lat: 6.3622, lng: 2.0851 },
  pehunco: { name: "Péhunco", lat: 10.2309, lng: 2.0004 },
  tanguieta: { name: "Tanguiéta", lat: 10.6301, lng: 1.2706 },
  toucountouna: { name: "Toucountouna", lat: 10.4984, lng: 1.378 },
};

/** Ville Tripizi la plus proche d'une position (à vol d'oiseau, précision suffisante à l'échelle du pays). */
export function nearestCity(lat: number, lng: number): string {
  const far = ({ lat: la, lng: ln }: { lat: number; lng: number }) => (la - lat) ** 2 + ((ln - lng) * Math.cos((lat * Math.PI) / 180)) ** 2;
  return Object.entries(CITY_CENTERS).reduce((best, next) => (far(next[1]) < far(best[1]) ? next : best))[0];
}
