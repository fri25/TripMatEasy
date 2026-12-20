import Link from "next/link";
import { connection } from "next/server";
import { Band } from "@/app/vodun-days/Band";

const END = "2027-01-09";

/**
 * Bandeau d'accueil vers la page Vodun Days (ambiance festival). Disparaît de lui-même après
 * la fin du festival (date du jour à chaque requête, heure du Bénin).
 */
export async function VodunBanner() {
  await connection();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Porto-Novo" }).format(new Date());
  if (today > END) return null;

  return (
    <Link href="/vodun-days" className="mx-4 mt-4 block overflow-hidden rounded-[18px] bg-night text-cream lg:mx-auto lg:w-full lg:max-w-6xl">
      <Band />
      <span className="flex items-center justify-between gap-3 px-4 py-3.5">
        <span className="flex flex-col">
          <span className="font-[family-name:var(--font-poster)] text-[15px] tracking-wide text-sun uppercase">Vodun Days · Ouidah · 2 – 9 janvier</span>
          <span className="font-[family-name:var(--font-poster)] text-2xl leading-tight uppercase">Dormir et manger à pied du festival</span>
        </span>
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sun text-xl text-night">→</span>
      </span>
    </Link>
  );
}
