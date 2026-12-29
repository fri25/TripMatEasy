const fcfa = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

/** 15000 → « 15 000 » */
export const money = (amount: number) => fcfa.format(amount);

const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

export const day = (iso: string) => shortDate.format(new Date(iso));

export const nightsBetween = (checkIn: string, checkOut: string) =>
  Math.max(0, Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000));

export const rating = (avg: string | number) => Number(avg).toFixed(1).replace(".", ",");

/** Appréciation affichée à côté de la note (sur 5), comme sur les sites de réservation. */
export function scoreLabel(avg: string | number): string {
  const n = Number(avg);
  if (n >= 4.5) return "Exceptionnel";
  if (n >= 4) return "Très bien";
  if (n >= 3.5) return "Bien";
  return "Correct";
}

/** « à Natitingou », ou « dans l'Atacora » quand la ville n'est pas connue. */
export const inPlace = (name: string) => (name.startsWith("l'") ? `dans ${name}` : `à ${name}`);

const words = (s: string) => ` ${s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

/**
 * Adresse, quartier et ville en une ligne, sans répétition : « Sud de la ville » + « Sud » +
 * « Natitingou » donne « Sud de Natitingou ».
 */
export function fullAddress({ address, district, city }: { address?: string | null; district?: string | null; city?: { name: string } }): string {
  const street = city ? address?.replace(/de la ville(?![\p{L}-])/iu, `de ${city.name}`) : address;
  const parts = [street, district, city?.name].filter((p): p is string => !!p);
  const has = (whole: string, part: string) => words(whole).includes(words(part));
  return parts.filter((p, i) => !parts.some((q, j) => j !== i && has(q, p) && (j < i || !has(p, q)))).join(", ");
}

/** Lien Google Maps vers les coordonnées GPS, s'il y en a. */
export function mapUrl(lat?: string | number | null, lng?: string | number | null): string | null {
  if (lat == null || lng == null || lat === "" || lng === "") return null;
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}
