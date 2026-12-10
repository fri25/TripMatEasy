const fcfa = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

/** 15000 → « 15 000 » */
export const money = (amount: number) => fcfa.format(amount);

const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

export const day = (iso: string) => shortDate.format(new Date(iso));

export const nightsBetween = (checkIn: string, checkOut: string) =>
  Math.max(0, Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000));

export const rating = (avg: string | number) => Number(avg).toFixed(1).replace(".", ",");
