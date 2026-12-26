/**
 * L'heure qu'il est au Bénin, et ce qui est ouvert à cette heure-là.
 * Module partagé serveur et navigateur (pas de "use client").
 *
 * L'heure circule sous forme de texte, « 6 20:47 » (jour 0 = dimanche, puis heure) : le serveur
 * la donne au navigateur, qui reprend exactement la même valeur avant de la faire avancer.
 */
import type { Partner } from "./types";

export type Clock = string;

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const format = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Porto-Novo", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Côté serveur, à n'appeler qu'après `await connection()`. */
export function beninClock(): Clock {
  const parts = Object.fromEntries(format.formatToParts(new Date()).map((p) => [p.type, p.value]));
  return `${DAYS.indexOf(parts.weekday.toLowerCase())} ${parts.hour}:${parts.minute}`;
}

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const dayOf = (clock: Clock) => Number(clock[0]);
/** « 20:47 » */
export const timeOf = (clock: Clock) => clock.slice(2);

/** Ciel de l'accueil. Au Bénin, le jour se lève vers 7 h et tombe vers 18 h 30 toute l'année. */
export type Sky = "aube" | "jour" | "couchant" | "nuit";
export function skyAt(clock: Clock): Sky {
  const m = minutes(timeOf(clock));
  if (m >= 360 && m < 510) return "aube";
  if (m >= 510 && m < 1020) return "jour";
  if (m >= 1020 && m < 1140) return "couchant";
  return "nuit";
}

/** « Ce soir à », « À midi à »… : début du titre des adresses mises en avant. */
export function momentAt(clock: Clock): string {
  const m = minutes(timeOf(clock));
  if (m >= 300 && m < 660) return "Ce matin à";
  if (m >= 660 && m < 870) return "Ce midi à";
  if (m >= 870 && m < 1080) return "Cet après-midi à";
  if (m >= 1080 && m < 1380) return "Ce soir à";
  return "Cette nuit à";
}

/** « 23:00 » → « 23 h », « 07:30 » → « 7 h 30 » */
export const hourText = (hhmm: string) => `${Number(hhmm.slice(0, 2)) % 24} h${hhmm.slice(3, 5) === "00" ? "" : ` ${hhmm.slice(3, 5)}`}`;

/** Créneaux d'un jour. Clés acceptées : « mon-sun », « mon-fri », « sat »… */
function slotsOf(hours: NonNullable<Partner["opening_hours"]>, day: number): [string, string][] {
  for (const [key, slots] of Object.entries(hours)) {
    const [from, to = from] = key.split("-").map((d) => DAYS.indexOf(d));
    if (from < 0 || to < 0) continue;
    // « mon-sun » : la semaine repasse par dimanche (0)
    if (from <= to ? day >= from && day <= to : day >= from || day <= to) return slots;
  }
  return [];
}

export type Opening = Pick<Partner, "opening_hours" | "is_open">;
/** Seulement les horaires : ce qu'on envoie au navigateur, pas toute la fiche du vendeur. */
export const openingOf = ({ opening_hours, is_open }: Opening): Opening => ({ opening_hours, is_open });

export type OpenState = { open: true; until: string } | { open: false; opens: string | null };

/**
 * Ouvert ou fermé à cette heure. `null` quand le vendeur n'a pas donné ses horaires :
 * on ne l'annonce alors ni ouvert ni fermé.
 */
export function openState(place: Opening, clock: Clock): OpenState | null {
  if (place.is_open === false) return { open: false, opens: null };
  if (!place.opening_hours) return null;
  const now = minutes(timeOf(clock));
  const today = dayOf(clock);

  for (const [from, to] of slotsOf(place.opening_hours, today)) {
    const [a, b] = [minutes(from), minutes(to)];
    if (now >= a && (now < b || b <= a)) return { open: true, until: to };
  }
  // Fermeture après minuit : le créneau de la veille court encore
  for (const [from, to] of slotsOf(place.opening_hours, (today + 6) % 7)) {
    const [a, b] = [minutes(from), minutes(to)];
    if (b <= a && now < b) return { open: true, until: to };
  }
  const later = slotsOf(place.opening_hours, today).find(([from]) => minutes(from) > now);
  const next = later ?? slotsOf(place.opening_hours, (today + 1) % 7)[0];
  return { open: false, opens: next?.[0] ?? null };
}
