/**
 * Vodun Days à Ouidah (2 au 9 janvier 2027). Module partagé serveur et navigateur :
 * pas de "use client", pour que les composants serveur lisent les vraies valeurs.
 */
export const FESTIVAL_CITY = "ouidah";
export const FESTIVAL_START = "2027-01-02";
export const FESTIVAL_END = "2027-01-09";

/** Ville de lancement hors festival. */
export const HOME_CITY = "tanguieta";

/** Date du jour à l'heure du Bénin, au format AAAA-MM-JJ. */
export function beninToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Porto-Novo" }).format(new Date());
}

/** Vrai jusqu'au dernier jour du festival inclus (la période d'avant compte : les visiteurs préparent). */
export function festivalSeason(today = beninToday()): boolean {
  return today <= FESTIVAL_END;
}

/** Ville proposée par défaut : Ouidah pendant la saison du festival, Tanguiéta ensuite. */
export function defaultCity(): string {
  return festivalSeason() ? FESTIVAL_CITY : HOME_CITY;
}
